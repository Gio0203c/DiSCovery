/**
 * Card di una singola mensa calibrata per lettura comoda su smartphone:
 * - Le portate sono raggruppate in "isole morbide" colorate (Blu Primi, Rosso Secondi,
 *   Verde Contorni, Giallo Pizza/Extra) con un pannello interno luminoso per i piatti,
 *   così categoria ed elenco risultano subito distinti senza linee dure.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  Apple,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Footprints,
  Heart,
  Info,
  Leaf,
  MapPin,
  Pizza,
  Salad,
  Soup,
  Sprout,
  Star,
  Sun,
  Utensils,
} from 'lucide-react';
import {
  formatDistance,
  formatWalkDuration,
  type CanteenDistanceInfo,
} from '../lib/geo';
import { isFavoriteDish, type FavoriteDishItem } from '../lib/favorites';
import {
  formatLongItalianDate,
  formatShortItalianDate,
  type CanteenLiveStatus,
} from '../lib/time';
import type {
  CanteenMetadata,
  CanteenWeekMenu,
  CourseCategory,
  DayMenu,
  Dish,
  DishRecord,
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

const COURSE_STYLES: Record<
  CourseCategory,
  {
    icon: typeof Soup;
    podClass: string;
    headerClass: string;
    countClass: string;
  }
> = {
  primi: {
    icon: Soup,
    podClass: 'course-pod-blue bg-blue-50/85 dark:bg-blue-950/35',
    headerClass: 'text-blue-800 dark:text-blue-300',
    countClass: 'bg-blue-600/20 text-blue-800 dark:bg-blue-400/20 dark:text-blue-200',
  },
  secondi: {
    icon: Utensils,
    podClass: 'course-pod-red bg-rose-50/85 dark:bg-rose-950/30',
    headerClass: 'text-rose-800 dark:text-red-300',
    countClass: 'bg-rose-600/20 text-rose-800 dark:bg-red-400/20 dark:text-red-200',
  },
  contorni: {
    icon: Salad,
    podClass: 'course-pod-green bg-emerald-50/85 dark:bg-emerald-950/30',
    headerClass: 'text-emerald-800 dark:text-emerald-300',
    countClass:
      'bg-emerald-600/20 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200',
  },
  pizza: {
    icon: Pizza,
    podClass: 'course-pod-amber bg-amber-50/90 dark:bg-amber-950/30',
    headerClass: 'text-amber-900 dark:text-amber-300',
    countClass: 'bg-amber-600/22 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200',
  },
  extra: {
    icon: Coffee,
    podClass: 'course-pod-amber bg-amber-50/90 dark:bg-amber-950/30',
    headerClass: 'text-amber-900 dark:text-amber-300',
    countClass: 'bg-amber-600/22 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200',
  },
  a_scelta: {
    icon: Apple,
    podClass: 'course-pod-blue bg-blue-50/85 dark:bg-blue-950/35',
    headerClass: 'text-blue-800 dark:text-blue-300',
    countClass: 'bg-blue-600/20 text-blue-800 dark:bg-blue-400/20 dark:text-blue-200',
  },
};

interface CanteenCardProps {
  meta: CanteenMetadata;
  weekMenu: CanteenWeekMenu;
  day?: DayMenu;
  dishesById?: Map<string, DishRecord>;
  selectedDayOfWeek: number;
  selectedMeal: MealType;
  isSelectedDayToday?: boolean;
  liveStatus: CanteenLiveStatus;
  isFavorite: boolean;
  menuNotPublished?: boolean;
  dietFilter: DietFilter;
  excludedAllergens: number[];
  hideIncompatible: boolean;
  distanceInfo?: CanteenDistanceInfo | null;
  favoriteDishes?: FavoriteDishItem[];
  onToggleFavorite: (id: CanteenMetadata['id']) => void;
  onOpenDish: (dish: Dish) => void;
  onOpenCanteenInfo: (
    meta: CanteenMetadata,
    weekMenu: CanteenWeekMenu,
    liveStatus: CanteenLiveStatus,
  ) => void;
  onSwitchMeal?: (meal: MealType) => void;
}

function matchesDietFilter(
  dish: Dish,
  filter: DietFilter,
  record?: DishRecord,
): boolean {
  if (filter === 'all') return true;
  const hasTag = (tag: 'vegano' | 'vegetariano') =>
    dish.tags.includes(tag) || Boolean(record?.tags.includes(tag));
  if (filter === 'vegano') return hasTag('vegano');
  return hasTag('vegetariano') || hasTag('vegano');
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
  dishesById,
  selectedDayOfWeek,
  selectedMeal,
  isSelectedDayToday = true,
  liveStatus,
  isFavorite,
  menuNotPublished = false,
  dietFilter,
  excludedAllergens,
  hideIncompatible,
  distanceInfo,
  favoriteDishes,
  onToggleFavorite,
  onOpenDish,
  onOpenCanteenInfo,
  onSwitchMeal,
}: CanteenCardProps) {
  const [showSecondary, setShowSecondary] = useState(false);

  const mealMenu = day?.meals[selectedMeal];
  const scheduleForDay = weekMenu.schedule[day?.dayOfWeek ?? selectedDayOfWeek];
  const mealWindow = scheduleForDay?.[selectedMeal];
  const canSwitchToLunch =
    selectedMeal === 'cena' &&
    Boolean(day ? day.meals.pranzo?.available : scheduleForDay?.pranzo) &&
    Boolean(onSwitchMeal);

  const primaryCourses =
    mealMenu?.courses.filter((c) => PRIMARY_CATEGORIES.includes(c.category)) ?? [];
  const secondaryCourses =
    mealMenu?.courses.filter((c) => !PRIMARY_CATEGORIES.includes(c.category)) ?? [];

  const filterDishes = (dishes: Dish[]) =>
    dishes.filter((dish) => {
      const record = dishesById?.get(dish.normalizedKey);
      if (!matchesDietFilter(dish, dietFilter, record)) return false;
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

  // Mostra il badge live ("Aperta ora", "Apre tra X min") solo quando si consulta la giornata di oggi;
  // per gli altri giorni o settimane mostra lo stato reale del turno selezionato.
  const badgeStatus: {
    kind: CanteenLiveStatus['kind'];
    label: string;
    showWindow: boolean;
  } = (() => {
    if (weekMenu.closure) {
      return {
        kind: 'closed_holiday',
        label: 'Chiusa · Festività',
        showWindow: false,
      };
    }
    if (isSelectedDayToday) {
      return {
        kind: liveStatus.kind,
        label: liveStatus.label,
        showWindow: Boolean(mealWindow),
      };
    }
    if (menuNotPublished && mealWindow) {
      return {
        kind: 'closed_now',
        label: 'In attesa',
        showWindow: true,
      };
    }
    if (!day || !mealMenu || !mealMenu.available) {
      return {
        kind: 'closed_today',
        label: mealMenu?.closedReason
          ? 'Chiusa · Festività'
          : selectedMeal === 'pranzo'
            ? 'Chiusa a pranzo'
            : 'Chiusa a cena',
        showWindow: false,
      };
    }
    return {
      kind: 'closed_now',
      label: selectedMeal === 'pranzo' ? 'Pranzo' : 'Cena',
      showWindow: Boolean(mealWindow),
    };
  })();

  return (
    <article className="glass-card overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#111827]">
      {/* Intestazione della mensa */}
      <div className="flex items-center justify-between gap-3 px-4 pb-2.5 pt-3.5">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-extrabold leading-tight tracking-tight text-slate-900 dark:text-slate-50">
            {meta.name}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${statusPillClasses(badgeStatus.kind)}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  badgeStatus.kind === 'open'
                    ? 'animate-pulse bg-emerald-600 dark:bg-emerald-400'
                    : badgeStatus.kind === 'opening_soon'
                      ? 'bg-amber-500'
                      : badgeStatus.kind === 'closed_holiday' ||
                          badgeStatus.kind === 'closed_today'
                        ? 'bg-red-600'
                        : 'bg-slate-400'
                }`}
              />
              {badgeStatus.label}
              {badgeStatus.showWindow && mealWindow
                ? ` · ${mealWindow.open}–${mealWindow.close}`
                : ''}
            </span>
            {day?.vegetarianDay && (
              <span
                title="Giornata Vegetariana"
                className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <Sprout className="h-3 w-3" /> Veg Day
              </span>
            )}
            {distanceInfo && (
              <span
                title={
                  distanceInfo.source === 'route'
                    ? 'Distanza reale a piedi'
                    : 'Stima in linea d’aria'
                }
                className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
              >
                <Footprints className="h-3 w-3" />
                {formatDistance(distanceInfo.meters)} ·{' '}
                {formatWalkDuration(distanceInfo.walkMinutes)}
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

      {/* Corpo portate: isole morbide colorate con pannello interno pulito per i piatti */}
      <div className="px-3.5 pb-3.5 pt-1">
        {weekMenu.warning && !menuNotPublished && (
          <p className="mb-3 flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {weekMenu.sourceStatus === 'cached_fallback' ? 'Cache: ' : ''}
              {weekMenu.warning}
            </span>
          </p>
        )}

        {weekMenu.closure ? (
          <div className="rounded-2xl border border-red-200/80 bg-red-50/80 px-4 py-3.5 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/35 dark:text-red-200">
            <p className="font-extrabold">
              Chiusa dal {formatShortItalianDate(weekMenu.closure.startDate)} al{' '}
              {formatShortItalianDate(weekMenu.closure.endDate)}
            </p>
            <p className="mt-1 text-xs leading-relaxed opacity-90">
              {weekMenu.closure.message}
            </p>
            <p className="mt-2 inline-flex items-center rounded-lg bg-white/80 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-slate-900/70 dark:text-emerald-300">
              Riapre {formatLongItalianDate(weekMenu.closure.reopenDate)}
            </p>
          </div>
        ) : menuNotPublished && mealWindow ? (
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="flex items-center gap-2 font-bold">
              <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Menù non ancora pubblicato</span>
            </p>
            <p className="mt-1 text-xs opacity-85">
              {weekMenu.warning ||
                'Il gestore non ha ancora pubblicato il menù per questa settimana.'}
            </p>
          </div>
        ) : !day || !mealMenu ? (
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
          <p className="py-3 text-center text-sm text-slate-500 dark:text-slate-400">
            Nessun piatto corrisponde ai filtri attivi.
          </p>
        ) : (
          <div className="space-y-2.5">
            {visibleCourses.map((group) => {
              const filtered = filterDishes(group.dishes);
              if (filtered.length === 0) return null;

              const style = COURSE_STYLES[group.category];
              const CourseIcon = style.icon;

              return (
                <section
                  key={group.category}
                  className={`course-pod rounded-2xl p-2 ${style.podClass}`}
                >
                  <div className="mb-1.5 flex items-center justify-between px-1.5">
                    <h4
                      className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${style.headerClass}`}
                    >
                      <CourseIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      {group.label}
                    </h4>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${style.countClass}`}
                    >
                      {filtered.length}
                    </span>
                  </div>

                  <ul className="course-inner-plate space-y-0.5 rounded-xl px-1.5 py-1">
                    {filtered.map((dish, idx) => {
                      const hasExcluded = dish.allergens.some((code) =>
                        excludedAllergens.includes(code),
                      );
                      const record = dishesById?.get(dish.normalizedKey);
                      const isVegan =
                        dish.tags.includes('vegano') ||
                        Boolean(record?.tags.includes('vegano'));
                      const isVegetarianOnly =
                        !isVegan &&
                        (dish.tags.includes('vegetariano') ||
                          Boolean(record?.tags.includes('vegetariano')));
                      const isFavDish = favoriteDishes
                        ? isFavoriteDish(dish.name, favoriteDishes)
                        : false;

                      return (
                        <li key={`${group.category}-${dish.normalizedKey}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => onOpenDish(dish)}
                            className={`flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition active:bg-slate-200/70 ${
                              isFavDish
                                ? 'bg-rose-50/85 hover:bg-rose-100/70 dark:bg-rose-950/35 dark:hover:bg-rose-950/55'
                                : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                            } ${hasExcluded ? 'opacity-65' : ''}`}
                          >
                            <span className="flex min-w-0 flex-1 items-center gap-2">
                              {dish.vivendaCode && (
                                <span
                                  title={
                                    VIVENDA_CODE_LABELS[dish.vivendaCode] ?? dish.vivendaCode
                                  }
                                  className="inline-flex shrink-0 items-center justify-center rounded-md bg-blue-100/80 px-1.5 py-0.5 text-[11px] font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
                                >
                                  {dish.vivendaCode}
                                </span>
                              )}
                              {isFavDish && (
                                <Heart
                                  aria-label="Piatto del cuore"
                                  className="h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500"
                                />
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
                              {isVegan && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-teal-500 dark:text-slate-950">
                                  <Sprout className="h-3 w-3" aria-hidden="true" />
                                  Vegano
                                </span>
                              )}
                              {isVegetarianOnly && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-lime-400/90 bg-lime-100/90 px-2 py-0.5 text-[10px] font-extrabold text-lime-900 dark:border-lime-700 dark:bg-lime-950/60 dark:text-lime-200">
                                  <Leaf className="h-3 w-3" aria-hidden="true" />
                                  Veg
                                </span>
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
                </section>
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
