/**
 * Componente radice di DiSCovery: coordina stato globale (orario corrente a Roma,
 * tema chiaro/scuro, mense preferite, allergeni esclusi, tab attiva e modali di dettaglio)
 * e collega i dati JSON caricati da `useMenusData` alle quattro viste principali.
 */

import { useEffect, useMemo, useState } from 'react';
import { AllergenSheet } from './components/AllergenSheet';
import { BottomNav, type AppTab } from './components/BottomNav';
import { CanteenInfoSheet } from './components/CanteenInfoSheet';
import { DishDetailSheet } from './components/DishDetailSheet';
import { Header, type ThemePreference } from './components/Header';
import { HistoryDbView } from './components/HistoryDbView';
import { SearchView } from './components/SearchView';
import { TodayView } from './components/TodayView';
import { VivendaCycleView } from './components/VivendaCycleView';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useMenusData } from './hooks/useMenusData';
import {
  getDefaultMealForRomeTime,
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
    selectedWeekId,
    loading,
    weekLoading,
    error,
    isOffline,
    selectWeek,
    refresh,
  } = useMenusData();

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

  const [favorites, setFavorites] = useLocalStorage<CanteenId[]>(
    'discovery:favorites',
    [],
  );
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

  const handleToggleFavorite = (id: CanteenId) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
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

  const handleJumpToMenu = (dayOfWeek: number, meal: MealType) => {
    setSelectedDayOfWeek(dayOfWeek);
    setSelectedMeal(meal);
    setActiveTab('today');
  };

  const handleOpenArchivedWeek = async (weekId: string) => {
    await selectWeek(weekId);
    setActiveTab('today');
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      <Header
        generatedAt={activeWeekMenu?.generatedAt}
        isOffline={isOffline}
        loading={loading || weekLoading}
        theme={themePref}
        resolvedDark={resolvedDark}
        onToggleTheme={toggleTheme}
        onRefresh={() => void refresh()}
      />

      <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />

      <main className="mx-auto max-w-5xl px-3 pb-[calc(3.75rem+env(safe-area-inset-bottom))] pt-2 sm:px-4 md:pb-6">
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
                excludedAllergens={excludedAllergens}
                hideIncompatible={hideIncompatible}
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

            {activeTab === 'search' && (
              <SearchView
                menuPayload={activeWeekMenu}
                dishesDb={dishesDb}
                onJumpToMenu={handleJumpToMenu}
                onOpenDish={handleOpenDish}
                onOpenRecord={handleOpenRecord}
              />
            )}

            {activeTab === 'history' && (
              <HistoryDbView
                dishesDb={dishesDb}
                weeksIndex={weeksIndex}
                onOpenRecord={handleOpenRecord}
                onOpenArchivedWeek={(weekId) => void handleOpenArchivedWeek(weekId)}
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

        {/* Footer discreto su 1 riga per non rubare spazio su smartphone */}
        <footer className="mt-2 pt-2 text-center text-[10px] text-slate-400 dark:text-slate-500">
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
