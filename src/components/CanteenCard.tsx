/**
 * Card ultra-compatta di una singola mensa per entrare in una schermata su smartphone:
 * - Intestazione in 1 riga compatta con stato live e bottoni Stella / Maps / Info `(i)`.
 * - Righe dei piatti pulite su 1 riga senza numeretti allergeni o calorie invadenti:
 *   toccando un piatto o la sua icona `(i)` si apre il dettaglio completo con allergeni, kcal e storico.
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
    <article className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#111827]">
      {/* Intestazione compatta in un unico blocco snello */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-800/80">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
              {meta.name}
            </h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${statusPillClasses(liveStatus.kind)}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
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
                className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <Sprout className="h-2.5 w-2.5" /> Veg
              </span>
            )}
          </div>
        </div>

        {/* 3 azioni compatte: Stella preferita, Maps, Info mensa */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleFavorite(meta.id)}
            aria-label={
              isFavorite
                ? `Rimuovi ${meta.name} dai preferiti`
                : `Aggiungi ${meta.name} ai preferiti`
            }
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition active:scale-95 ${
              isFavorite
                ? 'border-amber-300 bg-amber-50 text-amber-500 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-400'
                : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>

          <a
            href={meta.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Apri ${meta.name} su Google Maps`}
            title="Apri su Google Maps"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-blue-600 transition hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400"
          >
            <MapPin className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={() => onOpenCanteenInfo(meta, weekMenu, liveStatus)}
            aria-label={`Informazioni su ${meta.name}`}
            title="Orari completi, indirizzo, note e sito"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Corpo portate pulito e compatto (zero numeretti invadenti) */}
      <div className="px-3 py-2">
        {weekMenu.warning && (
          <p className="mb-1.5 flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span className="truncate">Cache: {weekMenu.warning}</span>
          </p>
        )}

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
            Nessun piatto corrisponde ai filtri attivi.
          </p>
        ) : (
          <div className="space-y-1.5">
            {visibleCourses.map((group) => {
              const filtered = filterDishes(group.dishes);
              if (filtered.length === 0) return null;

              return (
                <div key={group.category}>
                  <h4 className="mb-0.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${COURSE_DOT_COLORS[group.category]}`}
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
                            className={`-mx-1.5 flex w-[calc(100%+0.75rem)] items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/50 ${
                              hasExcluded ? 'opacity-65' : ''
                            }`}
                          >
                            <span className="flex min-w-0 flex-1 items-center gap-1.5">
                              {dish.vivendaCode && (
                                <span
                                  title={
                                    VIVENDA_CODE_LABELS[dish.vivendaCode] ?? dish.vivendaCode
                                  }
                                  className="inline-flex h-4 min-w-5 shrink-0 items-center justify-center rounded bg-blue-50 px-1 text-[9px] font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
                                >
                                  {dish.vivendaCode}
                                </span>
                              )}
                              <span
                                className={`truncate text-[13px] font-medium leading-tight ${
                                  hasExcluded
                                    ? 'text-slate-400 line-through decoration-red-500'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {dish.name}
                              </span>
                            </span>

                            <span className="flex shrink-0 items-center gap-1.5">
                              {hasExcluded && (
                                <AlertTriangle
                                  aria-label="Contiene allergene escluso"
                                  className="h-3.5 w-3.5 text-red-600 dark:text-red-400"
                                />
                              )}
                              {isVeg && (
                                <Sprout
                                  aria-label={
                                    dish.tags.includes('vegano') ? 'Vegano' : 'Vegetariano'
                                  }
                                  className={`h-3.5 w-3.5 ${
                                    dish.tags.includes('vegano')
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-green-600 dark:text-green-400'
                                  }`}
                                />
                              )}
                              <Info
                                aria-hidden="true"
                                className="h-3.5 w-3.5 text-slate-400 hover:text-blue-600 dark:text-slate-500"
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
                className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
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
