/**
 * Vista "Cerca": ricerca istantanea per parola chiave su tutti i menù della settimana
 * corrente oppure sull'intero database storico deduplicato (`dishes-db.json`),
 * con palette Blu/Verde/Giallo/Rosso e controlli compatti per smartphone.
 */

import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Leaf, MapPin, Search, Sprout, X } from 'lucide-react';
import { CANTEENS, CANTEEN_BY_ID, COURSE_LABELS } from '../lib/canteens';
import { formatShortItalianDate } from '../lib/time';
import type {
  CanteenId,
  CourseCategory,
  CurrentMenusPayload,
  Dish,
  DishDatabase,
  DishRecord,
  MealType,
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

interface SearchViewProps {
  menuPayload: CurrentMenusPayload;
  dishesDb: DishDatabase | null;
  onJumpToMenu: (dayOfWeek: number, meal: MealType) => void;
  onOpenDish: (dish: Dish) => void;
  onOpenRecord: (record: DishRecord) => void;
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

export function SearchView({
  menuPayload,
  dishesDb,
  onJumpToMenu,
  onOpenDish,
  onOpenRecord,
}: SearchViewProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'week' | 'db'>('week');
  const [canteenFilter, setCanteenFilter] = useState<CanteenId | 'all'>('all');
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');

  const normalizedQuery = query.trim().toLowerCase();

  const weeklyMatches = useMemo<WeeklyMatch[]>(() => {
    if (scope !== 'week') return [];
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
            for (const dish of group.dishes) {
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
  }, [scope, menuPayload, canteenFilter, dietFilter, normalizedQuery]);

  const dbMatches = useMemo<DishRecord[]>(() => {
    if (scope !== 'db' || !dishesDb) return [];
    return dishesDb.dishes
      .filter((record) => {
        if (!normalizedQuery && record.isGeneric) return false;
        if (canteenFilter !== 'all' && !record.canteens.includes(canteenFilter)) return false;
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
      })
      .slice(0, 80);
  }, [scope, dishesDb, canteenFilter, dietFilter, normalizedQuery]);

  return (
    <div className="space-y-3">
      <div className="glass-card rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111827]">
        {/* Campo ricerca (text-base 16px evita lo zoom automatico di Safari iOS) */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca un piatto (es. carbonara, merluzzo...)"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Svuota ricerca"
              className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Switch ambito */}
        <div className="glass-control mt-3 grid grid-cols-2 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setScope('week')}
            className={`rounded-xl py-2 text-[13px] font-bold transition ${
              scope === 'week'
                ? 'glass-active-blue bg-blue-600 text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Questa settimana
          </button>
          <button
            type="button"
            onClick={() => setScope('db')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] font-bold transition ${
              scope === 'db'
                ? 'glass-active-blue bg-blue-600 text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Nel Ricettario
          </button>
        </div>

        {/* Suggerimenti rapidi */}
        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_SUGGESTIONS.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => setQuery(term)}
              className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {term}
            </button>
          ))}
        </div>

        {/* Filtri mensa e dieta */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtra per mensa"
            value={canteenFilter}
            onChange={(e) => setCanteenFilter(e.target.value as CanteenId | 'all')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">Tutte le 6 mense</option>
            {CANTEENS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              setDietFilter((p) => (p === 'vegetariano' ? 'all' : 'vegetariano'))
            }
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              dietFilter === 'vegetariano'
                ? 'border-lime-500 bg-lime-100 text-lime-950 dark:border-lime-600 dark:bg-lime-950/70 dark:text-lime-200'
                : 'border-lime-200/80 bg-slate-50 text-slate-700 dark:border-lime-900/50 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Leaf className="h-3.5 w-3.5 text-lime-600 dark:text-lime-400" /> Vegetariano
          </button>

          <button
            type="button"
            onClick={() => setDietFilter((p) => (p === 'vegano' ? 'all' : 'vegano'))}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
              dietFilter === 'vegano'
                ? 'border-teal-600 bg-teal-600 text-white shadow-2xs dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                : 'border-teal-200/80 bg-slate-50 text-teal-800 dark:border-teal-900/50 dark:bg-slate-900 dark:text-teal-300'
            }`}
          >
            <Sprout
              className={`h-3.5 w-3.5 ${
                dietFilter === 'vegano'
                  ? 'text-white dark:text-slate-950'
                  : 'text-teal-600 dark:text-teal-400'
              }`}
            />{' '}
            Vegano
          </button>
        </div>
      </div>

      {/* Risultati */}
      {scope === 'week' ? (
        <div className="space-y-2.5">
          <p className="px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {weeklyMatches.length}{' '}
            {weeklyMatches.length === 1 ? 'risultato' : 'risultati'} nella settimana
          </p>

          {weeklyMatches.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
              Nessun piatto trovato questa settimana. Prova in{' '}
              <button
                type="button"
                onClick={() => setScope('db')}
                className="font-bold text-blue-600 underline dark:text-blue-400"
              >
                Ricettario
              </button>
              !
            </div>
          ) : (
            <div className="space-y-2">
              {weeklyMatches.slice(0, 100).map((m, idx) => {
                const canteen = CANTEEN_BY_ID[m.canteenId];
                return (
                  <div
                    key={`${m.date}-${m.canteenId}-${m.meal}-${m.dish.normalizedKey}-${idx}`}
                    onClick={() => onOpenDish(m.dish)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenDish(m.dish);
                      }
                    }}
                    className="glass-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-blue-400 dark:border-slate-800 dark:bg-[#111827]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
                        {m.dish.name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-0.5 font-bold text-blue-600 dark:text-blue-400">
                          <MapPin className="h-3.5 w-3.5" />
                          {canteen.name}
                        </span>
                        <span>·</span>
                        <span>
                          {m.dayName} {formatShortItalianDate(m.date)}
                        </span>
                        <span>·</span>
                        <span className="capitalize">{m.meal}</span>
                        <span>·</span>
                        <span>{COURSE_LABELS[m.course]}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToMenu(m.dayOfWeek, m.meal);
                      }}
                      title="Vai al menù del giorno"
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-600 hover:text-white dark:bg-blue-950/60 dark:text-blue-300"
                    >
                      Apri <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <p className="px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {dbMatches.length} {dbMatches.length === 1 ? 'piatto' : 'piatti'} nel ricettario
          </p>

          {dbMatches.map((record) => (
            <button
              key={record.id}
              type="button"
              onClick={() => onOpenRecord(record)}
              className="glass-card flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-blue-400 dark:border-slate-800 dark:bg-[#111827]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
                  {record.name}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {record.canteens.map((id) => CANTEEN_BY_ID[id]?.shortName ?? id).join(', ')}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950/70 dark:text-blue-300">
                {record.totalCount > 0 ? `${record.totalCount}×` : 'Vivenda'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
