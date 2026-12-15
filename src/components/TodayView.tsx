/**
 * Vista principale "Menù" con proporzioni iOS comode (pensata per iPhone 14 Pro Max):
 * - barra giorni Lun–Sab ben spaziata e leggibile
 * - switch Pranzo/Cena e filtri touch-friendly
 * - pill mense sincronizzate con il carosello swipeable centrato su 1 mensa alla volta.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  LayoutGrid,
  Leaf,
  LocateFixed,
  MapPin,
  Moon,
  Quote,
  ShieldAlert,
  Smartphone,
  Sprout,
  Star,
  Sun,
  X,
} from 'lucide-react';
import type { GpsState, UserLocation } from '../hooks/useUserLocation';
import { CANTEEN_BY_ID, CANTEENS } from '../lib/canteens';
import {
  findFavoriteMatchesInWeek,
  type FavoriteDishItem,
} from '../lib/favorites';
import { formatDistance, type CanteenDistanceInfo } from '../lib/geo';
import {
  addDaysToIso,
  formatWeekDateRange,
  getCanteenLiveStatus,
  getMondayOfDate,
  type CanteenLiveStatus,
  type RomeNowParts,
} from '../lib/time';
import {
  getWeekNavigationState,
  isCanteenMenuUnpublishedForWeek,
} from '../lib/weeks';
import type {
  CanteenId,
  CanteenMetadata,
  CanteenWeekMenu,
  CurrentMenusPayload,
  Dish,
  DishRecord,
  MealType,
  WeeksIndex,
} from '../lib/types';
import { CanteenCard, type DietFilter } from './CanteenCard';

const DAY_LABELS = [
  { dayOfWeek: 1, short: 'Lun' },
  { dayOfWeek: 2, short: 'Mar' },
  { dayOfWeek: 3, short: 'Mer' },
  { dayOfWeek: 4, short: 'Gio' },
  { dayOfWeek: 5, short: 'Ven' },
  { dayOfWeek: 6, short: 'Sab' },
  { dayOfWeek: 7, short: 'Dom' },
];

interface TodayViewProps {
  menuPayload: CurrentMenusPayload;
  dishesById?: Map<string, DishRecord>;
  weeksIndex: WeeksIndex | null;
  currentMondayDate?: string;
  romeNow: RomeNowParts;
  selectedDayOfWeek: number;
  selectedMeal: MealType;
  favorites: CanteenId[];
  favoriteDishes: FavoriteDishItem[];
  excludedAllergens: number[];
  hideIncompatible: boolean;
  focusTarget?: { canteenId: CanteenId; seq: number } | null;
  userPos: UserLocation | null;
  distances: Partial<Record<CanteenId, CanteenDistanceInfo>>;
  gpsState: GpsState;
  gpsMessage: string | null;
  onRequestGpsLocation: () => void;
  onDismissGpsMessage: () => void;
  onOpenMapTab: () => void;
  onFocusConsumed?: () => void;
  onSelectWeek: (weekId: string) => void;
  onSelectDay: (dayOfWeek: number) => void;
  onSelectMeal: (meal: MealType) => void;
  onToggleFavorite: (id: CanteenId) => void;
  onOpenDish: (dish: Dish) => void;
  onOpenCanteenInfo: (
    meta: CanteenMetadata,
    weekMenu: CanteenWeekMenu,
    liveStatus: CanteenLiveStatus,
  ) => void;
  onOpenAllergenSheet: (code?: number) => void;
}

function getPillDotColor(
  liveStatus: CanteenLiveStatus,
  mealAvailable: boolean,
  menuNotPublished = false,
  expectedOpen = false,
): string {
  if (menuNotPublished && expectedOpen) return 'bg-amber-400';
  if (!mealAvailable) return 'bg-red-500';
  if (liveStatus.kind === 'open') return 'bg-emerald-500';
  if (liveStatus.kind === 'opening_soon') return 'bg-amber-400';
  return 'bg-blue-500';
}

export function TodayView({
  menuPayload,
  dishesById,
  weeksIndex,
  currentMondayDate,
  romeNow,
  selectedDayOfWeek,
  selectedMeal,
  favorites,
  favoriteDishes,
  excludedAllergens,
  hideIncompatible,
  focusTarget,
  userPos,
  distances,
  gpsState,
  gpsMessage,
  onRequestGpsLocation,
  onDismissGpsMessage,
  onOpenMapTab,
  onFocusConsumed,
  onSelectWeek,
  onSelectDay,
  onSelectMeal,
  onToggleFavorite,
  onOpenDish,
  onOpenCanteenInfo,
  onOpenAllergenSheet,
}: TodayViewProps) {
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);
  const [sortByNearest, setSortByNearest] = useState(Boolean(userPos));
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');

  const prevHasPosRef = useRef(Boolean(userPos));
  useEffect(() => {
    const hasPos = Boolean(userPos);
    if (hasPos && !prevHasPosRef.current) {
      setSortByNearest(true);
    } else if (!hasPos && prevHasPosRef.current) {
      setSortByNearest(false);
    }
    prevHasPosRef.current = hasPos;
  }, [userPos]);

  const dayFavoriteMatches = useMemo(
    () =>
      findFavoriteMatchesInWeek(menuPayload, favoriteDishes, {
        dayOfWeek: selectedDayOfWeek,
        meal: selectedMeal,
      }),
    [menuPayload, favoriteDishes, selectedDayOfWeek, selectedMeal],
  );
  const groupedFavoriteMatches = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        dishName: string;
        canteenIds: CanteenId[];
      }
    >();
    for (const m of dayFavoriteMatches) {
      const existing = groups.get(m.dish.normalizedKey);
      if (existing) {
        if (!existing.canteenIds.includes(m.canteenId)) {
          existing.canteenIds.push(m.canteenId);
        }
      } else {
        groups.set(m.dish.normalizedKey, {
          key: m.dish.normalizedKey,
          dishName: m.matchedFavorite.label || m.dish.name,
          canteenIds: [m.canteenId],
        });
      }
    }
    return Array.from(groups.values());
  }, [dayFavoriteMatches]);
  const [viewMode, setViewMode] = useState<'swipe' | 'grid'>('swipe');
  const [activeIndex, setActiveIndex] = useState(0);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const programmaticScrollUntilRef = useRef<number>(0);
  const onFocusConsumedRef = useRef(onFocusConsumed);
  onFocusConsumedRef.current = onFocusConsumed;
  const selectedCanteenIdRef = useRef<CanteenId | null>(null);

  const selectedIsoDate = useMemo(
    () => addDaysToIso(menuPayload.mondayDate, selectedDayOfWeek - 1),
    [menuPayload.mondayDate, selectedDayOfWeek],
  );

  const isCurrentWeek =
    menuPayload.mondayDate >= getMondayOfDate(romeNow.isoDate);

  const dayTabs = useMemo(
    () =>
      DAY_LABELS.map((d) => {
        const date = addDaysToIso(menuPayload.mondayDate, d.dayOfWeek - 1);
        const dayNum = Number(date.split('-')[2]);
        return {
          ...d,
          date,
          dayNum,
          isToday: date === romeNow.isoDate,
        };
      }),
    [menuPayload.mondayDate, romeNow.isoDate],
  );

  const weekNav = useMemo(
    () =>
      getWeekNavigationState(
        menuPayload.weekId,
        menuPayload.mondayDate,
        weeksIndex,
        currentMondayDate,
      ),
    [menuPayload.weekId, menuPayload.mondayDate, weeksIndex, currentMondayDate],
  );

  const mealCounts = useMemo(() => {
    let pranzo = 0;
    let cena = 0;
    for (const c of CANTEENS) {
      const weekMenu = menuPayload.canteens[c.id];
      if (!weekMenu || isCanteenMenuUnpublishedForWeek(weekMenu, menuPayload.mondayDate)) {
        continue;
      }
      const day = weekMenu.days.find(
        (d) => d.dayOfWeek === selectedDayOfWeek || d.date === selectedIsoDate,
      );
      if (day?.meals.pranzo?.available) pranzo += 1;
      if (day?.meals.cena?.available) cena += 1;
    }
    return { pranzo, cena };
  }, [menuPayload, selectedDayOfWeek, selectedIsoDate]);

  // Ordine intelligente: Preferite aperte -> Altre aperte -> Chiuse/non pubblicate nel turno selezionato
  const orderedCards = useMemo(() => {
    return CANTEENS.map((meta) => {
      const weekMenu = menuPayload.canteens[meta.id];
      const menuNotPublished = isCanteenMenuUnpublishedForWeek(
        weekMenu,
        menuPayload.mondayDate,
      );
      const day = menuNotPublished
        ? undefined
        : weekMenu?.days.find(
            (d) => d.dayOfWeek === selectedDayOfWeek || d.date === selectedIsoDate,
          );
      const liveStatus = weekMenu
        ? getCanteenLiveStatus(weekMenu, romeNow)
        : { kind: 'closed_today' as const, label: 'Non disponibile' };
      const mealAvailable = Boolean(day?.meals[selectedMeal]?.available);
      const expectedOpen = Boolean(weekMenu?.schedule[selectedDayOfWeek]?.[selectedMeal]);
      const isFavorite = favorites.includes(meta.id);
      return {
        meta,
        weekMenu,
        day,
        liveStatus,
        mealAvailable,
        menuNotPublished,
        expectedOpen,
        isFavorite,
      };
    })
      .filter((item) => {
        if (!item.weekMenu) return false;
        if (onlyFavorites && !item.isFavorite) return false;
        if (
          onlyOpenNow &&
          item.liveStatus.kind !== 'open' &&
          item.liveStatus.kind !== 'opening_soon'
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortByNearest && userPos) {
          if (a.mealAvailable !== b.mealAvailable) return a.mealAvailable ? -1 : 1;
          const da = distances[a.meta.id]?.meters ?? Number.POSITIVE_INFINITY;
          const db = distances[b.meta.id]?.meters ?? Number.POSITIVE_INFINITY;
          if (da !== db) return da - db;
          return 0;
        }
        // Le mense secondarie restano in fondo al carosello salvo aggiunta ai preferiti
        const aSec = Boolean(a.meta.secondary) && !a.isFavorite;
        const bSec = Boolean(b.meta.secondary) && !b.isFavorite;
        if (aSec !== bSec) return aSec ? 1 : -1;
        if (a.mealAvailable !== b.mealAvailable) return a.mealAvailable ? -1 : 1;
        if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
        return 0;
      });
  }, [
    menuPayload,
    selectedDayOfWeek,
    selectedIsoDate,
    romeNow,
    selectedMeal,
    favorites,
    onlyFavorites,
    onlyOpenNow,
    sortByNearest,
    userPos,
    distances,
  ]);

  const safeIndex = Math.min(activeIndex, Math.max(0, orderedCards.length - 1));

  // Mantiene ancorato il carosello sulla mensa selezionata anche quando cambia giorno, turno o ordine
  useLayoutEffect(() => {
    if (focusTarget || orderedCards.length === 0) return;

    const currentId = selectedCanteenIdRef.current;
    if (!currentId) {
      selectedCanteenIdRef.current = orderedCards[0].meta.id;
      return;
    }

    const nextIdx = orderedCards.findIndex((c) => c.meta.id === currentId);
    const resolvedIdx = nextIdx === -1 ? 0 : nextIdx;
    selectedCanteenIdRef.current = orderedCards[resolvedIdx].meta.id;
    setActiveIndex(resolvedIdx);

    // Protegge da eventi `scroll` spuri generati dal cambio altezza delle card su iOS WebKit
    programmaticScrollUntilRef.current = Math.max(
      programmaticScrollUntilRef.current,
      Date.now() + 250,
    );

    const alignScroll = () => {
      const el = carouselRef.current;
      if (!el || el.clientWidth <= 0) return;
      const targetLeft = resolvedIdx * el.clientWidth;
      if (Math.abs(el.scrollLeft - targetLeft) > 2) {
        programmaticScrollUntilRef.current = Math.max(
          programmaticScrollUntilRef.current,
          Date.now() + 350,
        );
        el.scrollLeft = targetLeft;
      }
    };

    alignScroll();
    const rafId = window.requestAnimationFrame(alignScroll);
    return () => window.cancelAnimationFrame(rafId);
  }, [orderedCards, focusTarget]);

  // Porta il carosello sulla mensa richiesta da Mappa o Ricettario (rimuovendo eventuali filtri bloccanti)
  useEffect(() => {
    if (!focusTarget) return;
    selectedCanteenIdRef.current = focusTarget.canteenId;
    const idx = orderedCards.findIndex(
      (c) => c.meta.id === focusTarget.canteenId,
    );
    if (idx === -1) {
      if (onlyFavorites || onlyOpenNow) {
        setOnlyFavorites(false);
        setOnlyOpenNow(false);
      } else {
        onFocusConsumedRef.current?.();
      }
      return;
    }
    setActiveIndex(idx);
    const rafId = window.requestAnimationFrame(() => {
      const el = carouselRef.current;
      if (el && el.clientWidth > 0) {
        programmaticScrollUntilRef.current = Date.now() + 300;
        el.scrollTo({ left: idx * el.clientWidth, behavior: 'auto' });
      }
      onFocusConsumedRef.current?.();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [focusTarget, orderedCards, onlyFavorites, onlyOpenNow]);

  // Centra automaticamente la pill della mensa selezionata nella barra orizzontale
  useEffect(() => {
    const pill = pillRefs.current[safeIndex];
    if (pill) {
      pill.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  }, [safeIndex]);

  const scrollToSlide = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, orderedCards.length - 1));
    selectedCanteenIdRef.current = orderedCards[clamped]?.meta.id ?? null;
    setActiveIndex(clamped);
    const el = carouselRef.current;
    if (!el) return;
    programmaticScrollUntilRef.current = Date.now() + 800;
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
  };

  const handleCarouselScroll = () => {
    if (Date.now() < programmaticScrollUntilRef.current) return;
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const nearest = Math.round(el.scrollLeft / el.clientWidth);
    if (nearest !== activeIndex && nearest >= 0 && nearest < orderedCards.length) {
      selectedCanteenIdRef.current = orderedCards[nearest]?.meta.id ?? null;
      setActiveIndex(nearest);
    }
  };

  const toggleDiet = (next: Exclude<DietFilter, 'all'>) => {
    setDietFilter((prev) => (prev === next ? 'all' : next));
  };

  return (
    <div className="space-y-3">
      {/* Citazione Severance leggibile in apertura della vista principale */}
      <figure className="glass-control flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/85 px-4 py-2.5 dark:border-slate-800/80 dark:bg-[#111827]/85">
        <Quote className="mt-0.5 h-4 w-4 shrink-0 text-blue-500 dark:text-blue-400" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <blockquote className="text-[15px] font-medium italic leading-snug text-slate-800 dark:text-slate-100">
            &ldquo;Okay, kids. Let&apos;s find out what&apos;s for dinner&rdquo;
          </blockquote>
          <figcaption className="mt-1 flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>— Irving B.</span>
            <span className="rounded-md bg-blue-100/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
              Severance · S01E08
            </span>
          </figcaption>
        </div>
      </figure>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
            Vivenda Sett. {menuPayload.vivendaWeekNumber}/4
          </span>
          {weekNav.isFutureWeek && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              Anteprima
            </span>
          )}
        </div>

        <div className="glass-control inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => weekNav.prevWeekId && onSelectWeek(weekNav.prevWeekId)}
            disabled={!weekNav.prevWeekId}
            aria-label="Settimana precedente"
            title={
              weekNav.prevWeekId
                ? 'Settimana precedente'
                : 'Nessuna settimana precedente'
            }
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 active:scale-95 disabled:pointer-events-none disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="px-1.5 text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
            {formatWeekDateRange(menuPayload.mondayDate, menuPayload.sundayDate)}
          </span>

          <button
            type="button"
            onClick={() => weekNav.nextWeekId && onSelectWeek(weekNav.nextWeekId)}
            disabled={!weekNav.nextWeekId}
            aria-label="Settimana successiva"
            title={
              weekNav.nextWeekId
                ? 'Settimana successiva'
                : 'Limite anteprima settimane raggiunto'
            }
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 active:scale-95 disabled:pointer-events-none disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isCurrentWeek && romeNow.dayOfWeek === 7 && selectedDayOfWeek !== 7 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          Domenica le mense universitarie sono chiuse (attiva solo Centro Olimpico) · anteprima {formatWeekDateRange(menuPayload.mondayDate, menuPayload.sundayDate)}.
        </div>
      )}

      {/* Riga 1: Tutti i 7 giorni Lun–Dom comodi e ben spaziati */}
      <div
        role="tablist"
        aria-label="Giorni della settimana"
        className="grid grid-cols-7 gap-1"
      >
        {dayTabs.map((tab) => {
          const active = tab.dayOfWeek === selectedDayOfWeek;
          return (
            <button
              key={tab.dayOfWeek}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectDay(tab.dayOfWeek)}
              className={`relative flex flex-col items-center justify-center rounded-2xl border py-1.5 transition active:scale-95 ${
                active
                  ? 'glass-active-blue border-blue-600 bg-blue-600 text-white shadow-xs shadow-blue-600/20'
                  : 'glass-control border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200'
              }`}
            >
              <span className="text-[11px] font-bold uppercase leading-tight">
                {tab.short}
              </span>
              <span
                className={`text-sm font-extrabold leading-tight ${
                  active ? 'text-white' : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {tab.dayNum}
              </span>
              {tab.isToday && (
                <span
                  title="Oggi"
                  className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${
                    active ? 'bg-amber-300' : 'bg-blue-600'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Riga 2: Switch Pranzo/Cena a larghezza piena */}
      <div className="glass-control grid w-full grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => onSelectMeal('pranzo')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-extrabold transition ${
            selectedMeal === 'pranzo'
              ? 'bg-amber-50 text-amber-950 ring-1 ring-amber-300/80 shadow-xs dark:bg-slate-800/95 dark:text-white dark:ring-0'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Sun className="h-4 w-4 text-amber-500" />
          <span>Pranzo</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
              selectedMeal === 'pranzo'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {mealCounts.pranzo}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMeal('cena')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-extrabold transition ${
            selectedMeal === 'cena'
              ? 'bg-blue-50 text-blue-950 ring-1 ring-blue-300/80 shadow-xs dark:bg-slate-800/95 dark:text-white dark:ring-0'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Moon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>Cena</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
              selectedMeal === 'cena'
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {mealCounts.cena}
          </span>
        </button>
      </div>

      {/* Riga 3: Chip filtri rapidi con distinzione netta tra Vegetariano e Vegano */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-0.5 py-0.5">
        <button
          type="button"
          onClick={() => setOnlyFavorites((p) => !p)}
          title="Solo mense preferite"
          className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
            onlyFavorites
              ? 'border-amber-400 bg-amber-100/90 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
              : 'glass-control border-slate-200 bg-white text-slate-700 ring-1 ring-amber-300/60 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:ring-0'
          }`}
        >
          <Star className={`h-3.5 w-3.5 text-amber-500 ${onlyFavorites ? 'fill-current' : ''}`} />
          <span>Preferiti</span>
        </button>

        <button
          type="button"
          onClick={() => setOnlyOpenNow((p) => !p)}
          className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
            onlyOpenNow
              ? 'border-emerald-500 bg-emerald-100/90 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
              : 'glass-control border-slate-200 bg-white text-slate-700 ring-1 ring-emerald-300/60 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:ring-0'
          }`}
        >
          <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Aperte</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!userPos) {
              onRequestGpsLocation();
            } else {
              setSortByNearest((p) => !p);
            }
          }}
          title={
            userPos
              ? 'Ordina per vicinanza'
              : 'Calcola la distanza dalla tua posizione'
          }
          className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
            sortByNearest && userPos
              ? 'border-blue-600 bg-blue-100/90 text-blue-900 dark:border-blue-500 dark:bg-blue-950/70 dark:text-blue-200'
              : 'glass-control border-slate-200 bg-white text-slate-700 ring-1 ring-blue-300/60 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:ring-0'
          }`}
        >
          <LocateFixed
            className={`h-3.5 w-3.5 text-blue-600 dark:text-blue-400 ${
              gpsState === 'locating' ? 'animate-spin' : ''
            }`}
          />
          <span>{gpsState === 'locating' ? 'GPS...' : 'Vicino'}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleDiet('vegetariano')}
          className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
            dietFilter === 'vegetariano'
              ? 'border-lime-500 bg-lime-100 text-lime-950 dark:border-lime-600 dark:bg-lime-950/70 dark:text-lime-200'
              : 'glass-control border-lime-300 bg-white text-lime-900 ring-1 ring-lime-400/70 dark:border-lime-900/50 dark:bg-[#111827] dark:text-slate-200 dark:ring-0'
          }`}
        >
          <Leaf className="h-3.5 w-3.5 text-lime-600 dark:text-lime-400" />
          <span>Vegetariano</span>
        </button>

        <button
          type="button"
          onClick={() => toggleDiet('vegano')}
          className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition ${
            dietFilter === 'vegano'
              ? 'border-teal-600 bg-teal-600 text-white shadow-2xs dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
              : 'glass-control border-teal-300 bg-white text-teal-800 ring-1 ring-teal-400/70 dark:border-teal-900/50 dark:bg-[#111827] dark:text-teal-300 dark:ring-0'
          }`}
        >
          <Sprout
            className={`h-3.5 w-3.5 ${
              dietFilter === 'vegano'
                ? 'text-white dark:text-slate-950'
                : 'text-teal-600 dark:text-teal-400'
            }`}
          />
          <span>Vegano</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenAllergenSheet()}
          title="Filtra allergeni"
          className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
            excludedAllergens.length > 0
              ? 'border-red-400 bg-red-100/90 text-red-900 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200'
              : 'glass-control border-slate-200 bg-white text-slate-700 ring-1 ring-red-300/60 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:ring-0'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
          <span>{excludedAllergens.length > 0 ? excludedAllergens.length : 'Allergeni'}</span>
        </button>
      </div>

      {gpsMessage && (
        <div className="flex items-start justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/95 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="space-y-1.5">
            <p>{gpsMessage}</p>
            <button
              type="button"
              onClick={onOpenMapTab}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              <MapPin className="h-3 w-3" />
              Apri Mappa
            </button>
          </div>
          <button
            type="button"
            onClick={onDismissGpsMessage}
            aria-label="Chiudi avviso posizione"
            className="rounded-lg p-1 text-amber-700 hover:bg-amber-100 dark:text-amber-300"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Contenuto: Carosello Swipe centrato su 1 mensa alla volta */}
      {orderedCards.length === 0 ? (
        <div className="glass-card rounded-3xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-base font-bold text-slate-800 dark:text-slate-100">
            {onlyFavorites && favorites.length === 0
              ? 'Nessuna mensa preferita salvata.'
              : onlyOpenNow
                ? 'Nessuna mensa aperta in questo momento.'
                : 'Nessuna mensa disponibile con i filtri attivi.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setOnlyFavorites(false);
              setOnlyOpenNow(false);
            }}
            className="glass-active-blue mt-3 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white"
          >
            Mostra tutte le mense
          </button>
        </div>
      ) : (
        <>
          {/* Avviso rapido quando almeno un piatto del cuore compare nel turno selezionato */}
          {groupedFavoriteMatches.length > 0 && (
            <div className="rounded-2xl border border-rose-200/90 bg-rose-50/90 px-3 py-2 dark:border-rose-900/60 dark:bg-rose-950/35">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-rose-800 dark:text-rose-200">
                <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                <span>
                  Piatti del cuore a{' '}
                  {selectedMeal === 'pranzo' ? 'pranzo' : 'cena'}:
                </span>
              </div>
              <div className="space-y-1.5">
                {groupedFavoriteMatches.map((group) => (
                  <div
                    key={`today-fav-${group.key}`}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span className="text-xs font-bold text-rose-950 dark:text-rose-100">
                      {group.dishName}
                    </span>
                    {group.canteenIds.map((canteenId) => {
                      const targetIdx = orderedCards.findIndex(
                        (c) => c.meta.id === canteenId,
                      );
                      const shortName =
                        CANTEEN_BY_ID[canteenId]?.shortName ?? canteenId;
                      return (
                        <button
                          key={`today-fav-${group.key}-${canteenId}`}
                          type="button"
                          onClick={() => {
                            if (viewMode === 'grid') setViewMode('swipe');
                            if (targetIdx !== -1) scrollToSlide(targetIdx);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-300/80 bg-white/95 px-2 py-0.5 text-[11px] font-extrabold text-blue-600 shadow-2xs transition active:scale-95 dark:border-rose-800 dark:bg-slate-900/90 dark:text-blue-400"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                          <span>{shortName}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Barra pill mense sincronizzata con lo swipe */}
          <div className="flex items-center gap-2">
            <div className="no-scrollbar flex flex-1 items-center gap-2 overflow-x-auto py-0.5">
              {orderedCards.map((item, idx) => {
                const selected = viewMode === 'swipe' && idx === safeIndex;
                const dotColor = getPillDotColor(
                  item.liveStatus,
                  item.mealAvailable,
                  item.menuNotPublished,
                  item.expectedOpen,
                );
                const dist = distances[item.meta.id];
                return (
                  <button
                    key={item.meta.id}
                    ref={(el) => {
                      pillRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => {
                      if (viewMode === 'grid') setViewMode('swipe');
                      scrollToSlide(idx);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition active:scale-95 ${
                      selected
                        ? 'glass-active-blue border-blue-600 bg-blue-600 text-white shadow-xs shadow-blue-600/20'
                        : 'glass-control border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        selected ? 'bg-white' : dotColor
                      }`}
                    />
                    <span>{item.meta.shortName}</span>
                    {dist && (
                      <span
                        className={`text-[11px] font-semibold ${
                          selected
                            ? 'text-blue-100'
                            : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {formatDistance(dist.meters)}
                      </span>
                    )}
                    {item.isFavorite && (
                      <Star
                        className={`h-3 w-3 fill-current ${
                          selected ? 'text-amber-300' : 'text-amber-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'swipe' ? 'grid' : 'swipe'))}
              title={
                viewMode === 'swipe'
                  ? 'Mostra tutte le mense in griglia'
                  : 'Torna alla vista swipe (1 mensa)'
              }
              className="glass-control hidden shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:border-blue-300 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 sm:inline-flex"
            >
              {viewMode === 'swipe' ? (
                <>
                  <LayoutGrid className="h-4 w-4 text-blue-600" /> Tutte
                </>
              ) : (
                <>
                  <Smartphone className="h-4 w-4 text-blue-600" /> Swipe
                </>
              )}
            </button>
          </div>

          {viewMode === 'swipe' ? (
            <div className="space-y-2.5">
              {/* Carosello orizzontale swipeable */}
              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                onPointerDown={() => {
                  programmaticScrollUntilRef.current = 0;
                }}
                onTouchStart={() => {
                  programmaticScrollUntilRef.current = 0;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') scrollToSlide(safeIndex - 1);
                  if (e.key === 'ArrowRight') scrollToSlide(safeIndex + 1);
                }}
                tabIndex={0}
                aria-roledescription="carousel"
                aria-label="Mense DiSCo"
                className="snap-carousel no-scrollbar flex items-start overflow-x-auto focus:outline-none"
              >
                {orderedCards.map(
                  ({
                    meta,
                    weekMenu,
                    day,
                    liveStatus,
                    isFavorite,
                    menuNotPublished,
                  }) => (
                    <div
                      key={meta.id}
                      className="w-full shrink-0 snap-center px-0.5"
                    >
                      <CanteenCard
                        meta={meta}
                        weekMenu={weekMenu!}
                        day={day}
                        dishesById={dishesById}
                        selectedDayOfWeek={selectedDayOfWeek}
                        selectedMeal={selectedMeal}
                        isSelectedDayToday={selectedIsoDate === romeNow.isoDate}
                        liveStatus={liveStatus}
                        isFavorite={isFavorite}
                        menuNotPublished={menuNotPublished}
                        dietFilter={dietFilter}
                        excludedAllergens={excludedAllergens}
                        hideIncompatible={hideIncompatible}
                        distanceInfo={distances[meta.id] ?? null}
                        favoriteDishes={favoriteDishes}
                        onToggleFavorite={onToggleFavorite}
                        onOpenDish={onOpenDish}
                        onOpenCanteenInfo={onOpenCanteenInfo}
                        onSwitchMeal={onSelectMeal}
                      />
                    </div>
                  ),
                )}
              </div>

              {/* Paginazione con frecce comode e pallini */}
              <div className="flex items-center justify-center gap-4 pt-0.5">
                <button
                  type="button"
                  onClick={() => scrollToSlide(safeIndex - 1)}
                  disabled={safeIndex === 0}
                  aria-label="Mensa precedente"
                  className="glass-control flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-blue-400 disabled:opacity-30 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-2">
                  {orderedCards.map((item, idx) => {
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={item.meta.id}
                        type="button"
                        onClick={() => scrollToSlide(idx)}
                        aria-label={`Vai a ${item.meta.name}`}
                        className={`h-2 rounded-full transition-all ${
                          active
                            ? 'w-6 bg-blue-600'
                            : item.mealAvailable
                              ? 'w-2 bg-slate-300 hover:bg-blue-400 dark:bg-slate-700'
                              : item.menuNotPublished && item.expectedOpen
                                ? 'w-2 bg-amber-300 dark:bg-amber-800/80'
                                : 'w-2 bg-red-300 dark:bg-red-900/70'
                        }`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => scrollToSlide(safeIndex + 1)}
                  disabled={safeIndex >= orderedCards.length - 1}
                  aria-label="Mensa successiva"
                  className="glass-control flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-blue-400 disabled:opacity-30 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {orderedCards.map(
                ({
                  meta,
                  weekMenu,
                  day,
                  liveStatus,
                  isFavorite,
                  menuNotPublished,
                }) => (
                  <CanteenCard
                    key={meta.id}
                    meta={meta}
                    weekMenu={weekMenu!}
                    day={day}
                    dishesById={dishesById}
                    selectedDayOfWeek={selectedDayOfWeek}
                    selectedMeal={selectedMeal}
                    isSelectedDayToday={selectedIsoDate === romeNow.isoDate}
                    liveStatus={liveStatus}
                    isFavorite={isFavorite}
                    menuNotPublished={menuNotPublished}
                    dietFilter={dietFilter}
                    excludedAllergens={excludedAllergens}
                    hideIncompatible={hideIncompatible}
                    distanceInfo={distances[meta.id] ?? null}
                    favoriteDishes={favoriteDishes}
                    onToggleFavorite={onToggleFavorite}
                    onOpenDish={onOpenDish}
                    onOpenCanteenInfo={onOpenCanteenInfo}
                    onSwitchMeal={onSelectMeal}
                  />
                ),
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
