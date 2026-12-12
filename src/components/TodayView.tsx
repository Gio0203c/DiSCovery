/**
 * Vista principale "Menù": permette di scegliere settimana (se archiviate più settimane),
 * giorno (Lun–Sab), turno (Pranzo/Cena) e filtri rapidi (Preferite, Aperte ora, Vegetariano,
 * Vegano, Allergeni), separando in fondo le mense chiuse nel turno selezionato.
 */

import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Moon,
  ShieldAlert,
  Sprout,
  Star,
  Sun,
} from 'lucide-react';
import { CANTEENS } from '../lib/canteens';
import {
  addDaysToIso,
  formatDayMonth,
  formatLongItalianDate,
  getCanteenLiveStatus,
  getMondayOfDate,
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
  { dayOfWeek: 1, short: 'Lun', full: 'Lunedì' },
  { dayOfWeek: 2, short: 'Mar', full: 'Martedì' },
  { dayOfWeek: 3, short: 'Mer', full: 'Mercoledì' },
  { dayOfWeek: 4, short: 'Gio', full: 'Giovedì' },
  { dayOfWeek: 5, short: 'Ven', full: 'Venerdì' },
  { dayOfWeek: 6, short: 'Sab', full: 'Sabato' },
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
  const [showClosedSection, setShowClosedSection] = useState(false);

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
        return {
          ...d,
          date,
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

  const cardsData = useMemo(() => {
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
    }).filter((item) => {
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

  // Ordina mettendo prima le mense preferite dell'utente mantenendo per il resto l'ordine di `CANTEENS`
  const sortedOpenCards = useMemo(() => {
    return cardsData
      .filter((c) => c.mealAvailable)
      .sort((a, b) => {
        if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
        return 0;
      });
  }, [cardsData]);

  const closedCards = useMemo(
    () =>
      cardsData
        .filter((c) => !c.mealAvailable)
        .sort((a, b) => {
          if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
          return 0;
        }),
    [cardsData],
  );

  const toggleDiet = (next: Exclude<DietFilter, 'all'>) => {
    setDietFilter((prev) => (prev === next ? 'all' : next));
  };

  return (
    <div className="space-y-4">
      {/* Week Header & Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#D94E28] dark:text-[#FF8A65]">
            {formatLongItalianDate(selectedIsoDate)}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Ciclo Vivenda: <strong className="text-stone-700 dark:text-stone-200">Settimana {menuPayload.vivendaWeekNumber} di 4</strong>
          </p>
        </div>

        {weeksIndex && weeksIndex.weeks.length > 1 ? (
          <div className="relative">
            <select
              aria-label="Seleziona settimana"
              value={selectedWeekId ?? menuPayload.weekId}
              onChange={(e) => onSelectWeek(e.target.value)}
              className="appearance-none rounded-xl border border-stone-200 bg-white py-1.5 pl-3 pr-8 text-xs font-semibold text-stone-700 shadow-xs focus:border-[#D94E28] focus:outline-none dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-200"
            >
              {weeksIndex.weeks.map((w) => (
                <option key={w.weekId} value={w.weekId}>
                  {w.weekId} ({formatDayMonth(w.mondayDate)}–{formatDayMonth(w.sundayDate)})
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-2 h-3.5 w-3.5 text-stone-400" />
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-600 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300">
            <Calendar className="h-3.5 w-3.5 text-[#D94E28]" />
            {formatDayMonth(menuPayload.mondayDate)}–{formatDayMonth(menuPayload.sundayDate)}
          </span>
        )}
      </div>

      {isCurrentWeek && romeNow.dayOfWeek === 7 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          Oggi è domenica: tutte le mense DiSCo sono chiuse. Qui vedi i menù della settimana {menuPayload.weekId}.
        </div>
      )}

      {/* Day Pills (Lun–Sab) */}
      <div
        role="tablist"
        aria-label="Giorni della settimana"
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:grid sm:grid-cols-6 sm:px-0"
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
              className={`flex min-w-[68px] shrink-0 flex-col items-center rounded-2xl border px-3 py-2 text-center transition active:scale-95 ${
                active
                  ? 'border-[#D94E28] bg-[#D94E28] text-white shadow-sm shadow-[#D94E28]/25'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-200'
              }`}
            >
              <span className="text-xs font-bold">{tab.short}</span>
              <span
                className={`mt-0.5 text-[11px] font-medium ${
                  active ? 'text-white/90' : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                {formatDayMonth(tab.date)}
              </span>
              {tab.isToday && (
                <span
                  className={`mt-1 rounded-full px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider ${
                    active
                      ? 'bg-white/25 text-white'
                      : 'bg-[#D94E28]/15 text-[#C23E1B] dark:text-[#FF8A65]'
                  }`}
                >
                  Oggi
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Meal Switch (Pranzo / Cena) + Filter Chips */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 rounded-2xl border border-stone-200 bg-stone-100/80 p-1 dark:border-stone-800 dark:bg-[#181614]">
          <button
            type="button"
            onClick={() => onSelectMeal('pranzo')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-bold transition ${
              selectedMeal === 'pranzo'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-[#262320] dark:text-stone-50'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            <Sun className="h-4 w-4 text-amber-500" />
            <span>Pranzo</span>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              {mealCounts.pranzo}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMeal('cena')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-bold transition ${
              selectedMeal === 'cena'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-[#262320] dark:text-stone-50'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            <Moon className="h-4 w-4 text-indigo-500" />
            <span>Cena</span>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              {mealCounts.cena}
            </span>
          </button>
        </div>

        {/* Filter chips */}
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-stone-400 dark:text-stone-500">
            <Filter className="h-3.5 w-3.5" />
          </span>

          <button
            type="button"
            onClick={() => setOnlyFavorites((p) => !p)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              onlyFavorites
                ? 'border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                : 'border-stone-200 bg-white text-stone-600 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            Preferite{favorites.length > 0 ? ` (${favorites.length})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setOnlyOpenNow((p) => !p)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              onlyOpenNow
                ? 'border-emerald-500 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-stone-200 bg-white text-stone-600 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Aperte ora
          </button>

          <button
            type="button"
            onClick={() => toggleDiet('vegetariano')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              dietFilter === 'vegetariano'
                ? 'border-green-500 bg-green-100 text-green-900 dark:border-green-700 dark:bg-green-950/60 dark:text-green-200'
                : 'border-stone-200 bg-white text-stone-600 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300'
            }`}
          >
            <Sprout className="h-3.5 w-3.5" />
            Vegetariano
          </button>

          <button
            type="button"
            onClick={() => toggleDiet('vegano')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              dietFilter === 'vegano'
                ? 'border-emerald-600 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-stone-200 bg-white text-stone-600 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300'
            }`}
          >
            <Sprout className="h-3.5 w-3.5" />
            Vegano
          </button>

          <button
            type="button"
            onClick={() => onOpenAllergenSheet()}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              excludedAllergens.length > 0
                ? 'border-rose-400 bg-rose-100 text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200'
                : 'border-stone-200 bg-white text-stone-600 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Allergeni{excludedAllergens.length > 0 ? ` (${excludedAllergens.length})` : ''}
          </button>
        </div>
      </div>

      {/* Active / Open Canteens */}
      {sortedOpenCards.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {sortedOpenCards.map(({ meta, weekMenu, day, liveStatus, isFavorite }) => (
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
            />
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center dark:border-stone-800 dark:bg-[#1C1A18]">
          <p className="text-sm font-bold text-stone-800 dark:text-stone-100">
            {onlyFavorites && favorites.length === 0
              ? 'Non hai ancora selezionato nessuna mensa preferita.'
              : onlyOpenNow
                ? 'Nessuna mensa risulta aperta in questo momento.'
                : `Nessuna mensa attiva per ${selectedMeal} in questo giorno.`}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {selectedMeal === 'cena' && selectedDayOfWeek === 6
              ? 'Il sabato le mense aperte (De Lollis e Casal Bertone) offrono solo il pranzo.'
              : 'Prova a cambiare turno o disattivare i filtri attivi.'}
          </p>
          {(onlyFavorites || onlyOpenNow) && (
            <button
              type="button"
              onClick={() => {
                setOnlyFavorites(false);
                setOnlyOpenNow(false);
              }}
              className="mt-3 rounded-xl bg-[#D94E28] px-4 py-2 text-xs font-bold text-white"
            >
              Mostra tutte le mense
            </button>
          )}
        </div>
      )}

      {/* Closed / Unavailable in this meal */}
      {closedCards.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowClosedSection((p) => !p)}
            className="flex w-full items-center justify-between rounded-2xl border border-stone-200/80 bg-white/70 px-4 py-3 text-left text-xs font-bold text-stone-600 transition hover:bg-white dark:border-stone-800 dark:bg-[#1A1816] dark:text-stone-300"
          >
            <span>
              Chiuse o non attive per {selectedMeal} ({closedCards.length}) ·{' '}
              <span className="font-normal text-stone-500 dark:text-stone-400">
                {closedCards.map((c) => c.meta.shortName).join(', ')}
              </span>
            </span>
            {showClosedSection ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>

          {showClosedSection && (
            <div className="mt-3 grid gap-4 lg:grid-cols-2">
              {closedCards.map(({ meta, weekMenu, day, liveStatus, isFavorite }) => (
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
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
