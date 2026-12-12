/**
 * Vista unificata "Ricettario" & "Cerca": ricerca istantanea su tutti i menù
 * della settimana corrente e sull'intero archivio storico deduplicato (`dishes-db.json`),
 * con accesso diretto alle schede dietetiche, alle ricette online e alle settimane archiviate.
 */

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Flame,
  History,
  Leaf,
  MapPin,
  Search,
  Sprout,
  Utensils,
  X,
} from 'lucide-react';
import { CANTEENS, CANTEEN_BY_ID, COURSE_LABELS } from '../lib/canteens';
import { findDieteticSheet } from '../lib/dietetics';
import { buildGoogleRecipeUrl } from '../lib/recipes';
import {
  formatShortItalianDate,
  formatShortItalianDateWithYear,
} from '../lib/time';
import type {
  CanteenId,
  CourseCategory,
  CurrentMenusPayload,
  DieteticSheet,
  Dish,
  DishDatabase,
  DishRecord,
  MealType,
  WeeksIndex,
} from '../lib/types';
import type { DietFilter } from './CanteenCard';

const QUICK_SUGGESTIONS = [
  'Carbonara',
  'Pesto',
  'Merluzzo',
  'Ceci',
  'Frittata',
  'Tofu',
  'Pollo',
];

type SearchScope = 'week' | 'db';
type SortMode = 'frequency' | 'recent' | 'alpha' | 'kcal';

interface RecipesSearchViewProps {
  menuPayload: CurrentMenusPayload;
  dishesDb: DishDatabase | null;
  weeksIndex: WeeksIndex | null;
  dieteticsIndex: Map<string, DieteticSheet>;
  onJumpToMenu: (dayOfWeek: number, meal: MealType, canteenId?: CanteenId) => void;
  onOpenDish: (dish: Dish) => void;
  onOpenRecord: (record: DishRecord) => void;
  onOpenArchivedWeek: (weekId: string) => void;
}

interface WeeklyMatch {
  canteenId: CanteenId;
  dayOfWeek: number;
  dayName: string;
  date: string;
  meal: MealType;
  course: CourseCategory;
  dish: Dish;
}

const DB_PAGE_STEP = 60;

export function RecipesSearchView({
  menuPayload,
  dishesDb,
  weeksIndex,
  dieteticsIndex,
  onJumpToMenu,
  onOpenDish,
  onOpenRecord,
  onOpenArchivedWeek,
}: RecipesSearchViewProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('week');
  const [canteenFilter, setCanteenFilter] = useState<CanteenId | 'all'>('all');
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [courseFilter, setCourseFilter] = useState<CourseCategory | 'all'>('all');
  const [sortMode, setSortMode] = useState<SortMode>('frequency');
  const [dbLimit, setDbLimit] = useState(DB_PAGE_STEP);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const normalizedQuery = query.trim().toLowerCase();

  // Calcoliamo sempre i match di entrambe le viste per mostrare i contatori in tempo reale sullo switch
  const weeklyMatches = useMemo<WeeklyMatch[]>(() => {
    const results: WeeklyMatch[] = [];

    for (const canteen of CANTEENS) {
      if (canteenFilter !== 'all' && canteen.id !== canteenFilter) continue;
      const weekMenu = menuPayload.canteens[canteen.id];
      if (!weekMenu) continue;

      for (const day of weekMenu.days) {
        for (const meal of ['pranzo', 'cena'] as const satisfies MealType[]) {
          const mealMenu = day.meals[meal];
          if (!mealMenu?.available) continue;
          for (const group of mealMenu.courses) {
            if (courseFilter !== 'all' && group.category !== courseFilter) continue;
            for (const dish of group.dishes) {
              if (!normalizedQuery && dish.isGeneric) continue;
              if (dietFilter === 'vegano' && !dish.tags.includes('vegano')) continue;
              if (
                dietFilter === 'vegetariano' &&
                !dish.tags.includes('vegetariano') &&
                !dish.tags.includes('vegano')
              ) {
                continue;
              }
              if (
                normalizedQuery &&
                !dish.name.toLowerCase().includes(normalizedQuery) &&
                !dish.normalizedKey.includes(normalizedQuery)
              ) {
                continue;
              }
              results.push({
                canteenId: canteen.id,
                dayOfWeek: day.dayOfWeek,
                dayName: day.dayName,
                date: day.date,
                meal,
                course: group.category,
                dish,
              });
            }
          }
        }
      }
    }

    return results.sort((a, b) => a.date.localeCompare(b.date));
  }, [menuPayload, canteenFilter, courseFilter, dietFilter, normalizedQuery]);

  const dbMatches = useMemo<DishRecord[]>(() => {
    if (!dishesDb) return [];
    const filtered = dishesDb.dishes.filter((record) => {
      if (!normalizedQuery && record.isGeneric) return false;
      if (canteenFilter !== 'all' && !record.canteens.includes(canteenFilter)) {
        return false;
      }
      if (courseFilter !== 'all' && !record.courses.includes(courseFilter)) {
        return false;
      }
      if (dietFilter === 'vegano' && !record.tags.includes('vegano')) return false;
      if (
        dietFilter === 'vegetariano' &&
        !record.tags.includes('vegetariano') &&
        !record.tags.includes('vegano')
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        record.name.toLowerCase().includes(normalizedQuery) ||
        record.id.includes(normalizedQuery) ||
        record.variants.some((v) => v.toLowerCase().includes(normalizedQuery))
      );
    });

    const sorted = [...filtered];
    if (sortMode === 'frequency') {
      sorted.sort(
        (a, b) =>
          b.totalCount - a.totalCount || b.lastSeen.localeCompare(a.lastSeen),
      );
    } else if (sortMode === 'recent') {
      sorted.sort(
        (a, b) =>
          b.lastSeen.localeCompare(a.lastSeen) || b.totalCount - a.totalCount,
      );
    } else if (sortMode === 'alpha') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'it'));
    } else if (sortMode === 'kcal') {
      sorted.sort((a, b) => {
        const ka = a.kcalRange?.min ?? Number.POSITIVE_INFINITY;
        const kb = b.kcalRange?.min ?? Number.POSITIVE_INFINITY;
        return ka - kb || b.totalCount - a.totalCount;
      });
    }

    return sorted;
  }, [dishesDb, canteenFilter, courseFilter, dietFilter, normalizedQuery, sortMode]);

  const visibleDbMatches = useMemo(
    () => dbMatches.slice(0, dbLimit),
    [dbMatches, dbLimit],
  );

  const handleResetFilters = () => {
    setQuery('');
    setCanteenFilter('all');
    setDietFilter('all');
    setCourseFilter('all');
    setDbLimit(DB_PAGE_STEP);
  };

  return (
    <div className="space-y-3">
      {/* Pannello ricerca, switch ambito e filtri rapidi */}
      <section className="glass-card space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111827]">
        {/* Campo ricerca (text-base = 16px evita lo zoom automatico di Safari iOS) */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setDbLimit(DB_PAGE_STEP);
            }}
            placeholder="Cerca piatto o ricetta (es. carbonara, ceci...)"
            aria-label="Cerca piatto o ricetta"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Svuota ricerca"
              className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Suggerimenti rapidi cliccabili */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {QUICK_SUGGESTIONS.map((item) => {
            const active = normalizedQuery === item.toLowerCase();
            return (
              <button
                key={item}
                type="button"
                onClick={() => setQuery(active ? '' : item)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-blue-50 text-blue-800 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {/* Selettore unificato: Questa settimana vs Tutti i piatti (Ricettario) */}
        <div
          role="tablist"
          aria-label="Ambito di ricerca"
          className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-900/90"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'week'}
            onClick={() => setScope('week')}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[13px] font-bold transition ${
              scope === 'week'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span>Settimana ({weeklyMatches.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'db'}
            onClick={() => setScope('db')}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[13px] font-bold transition ${
              scope === 'db'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Ricettario ({dbMatches.length})</span>
          </button>
        </div>

        {/* Filtri dieta + selettore mensa/portata/ordinamento */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setDietFilter((d) => (d === 'vegetariano' ? 'all' : 'vegetariano'))
              }
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                dietFilter === 'vegetariano'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Leaf className="h-3.5 w-3.5" />
              Vegetariano
            </button>

            <button
              type="button"
              onClick={() =>
                setDietFilter((d) => (d === 'vegano' ? 'all' : 'vegano'))
              }
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                dietFilter === 'vegano'
                  ? 'border-lime-600 bg-lime-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Sprout className="h-3.5 w-3.5" />
              Vegano
            </button>

            <select
              aria-label="Filtra per mensa"
              value={canteenFilter}
              onChange={(e) => {
                setCanteenFilter(e.target.value as CanteenId | 'all');
                setDbLimit(DB_PAGE_STEP);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">Tutte le mense</option>
              {CANTEENS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtra per portata"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value as CourseCategory | 'all');
                setDbLimit(DB_PAGE_STEP);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">Tutte le portate</option>
              {(Object.keys(COURSE_LABELS) as CourseCategory[]).map((course) => (
                <option key={course} value={course}>
                  {COURSE_LABELS[course]}
                </option>
              ))}
            </select>

            {scope === 'db' && (
              <select
                aria-label="Ordina risultati del ricettario"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="frequency">Ordine: più frequenti</option>
                <option value="recent">Ordine: più recenti</option>
                <option value="alpha">Ordine: A–Z</option>
                <option value="kcal">Ordine: kcal minori</option>
              </select>
            )}
          </div>
        </div>
      </section>

      {/* Risultati della settimana corrente */}
      {scope === 'week' && (
        <section className="space-y-2.5">
          {weeklyMatches.length === 0 ? (
            <div className="glass-card rounded-3xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#111827]">
              <Utensils className="mx-auto mb-2 h-7 w-7 text-slate-400" />
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                Nessun piatto trovato questa settimana
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Prova a passare al <strong>Ricettario</strong> completo o azzera i filtri.
              </p>
              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setScope('db')}
                  className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white"
                >
                  Cerca nel Ricettario ({dbMatches.length})
                </button>
                {(query || canteenFilter !== 'all' || dietFilter !== 'all' || courseFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    Azzera filtri
                  </button>
                )}
              </div>
            </div>
          ) : (
            weeklyMatches.map((match, idx) => {
              const canteen = CANTEEN_BY_ID[match.canteenId];
              const isVegan = match.dish.tags.includes('vegano');
              const isVeg = !isVegan && match.dish.tags.includes('vegetariano');
              const hasSheet = Boolean(
                findDieteticSheet(match.dish.normalizedKey, dieteticsIndex),
              );

              return (
                <div
                  key={`${match.canteenId}-${match.date}-${match.meal}-${match.dish.normalizedKey}-${idx}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDish(match.dish)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenDish(match.dish);
                    }
                  }}
                  className="glass-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs transition active:scale-[0.99] dark:border-slate-800 dark:bg-[#111827]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[15px] font-bold leading-snug text-slate-900 dark:text-slate-100">
                        {match.dish.name}
                      </span>
                      {isVegan && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-lime-100 px-2 py-0.5 text-[11px] font-bold text-lime-800 dark:bg-lime-950/70 dark:text-lime-300">
                          <Sprout className="h-3 w-3" />
                          Vegano
                        </span>
                      )}
                      {isVeg && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <Leaf className="h-3 w-3" />
                          Veg
                        </span>
                      )}
                      {hasSheet && (
                        <span
                          title="Scheda dietetica disponibile"
                          className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        >
                          <FileText className="h-3 w-3" />
                          Scheda
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-bold text-blue-700 dark:text-blue-300">
                        <MapPin className="h-3 w-3" />
                        {canteen.shortName}
                      </span>
                      <span>
                        {match.dayName.slice(0, 3)} {formatShortItalianDate(match.date)} ·{' '}
                        {match.meal === 'pranzo' ? 'Pranzo' : 'Cena'}
                      </span>
                      <span className="text-slate-500">
                        {COURSE_LABELS[match.course]}
                      </span>
                      {match.dish.kcal != null && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 dark:text-amber-300">
                          <Flame className="h-3 w-3" />
                          {match.dish.kcal} kcal
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToMenu(match.dayOfWeek, match.meal, match.canteenId);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs"
                    >
                      Apri
                      <ArrowRight className="h-3 w-3" />
                    </button>
                    <a
                      href={buildGoogleRecipeUrl(match.dish.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40"
                    >
                      Ricetta
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Risultati del Ricettario completo (archivio storico + schede + settimane passate) */}
      {scope === 'db' && (
        <section className="space-y-3">
          {dishesDb && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>
                {dbMatches.length} {dbMatches.length === 1 ? 'piatto' : 'piatti'}{' '}
                {normalizedQuery || canteenFilter !== 'all' || dietFilter !== 'all' || courseFilter !== 'all'
                  ? 'trovati'
                  : `catalogati (${dishesDb.stats.totalAppearances} apparizioni)`}
              </span>
              {dieteticsIndex.size > 0 && (
                <span>{dieteticsIndex.size} schede nutrizionali collegate</span>
              )}
            </div>
          )}

          {dbMatches.length === 0 ? (
            <div className="glass-card rounded-3xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#111827]">
              <BookOpen className="mx-auto mb-2 h-7 w-7 text-slate-400" />
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                Nessun piatto nel ricettario
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Modifica i filtri o prova con un termine più generico.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {visibleDbMatches.map((record) => {
                const isVegan = record.tags.includes('vegano');
                const isVeg = !isVegan && record.tags.includes('vegetariano');
                const hasSheet = Boolean(
                  findDieteticSheet(record.name, dieteticsIndex),
                );
                const kcalLabel = record.kcalRange
                  ? record.kcalRange.min === record.kcalRange.max
                    ? `${record.kcalRange.min} kcal`
                    : `${record.kcalRange.min}–${record.kcalRange.max} kcal`
                  : null;

                return (
                  <div
                    key={record.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenRecord(record)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenRecord(record);
                      }
                    }}
                    className="glass-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs transition active:scale-[0.99] dark:border-slate-800 dark:bg-[#111827]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[15px] font-bold leading-snug text-slate-900 dark:text-slate-100">
                          {record.name}
                        </span>
                        {isVegan && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-lime-100 px-2 py-0.5 text-[11px] font-bold text-lime-800 dark:bg-lime-950/70 dark:text-lime-300">
                            <Sprout className="h-3 w-3" />
                            Vegano
                          </span>
                        )}
                        {isVeg && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                            <Leaf className="h-3 w-3" />
                            Veg
                          </span>
                        )}
                        {hasSheet && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <FileText className="h-3 w-3" />
                            Scheda
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                        <span className="font-bold text-blue-700 dark:text-blue-300">
                          {record.totalCount}× nei menù
                        </span>
                        <span>
                          {record.canteens
                            .slice(0, 3)
                            .map((id) => CANTEEN_BY_ID[id]?.shortName ?? id)
                            .join(', ')}
                          {record.canteens.length > 3
                            ? ` +${record.canteens.length - 3}`
                            : ''}
                        </span>
                        <span>
                          Ultima: {formatShortItalianDateWithYear(record.lastSeen)}
                        </span>
                        {kcalLabel && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 dark:text-amber-300">
                            <Flame className="h-3 w-3" />
                            {kcalLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <a
                      href={buildGoogleRecipeUrl(record.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
                    >
                      Ricetta
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                );
              })}

              {dbMatches.length > dbLimit && (
                <button
                  type="button"
                  onClick={() => setDbLimit((n) => n + DB_PAGE_STEP)}
                  className="glass-card w-full rounded-2xl border border-slate-200 bg-white py-3 text-sm font-bold text-blue-700 shadow-2xs dark:border-slate-800 dark:bg-[#111827] dark:text-blue-300"
                >
                  Mostra altri ({dbMatches.length - dbLimit} rimanenti)
                </button>
              )}
            </div>
          )}

          {/* Sezione comprimibile dedicata ai menù storici settimana per settimana */}
          {weeksIndex && weeksIndex.weeks.length > 0 && (
            <div className="glass-card overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#111827]">
              <button
                type="button"
                onClick={() => setArchiveOpen((v) => !v)}
                aria-expanded={archiveOpen}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                    <History className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Settimane archiviate
                    </p>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {weeksIndex.weeks.length}{' '}
                      {weeksIndex.weeks.length === 1
                        ? 'settimana salvata'
                        : 'settimane salvate'}
                    </p>
                  </div>
                </div>
                {archiveOpen ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                )}
              </button>

              {archiveOpen && (
                <div className="space-y-2 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                  {weeksIndex.weeks.map((week) => (
                    <div
                      key={week.weekId}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/70"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {formatShortItalianDateWithYear(week.mondayDate)} –{' '}
                          {formatShortItalianDateWithYear(week.sundayDate)}
                        </p>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {week.weekId} · Vivenda Sett. {week.vivendaWeekNumber} ·{' '}
                          {week.canteenCount} mense
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenArchivedWeek(week.weekId)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Apri
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
