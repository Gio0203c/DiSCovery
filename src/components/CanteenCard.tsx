/**
 * Card di una singola mensa per il giorno e il turno selezionati:
 * visualizza stato di apertura live, portate, badge dietetici, codici Vivenda/allergeni,
 * avvisi per allergeni esclusi dall'utente, link a Google Maps e note di servizio.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Info,
  MapPin,
  Snowflake,
  Sprout,
  Star,
} from 'lucide-react';
import { ALLERGENS } from '../lib/canteens';
import type { CanteenLiveStatus } from '../lib/time';
import type {
  CanteenMetadata,
  CanteenWeekMenu,
  CourseCategory,
  DayMenu,
  Dish,
  MealType,
} from '../lib/types';

export type DietFilter = 'all' | 'vegetariano' | 'vegano';

const PRIMARY_CATEGORIES: CourseCategory[] = ['primi', 'secondi', 'contorni', 'pizza'];

const VIVENDA_CODE_LABELS: Record<string, string> = {
  C: 'Condito',
  V: 'Vegetariano',
  M: 'Minestra / Legumi',
  NML: 'Normale (bianco o pomodoro)',
};

interface CanteenCardProps {
  meta: CanteenMetadata;
  weekMenu: CanteenWeekMenu;
  day?: DayMenu;
  selectedMeal: MealType;
  liveStatus: CanteenLiveStatus;
  isFavorite: boolean;
  dietFilter: DietFilter;
  excludedAllergens: number[];
  hideIncompatible: boolean;
  onToggleFavorite: (id: CanteenMetadata['id']) => void;
  onOpenDish: (dish: Dish) => void;
  onOpenAllergen: (code: number) => void;
  onOpenVivendaCycle: () => void;
}

function matchesDietFilter(dish: Dish, filter: DietFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'vegano') return dish.tags.includes('vegano');
  return dish.tags.includes('vegetariano') || dish.tags.includes('vegano');
}

/** Restituisce le classi colore del badge di stato live (`Aperta ora`, `Apre tra...`, `Chiusa`). */
function statusPillClasses(kind: CanteenLiveStatus['kind']): string {
  switch (kind) {
    case 'open':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
    case 'opening_soon':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    case 'closed_holiday':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
    case 'closed_now':
    case 'closed_today':
    default:
      return 'bg-stone-200/80 text-stone-700 dark:bg-stone-800 dark:text-stone-300';
  }
}

export function CanteenCard({
  meta,
  weekMenu,
  day,
  selectedMeal,
  liveStatus,
  isFavorite,
  dietFilter,
  excludedAllergens,
  hideIncompatible,
  onToggleFavorite,
  onOpenDish,
  onOpenAllergen,
  onOpenVivendaCycle,
}: CanteenCardProps) {
  const [showSecondary, setShowSecondary] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const mealMenu = day?.meals[selectedMeal];
  const scheduleForDay = day ? weekMenu.schedule[day.dayOfWeek] : undefined;
  const mealWindow = scheduleForDay?.[selectedMeal];

  const primaryCourses =
    mealMenu?.courses.filter((c) => PRIMARY_CATEGORIES.includes(c.category)) ?? [];
  const secondaryCourses =
    mealMenu?.courses.filter((c) => !PRIMARY_CATEGORIES.includes(c.category)) ?? [];

  const filterDishes = (dishes: Dish[]) =>
    dishes.filter((dish) => {
      if (!matchesDietFilter(dish, dietFilter)) return false;
      if (hideIncompatible && excludedAllergens.length > 0) {
        const hit = dish.allergens.some((code) => excludedAllergens.includes(code));
        if (hit) return false;
      }
      return true;
    });

  const secondaryCount = secondaryCourses.reduce(
    (sum, group) => sum + filterDishes(group.dishes).length,
    0,
  );
  const hasSecondaryMatchUnderDiet = dietFilter !== 'all' && secondaryCount > 0;
  const visibleSecondary = showSecondary || hasSecondaryMatchUnderDiet;

  const visibleCourses = visibleSecondary
    ? [...primaryCourses, ...secondaryCourses]
    : primaryCourses;

  const totalVisibleDishes = visibleCourses.reduce(
    (sum, g) => sum + filterDishes(g.dishes).length,
    0,
  );

  return (
    <article className="overflow-hidden rounded-3xl border border-stone-200/90 bg-white shadow-[0_2px_12px_-4px_rgba(28,25,23,0.06)] transition dark:border-stone-800/90 dark:bg-[#1C1A18]">
      {/* Header */}
      <div className="border-b border-stone-100 px-4 py-3.5 dark:border-stone-800/80 sm:px-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
                {meta.name}
              </h3>
              {meta.provider === 'vivenda' ? (
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                  Vivenda · Sett. {weekMenu.vivendaWeekNumber ?? '?'}
                </span>
              ) : (
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                  CIMAS
                </span>
              )}
              {day?.vegetarianDay && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Sprout className="h-3 w-3" /> Giornata Vegetariana
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400">
              {meta.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite(meta.id)}
            aria-label={isFavorite ? `Rimuovi ${meta.name} dai preferiti` : `Aggiungi ${meta.name} ai preferiti`}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition active:scale-95 ${
              isFavorite
                ? 'border-amber-300 bg-amber-50 text-amber-500 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-400'
                : 'border-stone-200 bg-stone-50 text-stone-400 hover:text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-500'
            }`}
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Status & meal window */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${statusPillClasses(liveStatus.kind)}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                liveStatus.kind === 'open'
                  ? 'animate-pulse bg-emerald-600 dark:bg-emerald-400'
                  : liveStatus.kind === 'opening_soon'
                    ? 'bg-amber-600 dark:bg-amber-400'
                    : liveStatus.kind === 'closed_holiday'
                      ? 'bg-rose-600 dark:bg-rose-400'
                      : 'bg-stone-500 dark:bg-stone-400'
              }`}
            />
            {liveStatus.label}
            {liveStatus.detail ? ` · ${liveStatus.detail}` : ''}
          </span>

          {mealWindow && (
            <span className="inline-flex items-center gap-1 text-stone-500 dark:text-stone-400">
              <Clock className="h-3.5 w-3.5" />
              {selectedMeal === 'pranzo' ? 'Pranzo' : 'Cena'} {mealWindow.open}–{mealWindow.close}
            </span>
          )}
        </div>

        {weekMenu.warning && (
          <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Dati in cache: {weekMenu.warning}</span>
          </p>
        )}
      </div>

      {/* Menu Body */}
      <div className="px-4 py-3.5 sm:px-5">
        {!day || !mealMenu ? (
          <p className="py-2 text-sm text-stone-500 dark:text-stone-400">
            Mensa chiusa per {selectedMeal} in questo giorno.
          </p>
        ) : !mealMenu.available ? (
          <div className="rounded-2xl bg-rose-50/70 px-3.5 py-3 text-sm font-medium text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
            {mealMenu.closedReason || 'Mensa chiusa'}
          </div>
        ) : totalVisibleDishes === 0 ? (
          <p className="py-2 text-sm text-stone-500 dark:text-stone-400">
            Nessun piatto corrisponde ai filtri attivi in questo turno.
          </p>
        ) : (
          <div className="space-y-4">
            {visibleCourses.map((group) => {
              const filtered = filterDishes(group.dishes);
              if (filtered.length === 0) return null;

              return (
                <div key={group.category}>
                  <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">
                    {group.label}
                  </h4>
                  <ul className="divide-y divide-stone-100 dark:divide-stone-800/70">
                    {filtered.map((dish, idx) => {
                      const matchedAllergens = dish.allergens.filter((code) =>
                        excludedAllergens.includes(code),
                      );
                      const hasExcluded = matchedAllergens.length > 0;

                      return (
                        <li key={`${group.category}-${dish.normalizedKey}-${idx}`}>
                          <div
                            onClick={() => onOpenDish(dish)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onOpenDish(dish);
                              }
                            }}
                            className={`-mx-2 flex cursor-pointer flex-col gap-1.5 rounded-xl px-2 py-2 transition hover:bg-stone-50 active:bg-stone-100 dark:hover:bg-stone-800/50 ${
                              hasExcluded ? 'opacity-70' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {dish.vivendaCode && (
                                    <span
                                      title={VIVENDA_CODE_LABELS[dish.vivendaCode] ?? dish.vivendaCode}
                                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-stone-100 px-1.5 text-[10px] font-extrabold text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                                    >
                                      {dish.vivendaCode}
                                    </span>
                                  )}
                                  <span
                                    className={`text-[14px] font-semibold leading-snug ${
                                      hasExcluded
                                        ? 'text-stone-500 line-through decoration-rose-400/70 dark:text-stone-400'
                                        : 'text-stone-800 dark:text-stone-100'
                                    }`}
                                  >
                                    {dish.name}
                                  </span>
                                </div>
                              </div>

                              {dish.kcal && (
                                <span className="shrink-0 rounded-lg bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                                  {dish.kcal} kcal
                                </span>
                              )}
                            </div>

                            {(dish.tags.length > 0 || dish.allergens.length > 0 || hasExcluded) && (
                              <div className="flex flex-wrap items-center gap-1">
                                {hasExcluded && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                                    <AlertTriangle className="h-3 w-3" />
                                    {matchedAllergens
                                      .map((c) => ALLERGENS[c]?.short ?? c)
                                      .join(', ')}
                                  </span>
                                )}
                                {dish.tags.includes('vegano') && (
                                  <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    Vegano
                                  </span>
                                )}
                                {dish.tags.includes('vegetariano') &&
                                  !dish.tags.includes('vegano') && (
                                    <span className="rounded-md bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-800 dark:bg-green-950/60 dark:text-green-300">
                                      Veg
                                    </span>
                                  )}
                                {dish.tags.includes('regionale') && (
                                  <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                    Regionale
                                  </span>
                                )}
                                {dish.tags.includes('bio') && (
                                  <span className="rounded-md bg-lime-100 px-1.5 py-0.5 text-[10px] font-bold text-lime-800 dark:bg-lime-950/60 dark:text-lime-300">
                                    BIO
                                  </span>
                                )}
                                {dish.tags.includes('surgelato') && (
                                  <span
                                    title="Può contenere prodotti surgelati"
                                    className="inline-flex items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                                  >
                                    <Snowflake className="h-2.5 w-2.5" />*
                                  </span>
                                )}
                                {dish.allergens.length > 0 && (
                                  <div className="ml-auto flex flex-wrap gap-1">
                                    {dish.allergens.map((code) => (
                                      <button
                                        key={code}
                                        type="button"
                                        title={ALLERGENS[code]?.name ?? `Allergene ${code}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onOpenAllergen(code);
                                        }}
                                        className={`h-5 min-w-5 rounded-md px-1 text-[10px] font-bold transition ${
                                          excludedAllergens.includes(code)
                                            ? 'bg-rose-600 text-white'
                                            : 'bg-stone-100 text-stone-500 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-400 dark:hover:bg-stone-700'
                                        }`}
                                      >
                                        {code}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}

            {secondaryCourses.length > 0 && !hasSecondaryMatchUnderDiet && secondaryCount > 0 && (
              <button
                type="button"
                onClick={() => setShowSecondary((prev) => !prev)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50/80 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900/60 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                {showSecondary ? (
                  <>
                    Nascondi Extra e A scelta <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Mostra Extra e A scelta ({secondaryCount}) <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-stone-100 bg-stone-50/60 px-4 py-2.5 dark:border-stone-800/80 dark:bg-[#171513] sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <a
              href={meta.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-stone-600 hover:text-[#D94E28] dark:text-stone-300 dark:hover:text-[#FF8A65]"
            >
              <MapPin className="h-3.5 w-3.5" /> Maps
            </a>
            {meta.sourceUrl ? (
              <a
                href={meta.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-stone-600 hover:text-[#D94E28] dark:text-stone-300 dark:hover:text-[#FF8A65]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Sito CIMAS
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenVivendaCycle}
                className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
              >
                <CalendarRange className="h-3.5 w-3.5" /> Ciclo 4 sett.
              </button>
            )}
          </div>

          {weekMenu.notes && (
            <button
              type="button"
              onClick={() => setShowNotes((prev) => !prev)}
              className="inline-flex items-center gap-1 font-medium text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
            >
              <Info className="h-3.5 w-3.5" />
              Note
            </button>
          )}
        </div>

        {showNotes && weekMenu.notes && (
          <p className="mt-2 border-t border-stone-200/70 pt-2 text-[11px] leading-relaxed text-stone-600 dark:border-stone-800 dark:text-stone-400">
            {weekMenu.notes}
          </p>
        )}
      </div>
    </article>
  );
}
