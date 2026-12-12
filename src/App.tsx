/**
 * Componente radice di DiSCovery: coordina stato globale (orario corrente a Roma,
 * tema chiaro/scuro, mense preferite, allergeni esclusi, tab attiva e modali di dettaglio)
 * e collega i dati JSON caricati da `useMenusData` alle quattro viste principali.
 */

import { useEffect, useMemo, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AllergenSheet } from './components/AllergenSheet';
import { BottomNav, type AppTab } from './components/BottomNav';
import { CanteenInfoSheet } from './components/CanteenInfoSheet';
import { DishDetailSheet } from './components/DishDetailSheet';
import { Header, type ThemePreference } from './components/Header';
import { MapView } from './components/MapView';
import { RecipesSearchView } from './components/RecipesSearchView';
import { TodayView } from './components/TodayView';
import { VivendaCycleView } from './components/VivendaCycleView';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useMenusData } from './hooks/useMenusData';
import { useUserLocation } from './hooks/useUserLocation';
import { buildDieteticsIndex, findDieteticSheet } from './lib/dietetics';
import {
  createFavoriteDish,
  findMatchingFavorite,
  isFavoriteDish,
  type FavoriteDishItem,
} from './lib/favorites';
import {
  formatRelativeSyncTime,
  getDefaultMealForRomeTime,
  getMondayOfDate,
  getRomeNowParts,
  type CanteenLiveStatus,
} from './lib/time';
import type {
  CanteenId,
  CanteenMetadata,
  CanteenWeekMenu,
  Dish,
  DishRecord,
  MealType,
} from './lib/types';

export function App() {
  const {
    activeWeekMenu,
    dishesDb,
    weeksIndex,
    vivendaCycle,
    dietetics,
    selectedWeekId,
    loading,
    weekLoading,
    error,
    isOffline,
    cachedSavedAt,
    usingCachedFallback,
    selectWeek,
    refresh,
  } = useMenusData();

  const userLocation = useUserLocation();

  // Aggiorna l'orario di riferimento di Roma ogni minuto così i badge "Aperta ora" restano sempre precisi
  const [romeNow, setRomeNow] = useState(() => getRomeNowParts());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setRomeNow(getRomeNowParts());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const [themePref, setThemePref] = useLocalStorage<ThemePreference>(
    'discovery:theme',
    'system',
  );
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedDark =
    themePref === 'dark' || (themePref === 'system' && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedDark);
  }, [resolvedDark]);

  const toggleTheme = () => {
    setThemePref(resolvedDark ? 'light' : 'dark');
  };

  // Preferenza stile visivo: 'glass' (Liquid Glass iOS 26, default) oppure 'classic'
  const [visualStyle, setVisualStyle] = useLocalStorage<'glass' | 'classic'>(
    'discovery:style',
    'glass',
  );
  const isLiquidGlass = visualStyle === 'glass';

  useEffect(() => {
    document.documentElement.classList.toggle('liquid-glass', isLiquidGlass);
  }, [isLiquidGlass]);

  const toggleVisualStyle = () => {
    setVisualStyle((prev) => (prev === 'glass' ? 'classic' : 'glass'));
  };

  const [favorites, setFavorites] = useLocalStorage<CanteenId[]>(
    'discovery:favorites',
    [],
  );
  const [favoriteDishes, setFavoriteDishes] = useLocalStorage<
    FavoriteDishItem[]
  >('discovery:favorite-dishes', []);
  const [excludedAllergens, setExcludedAllergens] = useLocalStorage<number[]>(
    'discovery:allergens',
    [],
  );
  const [hideIncompatible, setHideIncompatible] = useLocalStorage<boolean>(
    'discovery:hide-allergen-dishes',
    false,
  );

  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<number>(() =>
    romeNow.dayOfWeek === 7 ? 1 : romeNow.dayOfWeek,
  );
  const [selectedMeal, setSelectedMeal] = useState<MealType>(() =>
    getDefaultMealForRomeTime(
      romeNow,
      romeNow.dayOfWeek === 7 ? 1 : romeNow.dayOfWeek,
    ),
  );

  const [allergenSheetOpen, setAllergenSheetOpen] = useState(false);
  const [highlightedAllergen, setHighlightedAllergen] = useState<number | null>(
    null,
  );
  const [inspectedDish, setInspectedDish] = useState<Dish | null>(null);
  const [inspectedRecord, setInspectedRecord] = useState<DishRecord | null>(null);
  const [inspectedCanteenInfo, setInspectedCanteenInfo] = useState<{
    meta: CanteenMetadata;
    weekMenu: CanteenWeekMenu;
    liveStatus: CanteenLiveStatus;
  } | null>(null);

  const dishesById = useMemo(() => {
    const map = new Map<string, DishRecord>();
    if (!dishesDb) return map;
    for (const d of dishesDb.dishes) {
      map.set(d.id, d);
    }
    return map;
  }, [dishesDb]);

  const dieteticsIndex = useMemo(() => buildDieteticsIndex(dietetics), [dietetics]);

  const inspectedDieteticSheet = useMemo(() => {
    const queryName = inspectedDish?.name ?? inspectedRecord?.name ?? '';
    return queryName ? findDieteticSheet(queryName, dieteticsIndex) : null;
  }, [inspectedDish, inspectedRecord, dieteticsIndex]);

  const handleToggleFavorite = (id: CanteenId) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleAddFavoriteDish = (label: string) => {
    const created = createFavoriteDish(label);
    if (!created) return;
    setFavoriteDishes((prev) =>
      prev.some((f) => f.key === created.key) ? prev : [created, ...prev],
    );
  };

  const handleRemoveFavoriteDish = (key: string) => {
    setFavoriteDishes((prev) => prev.filter((f) => f.key !== key));
  };

  const handleToggleFavoriteDish = (label: string) => {
    const created = createFavoriteDish(label);
    if (!created) return;
    setFavoriteDishes((prev) => {
      if (prev.some((f) => f.key === created.key)) {
        return prev.filter((f) => f.key !== created.key);
      }
      const matched = findMatchingFavorite(label, prev);
      if (matched) {
        return prev.filter((f) => f.key !== matched.key);
      }
      return [created, ...prev];
    });
  };

  const handleToggleAllergen = (code: number) => {
    setExcludedAllergens((prev) =>
      prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code],
    );
  };

  const handleOpenAllergenSheet = (code?: number) => {
    setHighlightedAllergen(code ?? null);
    setAllergenSheetOpen(true);
  };

  const handleOpenDish = (dish: Dish) => {
    const rec = dishesById.get(dish.normalizedKey) ?? null;
    setInspectedDish(dish);
    setInspectedRecord(rec);
  };

  const handleOpenRecord = (record: DishRecord) => {
    setInspectedDish(null);
    setInspectedRecord(record);
  };

  const handleSelectDay = (dayOfWeek: number) => {
    setSelectedDayOfWeek(dayOfWeek);
    if (dayOfWeek === 6) {
      setSelectedMeal('pranzo');
    }
  };

  const [focusTarget, setFocusTarget] = useState<{
    canteenId: CanteenId;
    seq: number;
  } | null>(null);

  const handleJumpToMenu = (
    dayOfWeek: number,
    meal: MealType,
    canteenId?: CanteenId,
  ) => {
    setSelectedDayOfWeek(dayOfWeek);
    setSelectedMeal(meal);
    if (canteenId) {
      setFocusTarget((prev) => ({ canteenId, seq: (prev?.seq ?? 0) + 1 }));
    }
    setActiveTab('today');
  };

  const handleSelectCanteenFromMap = (canteenId: CanteenId) => {
    setFocusTarget((prev) => ({ canteenId, seq: (prev?.seq ?? 0) + 1 }));
    setActiveTab('today');
  };

  const handleOpenArchivedWeek = async (weekId: string) => {
    await selectWeek(weekId);
    setActiveTab('today');
  };

  return (
    <div className="relative min-h-dvh bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {/* Sfumature ambientali fisse per la rifrazione del tema Liquid Glass */}
      <div className="glass-ambient-bg" aria-hidden="true" />

      <div className="relative z-10">
        <Header
          generatedAt={activeWeekMenu?.generatedAt}
          isOffline={isOffline || usingCachedFallback}
          loading={loading || weekLoading}
          theme={themePref}
          resolvedDark={resolvedDark}
          isLiquidGlass={isLiquidGlass}
          onToggleTheme={toggleTheme}
          onToggleVisualStyle={toggleVisualStyle}
          onRefresh={() => void refresh()}
        />

        <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />

        <main
          className={`mx-auto max-w-5xl px-4 pt-3 md:pb-8 ${
            isLiquidGlass
              ? 'pb-[calc(5.75rem+env(safe-area-inset-bottom))]'
              : 'pb-[calc(5rem+env(safe-area-inset-bottom))]'
          }`}
        >
        {(isOffline || usingCachedFallback) && activeWeekMenu && (
          <div className="glass-control mb-3 flex items-start gap-2.5 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div className="min-w-0 leading-snug">
              <p className="font-bold">Modalità offline · Menù salvati sul dispositivo</p>
              <p className="mt-0.5 text-[11px] opacity-90">
                Dati salvati{cachedSavedAt ? ` (${formatRelativeSyncTime(cachedSavedAt)})` : ''}. Si
                aggiornano in automatico appena torni online.
                {getMondayOfDate(romeNow.isoDate) > activeWeekMenu.mondayDate
                  ? ' I menù CIMAS sono della settimana salvata; il ciclo Vivenda continua ad aggiornarsi da solo.'
                  : ''}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
            {error}
          </div>
        )}

        {loading && !activeWeekMenu ? (
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]" />
        ) : !activeWeekMenu ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#111827]">
            <p className="text-sm font-bold">Nessun dato disponibile</p>
            <p className="mt-1 text-xs text-slate-500">
              Riprova tra qualche istante o esegui lo script di sincronizzazione.
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'today' && (
              <TodayView
                menuPayload={activeWeekMenu}
                weeksIndex={weeksIndex}
                selectedWeekId={selectedWeekId}
                romeNow={romeNow}
                selectedDayOfWeek={selectedDayOfWeek}
                selectedMeal={selectedMeal}
                favorites={favorites}
                favoriteDishes={favoriteDishes}
                excludedAllergens={excludedAllergens}
                hideIncompatible={hideIncompatible}
                focusTarget={focusTarget}
                userPos={userLocation.userPos}
                distances={userLocation.distances}
                gpsState={userLocation.gpsState}
                gpsMessage={userLocation.gpsMessage}
                onRequestGpsLocation={userLocation.requestGpsLocation}
                onDismissGpsMessage={userLocation.dismissGpsMessage}
                onOpenMapTab={() => setActiveTab('map')}
                onFocusConsumed={() => setFocusTarget(null)}
                onSelectWeek={(weekId) => void selectWeek(weekId)}
                onSelectDay={handleSelectDay}
                onSelectMeal={setSelectedMeal}
                onToggleFavorite={handleToggleFavorite}
                onOpenDish={handleOpenDish}
                onOpenCanteenInfo={(meta, weekMenu, liveStatus) =>
                  setInspectedCanteenInfo({ meta, weekMenu, liveStatus })
                }
                onOpenAllergenSheet={handleOpenAllergenSheet}
              />
            )}

            {activeTab === 'recipes' && (
              <RecipesSearchView
                menuPayload={activeWeekMenu}
                dishesDb={dishesDb}
                weeksIndex={weeksIndex}
                dieteticsIndex={dieteticsIndex}
                favoriteDishes={favoriteDishes}
                onToggleFavoriteDish={handleToggleFavoriteDish}
                onAddFavoriteDish={handleAddFavoriteDish}
                onRemoveFavoriteDish={handleRemoveFavoriteDish}
                onJumpToMenu={handleJumpToMenu}
                onOpenDish={handleOpenDish}
                onOpenRecord={handleOpenRecord}
                onOpenArchivedWeek={(weekId) =>
                  void handleOpenArchivedWeek(weekId)
                }
              />
            )}

            {activeTab === 'map' && (
              <MapView
                menuPayload={activeWeekMenu}
                romeNow={romeNow}
                selectedDayOfWeek={selectedDayOfWeek}
                selectedMeal={selectedMeal}
                favorites={favorites}
                resolvedDark={resolvedDark}
                isOffline={isOffline}
                userPos={userLocation.userPos}
                distances={userLocation.distances}
                distancesLoading={userLocation.distancesLoading}
                gpsState={userLocation.gpsState}
                gpsMessage={userLocation.gpsMessage}
                onRequestGpsLocation={userLocation.requestGpsLocation}
                onSetManualLocation={userLocation.setManualLocation}
                onClearLocation={userLocation.clearLocation}
                onSelectCanteen={handleSelectCanteenFromMap}
              />
            )}

            {activeTab === 'vivenda' && (
              <VivendaCycleView
                vivendaCycle={vivendaCycle}
                romeNow={romeNow}
                onOpenDish={handleOpenDish}
              />
            )}
          </>
        )}

        {/* Footer discreto */}
        <footer className="mt-4 pt-3 text-center text-[11px] text-slate-400 dark:text-slate-500">
          DiSCovery · Open Source{' '}
          <a
            href="https://www.gnu.org/licenses/agpl-3.0.html"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-blue-600 underline dark:text-blue-400"
          >
            AGPLv3
          </a>{' '}
          · Non affiliato a DiSCo Lazio, CIMAS o Vivenda
        </footer>
        </main>
      </div>

      <AllergenSheet
        open={allergenSheetOpen}
        onClose={() => setAllergenSheetOpen(false)}
        excludedAllergens={excludedAllergens}
        onToggleAllergen={handleToggleAllergen}
        onClearAllergens={() => setExcludedAllergens([])}
        hideIncompatible={hideIncompatible}
        onToggleHideIncompatible={() => setHideIncompatible((p) => !p)}
        highlightedCode={highlightedAllergen}
      />

      <CanteenInfoSheet
        canteen={inspectedCanteenInfo?.meta ?? null}
        weekMenu={inspectedCanteenInfo?.weekMenu ?? null}
        liveStatus={inspectedCanteenInfo?.liveStatus ?? null}
        onClose={() => setInspectedCanteenInfo(null)}
        onOpenAllergens={() => handleOpenAllergenSheet()}
        onOpenVivendaCycle={() => setActiveTab('vivenda')}
      />

      <DishDetailSheet
        dish={inspectedDish}
        record={inspectedRecord}
        dieteticSheet={inspectedDieteticSheet}
        isFavoriteDish={Boolean(
          (inspectedDish?.name ?? inspectedRecord?.name) &&
            isFavoriteDish(
              inspectedDish?.name ?? inspectedRecord?.name ?? '',
              favoriteDishes,
            ),
        )}
        onToggleFavoriteDish={handleToggleFavoriteDish}
        onClose={() => {
          setInspectedDish(null);
          setInspectedRecord(null);
        }}
        onSelectAllergen={(code) => {
          setInspectedDish(null);
          setInspectedRecord(null);
          handleOpenAllergenSheet(code);
        }}
      />
    </div>
  );
}

export default App;
