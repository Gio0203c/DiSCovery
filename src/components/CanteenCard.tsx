/**
 * Card compatta di una singola mensa per il giorno e il turno selezionati:
 * progettata per entrare comodamente nello schermo di uno smartphone usando la palette
 * Blu (principale), Verde (aperta / vegetariano-vegano / bio), Giallo (preferiti / Vivenda /
 * apre a breve / regionale) e Rosso (chiusa / allergeni / secondi).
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
  Sun,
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

const COURSE_DOT_COLORS: Record<CourseCategory, string> = {
  primi: 'bg-blue-500',
  secondi: 'bg-red-500',
  contorni: 'bg-emerald-500',
  pizza: 'bg-amber-500',
  extra: 'bg-amber-500',
  a_scelta: 'bg-blue-400',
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
  onSwitchMeal?: (meal: MealType) => void;
}

function matchesDietFilter(dish: Dish, filter: DietFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'vegano') return dish.tags.includes('vegano');
  return dish.tags.includes('vegetariano') || dish.tags.includes('vegano');
}

/** Restituisce le classi colore del badge di stato live (Verde=Aperta, Giallo=In apertura, Rosso=Chiusa). */
function statusPillClasses(kind: CanteenLiveStatus['kind']): string {
  switch (kind) {
    case 'open':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
    case 'opening_soon':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    case 'closed_holiday':
    case 'closed_today':
      return 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300';
    case 'closed_now':
    default:
      return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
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
  onSwitchMeal,
}: CanteenCardProps) {
  const [showSecondary, setShowSecondary] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const mealMenu = day?.meals[selectedMeal];
  const scheduleForDay = day ? weekMenu.schedule[day.dayOfWeek] : undefined;
  const mealWindow = scheduleForDay?.[selectedMeal];
  const canSwitchToLunch =
    selectedMeal === 'cena' && Boolean(day?.meals.pranzo?.available) && Boolean(onSwitchMeal);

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
    <article className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#111827]">
      {/* Intestazione compatta */}
      <div className="border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-800/80">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
                {meta.name}
              </h3>
              {meta.provider === 'vivenda' ? (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  Vivenda · Sett. {weekMenu.vivendaWeekNumber ?? '?'}
                </span>
              ) : (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  CIMAS
                </span>
              )}
              {day?.vegetarianDay && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Sprout className="h-3 w-3" /> Veg Day
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {meta.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite(meta.id)}
            aria-label={
              isFavorite
                ? `Rimuovi ${meta.name} dai preferiti`
                : `Aggiungi ${meta.name} ai preferiti`
            }
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition active:scale-95 ${
              isFavorite
                ? 'border-amber-300 bg-amber-50 text-amber-500 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-400'
                : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500'
            }`}
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Riga stato live + orari + link rapidi compatti */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${statusPillClasses(liveStatus.kind)}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  liveStatus.kind === 'open'
                    ? 'animate-pulse bg-emerald-600 dark:bg-emerald-400'
                    : liveStatus.kind === 'opening_soon'
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : liveStatus.kind === 'closed_holiday' ||
                          liveStatus.kind === 'closed_today'
                        ? 'bg-red-600 dark:bg-red-400'
                        : 'bg-slate-500 dark:bg-slate-400'
                }`}
              />
              {liveStatus.label}
              {liveStatus.detail ? ` · ${liveStatus.detail}` : ''}
            </span>

            {mealWindow && (
              <span className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400">
                <Clock className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                {mealWindow.open}–{mealWindow.close}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={meta.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              <MapPin className="h-3 w-3" /> Maps
            </a>
            {meta.sourceUrl ? (
              <a
                href={meta.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-semibold text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <ExternalLink className="h-3 w-3" /> Sito
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenVivendaCycle}
                className="inline-flex items-center gap-0.5 font-semibold text-amber-600 hover:underline dark:text-amber-400"
              >
                <CalendarRange className="h-3 w-3" /> Ciclo
              </button>
            )}
            {weekMenu.notes && (
              <button
                type="button"
                onClick={() => setShowNotes((prev) => !prev)}
                aria-label="Note mensa"
                className="inline-flex items-center gap-0.5 font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
              >
                <Info className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {showNotes && weekMenu.notes && (
          <p className="mt-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
            {weekMenu.notes}
          </p>
        )}

        {weekMenu.warning && (
          <p className="mt-1.5 flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span>Dati in cache: {weekMenu.warning}</span>
          </p>
        )}
      </div>

      {/* Corpo del menù compatto */}
      <div className="px-3.5 py-2.5">
        {!day || !mealMenu ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50/80 px-3 py-2.5 text-xs font-semibold text-red-800 dark:bg-red-950/35 dark:text-red-200">
            <span>Mensa chiusa per {selectedMeal} in questo giorno.</span>
            {canSwitchToLunch && (
              <button
                type="button"
                onClick={() => onSwitchMeal?.('pranzo')}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs"
              >
                <Sun className="h-3 w-3 text-amber-300" /> Vai a Pranzo
              </button>
            )}
          </div>
        ) : !mealMenu.available ? (
          <div className="rounded-xl bg-red-50/80 px-3 py-2.5 text-xs font-semibold text-red-800 dark:bg-red-950/35 dark:text-red-200">
            {mealMenu.closedReason || 'Mensa chiusa'}
          </div>
        ) : totalVisibleDishes === 0 ? (
          <p className="py-2 text-xs text-slate-500 dark:text-slate-400">
            Nessun piatto corrisponde ai filtri attivi in questo turno.
          </p>
        ) : (
          <div className="space-y-2.5">
            {visibleCourses.map((group) => {
              const filtered = filterDishes(group.dishes);
              if (filtered.length === 0) return null;

              return (
                <div key={group.category}>
                  <h4 className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${COURSE_DOT_COLORS[group.category]}`}
                    />
                    {group.label}
                  </h4>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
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
                            className={`-mx-1.5 flex cursor-pointer items-start justify-between gap-2 rounded-lg px-1.5 py-1.5 transition hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/50 ${
                              hasExcluded ? 'opacity-70' : ''
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1">
                                {dish.vivendaCode && (
                                  <span
                                    title={
                                      VIVENDA_CODE_LABELS[dish.vivendaCode] ?? dish.vivendaCode
                                    }
                                    className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-blue-50 px-1 text-[9px] font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
                                  >
                                    {dish.vivendaCode}
                                  </span>
                                )}
                                <span
                                  className={`text-[13px] font-semibold leading-snug ${
                                    hasExcluded
                                      ? 'text-slate-400 line-through decoration-red-500'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {dish.name}
                                </span>

                                {dish.tags.includes('vegano') && (
                                  <span className="rounded bg-emerald-100 px-1 py-0.2 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    Vegano
                                  </span>
                                )}
                                {dish.tags.includes('vegetariano') &&
                                  !dish.tags.includes('vegano') && (
                                    <span className="rounded bg-green-100 px-1 py-0.2 text-[9px] font-bold text-green-800 dark:bg-green-950/60 dark:text-green-300">
                                      Veg
                                    </span>
                                  )}
                                {dish.tags.includes('regionale') && (
                                  <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                    Reg
                                  </span>
                                )}
                                {dish.tags.includes('bio') && (
                                  <span className="rounded bg-emerald-50 px-1 py-0.2 text-[9px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                    BIO
                                  </span>
                                )}
                                {dish.tags.includes('surgelato') && (
                                  <span
                                    title="Può contenere prodotti surgelati"
                                    className="inline-flex items-center rounded bg-blue-50 px-1 py-0.2 text-[9px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                                  >
                                    <Snowflake className="h-2.5 w-2.5" />*
                                  </span>
                                )}
                                {hasExcluded && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-red-100 px-1 py-0.2 text-[9px] font-bold text-red-800 dark:bg-red-950/70 dark:text-red-300">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    {matchedAllergens
                                      .map((c) => ALLERGENS[c]?.short ?? c)
                                      .join(', ')}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-col items-end gap-1">
                              {dish.kcal && (
                                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                                  {dish.kcal} kcal
                                </span>
                              )}
                              {dish.allergens.length > 0 && (
                                <div className="flex max-w-[110px] flex-wrap justify-end gap-0.5">
                                  {dish.allergens.map((code) => (
                                    <button
                                      key={code}
                                      type="button"
                                      title={ALLERGENS[code]?.name ?? `Allergene ${code}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenAllergen(code);
                                      }}
                                      className={`h-4 min-w-4 rounded px-1 text-[9px] font-bold transition ${
                                        excludedAllergens.includes(code)
                                          ? 'bg-red-600 text-white'
                                          : 'bg-slate-100 text-slate-500 hover:bg-blue-100 hover:text-blue-700 dark:bg-slate-800 dark:text-slate-400'
                                      }`}
                                    >
                                      {code}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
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
                className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
              >
                {showSecondary ? (
                  <>
                    Nascondi Extra e A scelta <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Extra e A scelta ({secondaryCount}) <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
