/**
 * Card di una singola mensa calibrata per lettura comoda su iPhone 14 Pro Max (`430×932`):
 * - Tipografia leggibile (`15px` sui piatti, `18px` sul nome mensa, `12px` sulle portate)
 * - Niente troncamenti (`truncate`) sui nomi dei piatti né numeretti allergeni invadenti
 * - Pulsanti touch comodi (`h-9 w-9` per Stella / Maps / Info mensa) e `(i)` su ogni piatto.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  MapPin,
  Sprout,
  Star,
  Sun,
} from 'lucide-react';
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
  onOpenCanteenInfo: (
    meta: CanteenMetadata,
    weekMenu: CanteenWeekMenu,
    liveStatus: CanteenLiveStatus,
  ) => void;
  onSwitchMeal?: (meal: MealType) => void;
}

function matchesDietFilter(dish: Dish, filter: DietFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'vegano') return dish.tags.includes('vegano');
  return dish.tags.includes('vegetariano') || dish.tags.includes('vegano');
}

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
      return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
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
  onOpenCanteenInfo,
  onSwitchMeal,
}: CanteenCardProps) {
  const [showSecondary, setShowSecondary] = useState(false);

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
    <article className="glass-card overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#111827]">
      {/* Intestazione con titolo leggibile, stato live e bottoni comodi */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/50 px-4 py-3 dark:border-slate-700/40">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-extrabold leading-tight tracking-tight text-slate-900 dark:text-slate-50">
            {meta.name}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${statusPillClasses(liveStatus.kind)}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  liveStatus.kind === 'open'
                    ? 'animate-pulse bg-emerald-600 dark:bg-emerald-400'
                    : liveStatus.kind === 'opening_soon'
                      ? 'bg-amber-500'
                      : liveStatus.kind === 'closed_holiday' ||
                          liveStatus.kind === 'closed_today'
                        ? 'bg-red-600'
                        : 'bg-slate-400'
                }`}
              />
              {liveStatus.label}
              {mealWindow ? ` · ${mealWindow.open}–${mealWindow.close}` : ''}
            </span>
            {day?.vegetarianDay && (
              <span
                title="Giornata Vegetariana"
                className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <Sprout className="h-3 w-3" /> Veg Day
              </span>
            )}
          </div>
        </div>

        {/* 3 azioni touch comode: Stella preferita, Maps, Info mensa */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleFavorite(meta.id)}
            aria-label={
              isFavorite
                ? `Rimuovi ${meta.name} dai preferiti`
                : `Aggiungi ${meta.name} ai preferiti`
            }
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition active:scale-95 ${
              isFavorite
                ? 'border-amber-300 bg-amber-50/90 text-amber-500 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-400'
                : 'glass-control border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>

          <a
            href={meta.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Apri ${meta.name} su Google Maps`}
            title="Apri su Google Maps"
            className="glass-control flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-blue-600 transition hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400"
          >
            <MapPin className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => onOpenCanteenInfo(meta, weekMenu, liveStatus)}
            aria-label={`Informazioni su ${meta.name}`}
            title="Orari completi, indirizzo, note e sito"
            className="glass-control flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Corpo portate arioso e leggibile (senza troncamenti o numeretti) */}
      <div className="px-4 py-3.5">
        {weekMenu.warning && (
          <p className="mb-3 flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Cache: {weekMenu.warning}</span>
          </p>
        )}

        {!day || !mealMenu ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-red-50/80 px-3.5 py-3 text-sm font-semibold text-red-800 dark:bg-red-950/35 dark:text-red-200">
            <span>Mensa chiusa per {selectedMeal} in questo giorno.</span>
            {canSwitchToLunch && (
              <button
                type="button"
                onClick={() => onSwitchMeal?.('pranzo')}
                className="glass-active-blue inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs"
              >
                <Sun className="h-3.5 w-3.5 text-amber-300" /> Vai a Pranzo
              </button>
            )}
          </div>
        ) : !mealMenu.available ? (
          <div className="rounded-2xl bg-red-50/80 px-3.5 py-3 text-sm font-semibold text-red-800 dark:bg-red-950/35 dark:text-red-200">
            {mealMenu.closedReason || 'Mensa chiusa'}
          </div>
        ) : totalVisibleDishes === 0 ? (
          <p className="py-3 text-sm text-slate-500 dark:text-slate-400">
            Nessun piatto corrisponde ai filtri attivi.
          </p>
        ) : (
          <div className="space-y-3.5">
            {visibleCourses.map((group) => {
              const filtered = filterDishes(group.dishes);
              if (filtered.length === 0) return null;

              return (
                <div key={group.category}>
                  <h4 className="mb-1.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <span
                      className={`h-2 w-2 rounded-full ${COURSE_DOT_COLORS[group.category]}`}
                    />
                    {group.label}
                  </h4>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {filtered.map((dish, idx) => {
                      const hasExcluded = dish.allergens.some((code) =>
                        excludedAllergens.includes(code),
                      );
                      const isVeg =
                        dish.tags.includes('vegano') || dish.tags.includes('vegetariano');

                      return (
                        <li key={`${group.category}-${dish.normalizedKey}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => onOpenDish(dish)}
                            className={`-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/50 ${
                              hasExcluded ? 'opacity-65' : ''
                            }`}
                          >
                            <span className="flex min-w-0 flex-1 items-center gap-2">
                              {dish.vivendaCode && (
                                <span
                                  title={
                                    VIVENDA_CODE_LABELS[dish.vivendaCode] ?? dish.vivendaCode
                                  }
                                  className="inline-flex shrink-0 items-center justify-center rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
                                >
                                  {dish.vivendaCode}
                                </span>
                              )}
                              <span
                                className={`text-[15px] font-medium leading-snug ${
                                  hasExcluded
                                    ? 'text-slate-400 line-through decoration-red-500'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {dish.name}
                              </span>
                            </span>

                            <span className="flex shrink-0 items-center gap-2">
                              {hasExcluded && (
                                <AlertTriangle
                                  aria-label="Contiene allergene escluso"
                                  className="h-4 w-4 text-red-600 dark:text-red-400"
                                />
                              )}
                              {isVeg && (
                                <Sprout
                                  aria-label={
                                    dish.tags.includes('vegano') ? 'Vegano' : 'Vegetariano'
                                  }
                                  className={`h-4 w-4 ${
                                    dish.tags.includes('vegano')
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-green-600 dark:text-green-400'
                                  }`}
                                />
                              )}
                              <Info
                                aria-hidden="true"
                                className="h-4 w-4 text-slate-400 hover:text-blue-600 dark:text-slate-500"
                              />
                            </span>
                          </button>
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
                className="glass-control inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
              >
                {showSecondary ? (
                  <>
                    Nascondi Extra e A scelta <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Mostra Extra e A scelta ({secondaryCount}) <ChevronDown className="h-4 w-4" />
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
