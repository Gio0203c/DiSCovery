/**
 * Vista principale "Menù" riprogettata per smartphone:
 * - controlli super-compatti in alto (giorni Lun–Sab, switch Pranzo/Cena, filtri rapidi)
 * - barra rapida delle 6 mense con stato colorato (Verde=aperta, Giallo=apre presto, Blu=disponibile, Rosso=chiusa)
 * - carosello centrale centrato su UNA mensa alla volta con swipe fluido orizzontale (scroll-snap),
 *   frecce < / > per desktop e opzione Griglia su schermi larghi.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  Moon,
  ShieldAlert,
  Smartphone,
  Sprout,
  Star,
  Sun,
} from 'lucide-react';
import { CANTEENS } from '../lib/canteens';
import {
  addDaysToIso,
  formatDayMonth,
  getCanteenLiveStatus,
  getMondayOfDate,
  type CanteenLiveStatus,
  type RomeNowParts,
} from '../lib/time';
import type {
  CanteenId,
  CurrentMenusPayload,
  Dish,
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
];

interface TodayViewProps {
  menuPayload: CurrentMenusPayload;
  weeksIndex: WeeksIndex | null;
  selectedWeekId: string | null;
  romeNow: RomeNowParts;
  selectedDayOfWeek: number;
  selectedMeal: MealType;
  favorites: CanteenId[];
  excludedAllergens: number[];
  hideIncompatible: boolean;
  onSelectWeek: (weekId: string) => void;
  onSelectDay: (dayOfWeek: number) => void;
  onSelectMeal: (meal: MealType) => void;
  onToggleFavorite: (id: CanteenId) => void;
  onOpenDish: (dish: Dish) => void;
  onOpenAllergenSheet: (code?: number) => void;
  onOpenVivendaCycle: () => void;
}

function getPillDotColor(
  liveStatus: CanteenLiveStatus,
  mealAvailable: boolean,
): string {
  if (!mealAvailable) return 'bg-red-500';
  if (liveStatus.kind === 'open') return 'bg-emerald-500';
  if (liveStatus.kind === 'opening_soon') return 'bg-amber-400';
  return 'bg-blue-500';
}

export function TodayView({
  menuPayload,
  weeksIndex,
  selectedWeekId,
  romeNow,
  selectedDayOfWeek,
  selectedMeal,
  favorites,
  excludedAllergens,
  hideIncompatible,
  onSelectWeek,
  onSelectDay,
  onSelectMeal,
  onToggleFavorite,
  onOpenDish,
  onOpenAllergenSheet,
  onOpenVivendaCycle,
}: TodayViewProps) {
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [viewMode, setViewMode] = useState<'swipe' | 'grid'>('swipe');
  const [activeIndex, setActiveIndex] = useState(0);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const programmaticScrollUntilRef = useRef<number>(0);

  const selectedIsoDate = useMemo(
    () => addDaysToIso(menuPayload.mondayDate, selectedDayOfWeek - 1),
    [menuPayload.mondayDate, selectedDayOfWeek],
  );

  const isCurrentWeek =
    getMondayOfDate(romeNow.isoDate) === menuPayload.mondayDate;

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

  const mealCounts = useMemo(() => {
    let pranzo = 0;
    let cena = 0;
    for (const c of CANTEENS) {
      const weekMenu = menuPayload.canteens[c.id];
      const day = weekMenu?.days.find(
        (d) => d.dayOfWeek === selectedDayOfWeek || d.date === selectedIsoDate,
      );
      if (day?.meals.pranzo?.available) pranzo += 1;
      if (day?.meals.cena?.available) cena += 1;
    }
    return { pranzo, cena };
  }, [menuPayload, selectedDayOfWeek, selectedIsoDate]);

  // Ordine intelligente: Preferite aperte -> Altre aperte -> Chiuse nel turno selezionato
  const orderedCards = useMemo(() => {
    return CANTEENS.map((meta) => {
      const weekMenu = menuPayload.canteens[meta.id];
      const day = weekMenu?.days.find(
        (d) => d.dayOfWeek === selectedDayOfWeek || d.date === selectedIsoDate,
      );
      const liveStatus = weekMenu
        ? getCanteenLiveStatus(weekMenu, romeNow)
        : { kind: 'closed_today' as const, label: 'Non disponibile' };
      const mealAvailable = Boolean(day?.meals[selectedMeal]?.available);
      const isFavorite = favorites.includes(meta.id);
      return { meta, weekMenu, day, liveStatus, mealAvailable, isFavorite };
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
  ]);

  const safeIndex = Math.min(activeIndex, Math.max(0, orderedCards.length - 1));

  // Quando cambiano giorno, turno o filtri principali, torna alla prima mensa aperta
  useEffect(() => {
    setActiveIndex(0);
    if (carouselRef.current) {
      programmaticScrollUntilRef.current = Date.now() + 250;
      carouselRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [selectedDayOfWeek, selectedMeal, onlyFavorites, onlyOpenNow]);

  // Centra automaticamente la pill della mensa selezionata nella barra orizzontale
  useEffect(() => {
    const pill = pillRefs.current[safeIndex];
    if (pill) {
      pill.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  }, [safeIndex]);

  const scrollToSlide = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, orderedCards.length - 1));
    setActiveIndex(clamped);
    const el = carouselRef.current;
    if (!el) return;
    programmaticScrollUntilRef.current = Date.now() + 400;
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
  };

  const handleCarouselScroll = () => {
    if (Date.now() < programmaticScrollUntilRef.current) return;
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const nearest = Math.round(el.scrollLeft / el.clientWidth);
    if (nearest !== activeIndex && nearest >= 0 && nearest < orderedCards.length) {
      setActiveIndex(nearest);
    }
  };

  const toggleDiet = (next: Exclude<DietFilter, 'all'>) => {
    setDietFilter((prev) => (prev === next ? 'all' : next));
  };

  const activeCard = orderedCards[safeIndex];

  return (
    <div className="space-y-2.5">
      {/* Striscia settimana (solo se archiviate più settimane) o avviso domenica */}
      {weeksIndex && weeksIndex.weeks.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Vivenda Sett. {menuPayload.vivendaWeekNumber}/4
          </span>
          <div className="relative">
            <select
              aria-label="Seleziona settimana"
              value={selectedWeekId ?? menuPayload.weekId}
              onChange={(e) => onSelectWeek(e.target.value)}
              className="appearance-none rounded-lg border border-slate-200 bg-white py-1 pl-2.5 pr-7 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {weeksIndex.weeks.map((w) => (
                <option key={w.weekId} value={w.weekId}>
                  {w.weekId} ({formatDayMonth(w.mondayDate)}–{formatDayMonth(w.sundayDate)})
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1.5 h-3.5 w-3.5 text-slate-400" />
          </div>
        </div>
      )}

      {isCurrentWeek && romeNow.dayOfWeek === 7 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          Domenica mense chiuse · vedi i menù della settimana {menuPayload.weekId}.
        </div>
      )}

      {/* Riga 1: Tutti i 6 giorni Lun–Sab sempre visibili senza scorrimento */}
      <div
        role="tablist"
        aria-label="Giorni della settimana"
        className="grid grid-cols-6 gap-1"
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
              className={`relative flex flex-col items-center justify-center rounded-xl border py-1.5 transition active:scale-95 ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white shadow-xs shadow-blue-600/25'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200'
              }`}
            >
              <span className="text-[10px] font-bold uppercase leading-none">
                {tab.short}
              </span>
              <span
                className={`mt-0.5 text-xs font-extrabold leading-none ${
                  active ? 'text-white' : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {tab.dayNum}
              </span>
              {tab.isToday && (
                <span
                  title="Oggi"
                  className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${
                    active ? 'bg-amber-300' : 'bg-blue-600'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Riga 2: Switch Pranzo/Cena compatto + chip filtri a scorrimento rapido */}
      <div className="flex items-center gap-2">
        <div className="grid shrink-0 grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onSelectMeal('pranzo')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              selectedMeal === 'pranzo'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            <span>Pranzo</span>
            <span className="text-[10px] text-slate-400">{mealCounts.pranzo}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMeal('cena')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              selectedMeal === 'cena'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Moon className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>Cena</span>
            <span className="text-[10px] text-slate-400">{mealCounts.cena}</span>
          </button>
        </div>

        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          <button
            type="button"
            onClick={() => setOnlyFavorites((p) => !p)}
            title="Solo mense preferite"
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
              onlyFavorites
                ? 'border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <Star className={`h-3 w-3 text-amber-500 ${onlyFavorites ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">Preferite</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyOpenNow((p) => !p)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
              onlyOpenNow
                ? 'border-emerald-500 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <Clock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            Aperte
          </button>

          <button
            type="button"
            onClick={() => toggleDiet('vegetariano')}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
              dietFilter === 'vegetariano'
                ? 'border-green-500 bg-green-100 text-green-900 dark:border-green-700 dark:bg-green-950/60 dark:text-green-200'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <Sprout className="h-3 w-3 text-green-600 dark:text-green-400" />
            Veg
          </button>

          <button
            type="button"
            onClick={() => toggleDiet('vegano')}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
              dietFilter === 'vegano'
                ? 'border-emerald-600 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <Sprout className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            Vegano
          </button>

          <button
            type="button"
            onClick={() => onOpenAllergenSheet()}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
              excludedAllergens.length > 0
                ? 'border-red-400 bg-red-100 text-red-900 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <ShieldAlert className="h-3 w-3 text-red-600 dark:text-red-400" />
            {excludedAllergens.length > 0 ? `(${excludedAllergens.length})` : 'Allerg.'}
          </button>
        </div>
      </div>

      {/* Contenuto principale: vuoto oppure Carosello Swipe (default) / Griglia desktop */}
      {orderedCards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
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
            className="mt-3 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-bold text-white"
          >
            Mostra tutte le mense
          </button>
        </div>
      ) : (
        <>
          {/* Barra selezione rapida mense (sincronizzata con lo swipe) */}
          <div className="flex items-center gap-1.5">
            <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
              {orderedCards.map((item, idx) => {
                const selected = viewMode === 'swipe' && idx === safeIndex;
                const dotColor = getPillDotColor(item.liveStatus, item.mealAvailable);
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
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                      selected
                        ? 'border-blue-600 bg-blue-600 text-white shadow-xs shadow-blue-600/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        selected ? 'bg-white' : dotColor
                      }`}
                    />
                    <span>{item.meta.shortName}</span>
                    {item.isFavorite && (
                      <Star
                        className={`h-2.5 w-2.5 fill-current ${
                          selected ? 'text-amber-300' : 'text-amber-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Toggle Swipe/Griglia comodo su schermi grandi */}
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'swipe' ? 'grid' : 'swipe'))}
              title={
                viewMode === 'swipe'
                  ? 'Mostra tutte le mense in griglia'
                  : 'Torna alla vista swipe (1 mensa)'
              }
              className="hidden shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-blue-300 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 sm:inline-flex"
            >
              {viewMode === 'swipe' ? (
                <>
                  <LayoutGrid className="h-3.5 w-3.5 text-blue-600" /> Tutte
                </>
              ) : (
                <>
                  <Smartphone className="h-3.5 w-3.5 text-blue-600" /> Swipe
                </>
              )}
            </button>
          </div>

          {viewMode === 'swipe' ? (
            <div className="space-y-2">
              {/* Barra di navigazione slide (< Nome · 1 / 6 >) */}
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => scrollToSlide(safeIndex - 1)}
                  disabled={safeIndex === 0}
                  aria-label="Mensa precedente"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-blue-400 disabled:opacity-30 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span className="text-slate-800 dark:text-slate-100">
                    {activeCard?.meta.name}
                  </span>
                  <span>·</span>
                  <span>
                    {safeIndex + 1} / {orderedCards.length}
                  </span>
                  <span className="hidden text-[10px] font-medium text-blue-600 dark:text-blue-400 sm:inline">
                    (swipe ↔)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => scrollToSlide(safeIndex + 1)}
                  disabled={safeIndex >= orderedCards.length - 1}
                  aria-label="Mensa successiva"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-blue-400 disabled:opacity-30 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* Carosello orizzontale swipeable centrato su 1 mensa */}
              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') scrollToSlide(safeIndex - 1);
                  if (e.key === 'ArrowRight') scrollToSlide(safeIndex + 1);
                }}
                tabIndex={0}
                aria-roledescription="carousel"
                aria-label="Mense DiSCo"
                className="snap-carousel no-scrollbar flex items-start overflow-x-auto focus:outline-none"
              >
                {orderedCards.map(({ meta, weekMenu, day, liveStatus, isFavorite }) => (
                  <div
                    key={meta.id}
                    className="w-full shrink-0 snap-center px-0.5"
                  >
                    <CanteenCard
                      meta={meta}
                      weekMenu={weekMenu!}
                      day={day}
                      selectedMeal={selectedMeal}
                      liveStatus={liveStatus}
                      isFavorite={isFavorite}
                      dietFilter={dietFilter}
                      excludedAllergens={excludedAllergens}
                      hideIncompatible={hideIncompatible}
                      onToggleFavorite={onToggleFavorite}
                      onOpenDish={onOpenDish}
                      onOpenAllergen={(code) => onOpenAllergenSheet(code)}
                      onOpenVivendaCycle={onOpenVivendaCycle}
                      onSwitchMeal={onSelectMeal}
                    />
                  </div>
                ))}
              </div>

              {/* Indicatori a pallini cliccabili */}
              <div className="flex items-center justify-center gap-1.5 pt-0.5">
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
                          ? 'w-5 bg-blue-600'
                          : item.mealAvailable
                            ? 'w-2 bg-slate-300 hover:bg-blue-400 dark:bg-slate-700'
                            : 'w-2 bg-red-300 dark:bg-red-900/70'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {orderedCards.map(({ meta, weekMenu, day, liveStatus, isFavorite }) => (
                <CanteenCard
                  key={meta.id}
                  meta={meta}
                  weekMenu={weekMenu!}
                  day={day}
                  selectedMeal={selectedMeal}
                  liveStatus={liveStatus}
                  isFavorite={isFavorite}
                  dietFilter={dietFilter}
                  excludedAllergens={excludedAllergens}
                  hideIncompatible={hideIncompatible}
                  onToggleFavorite={onToggleFavorite}
                  onOpenDish={onOpenDish}
                  onOpenAllergen={(code) => onOpenAllergenSheet(code)}
                  onOpenVivendaCycle={onOpenVivendaCycle}
                  onSwitchMeal={onSelectMeal}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
