/**
 * Vista "Cerca": ricerca istantanea per parola chiave su tutti i menù della settimana
 * corrente oppure sull'intero database storico deduplicato (`dishes-db.json`), con filtri
 * per mensa e dieta e salto diretto al giorno/turno corrispondente.
 */

import { useMemo, useState } from 'react';
import { ArrowRight, Database, MapPin, Search, Sprout, X } from 'lucide-react';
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
    <div className="space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-[#1C1A18]">
        {/* Search Box */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca un piatto (es. carbonara, merluzzo, pesto...)"
            className="w-full rounded-2xl border border-stone-200 bg-[#FAF8F5] py-2.5 pl-10 pr-9 text-sm font-medium text-stone-900 placeholder:text-stone-400 focus:border-[#D94E28] focus:outline-none dark:border-stone-700 dark:bg-[#141210] dark:text-stone-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Svuota ricerca"
              className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Scope Switch */}
        <div className="mt-3 grid grid-cols-2 rounded-xl border border-stone-200 bg-stone-100/80 p-1 dark:border-stone-800 dark:bg-[#141210]">
          <button
            type="button"
            onClick={() => setScope('week')}
            className={`rounded-lg py-1.5 text-xs font-bold transition ${
              scope === 'week'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-[#262320] dark:text-stone-50'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            Questa settimana
          </button>
          <button
            type="button"
            onClick={() => setScope('db')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
              scope === 'db'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-[#262320] dark:text-stone-50'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            Tutto lo storico DB
          </button>
        </div>

        {/* Quick suggestion chips */}
        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_SUGGESTIONS.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => setQuery(term)}
              className="shrink-0 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold text-stone-600 hover:border-[#D94E28] hover:text-[#D94E28] dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
            >
              {term}
            </button>
          ))}
        </div>

        {/* Canteen & Diet filters */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtra per mensa"
            value={canteenFilter}
            onChange={(e) => setCanteenFilter(e.target.value as CanteenId | 'all')}
            className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-200"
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
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
              dietFilter === 'vegetariano'
                ? 'border-green-500 bg-green-100 text-green-900 dark:border-green-700 dark:bg-green-950/60 dark:text-green-200'
                : 'border-stone-200 bg-[#FAF8F5] text-stone-600 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-300'
            }`}
          >
            <Sprout className="h-3.5 w-3.5" /> Vegetariano
          </button>

          <button
            type="button"
            onClick={() => setDietFilter((p) => (p === 'vegano' ? 'all' : 'vegano'))}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
              dietFilter === 'vegano'
                ? 'border-emerald-600 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-stone-200 bg-[#FAF8F5] text-stone-600 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-300'
            }`}
          >
            <Sprout className="h-3.5 w-3.5" /> Vegano
          </button>
        </div>
      </div>

      {/* Results */}
      {scope === 'week' ? (
        <div className="space-y-2">
          <p className="px-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
            {weeklyMatches.length}{' '}
            {weeklyMatches.length === 1 ? 'risultato trovato' : 'risultati trovati'} nella settimana
          </p>

          {weeklyMatches.length === 0 ? (
            <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-400">
              Nessun piatto trovato questa settimana. Prova a cercare in{' '}
              <button
                type="button"
                onClick={() => setScope('db')}
                className="font-bold text-[#D94E28] underline"
              >
                Tutto lo storico DB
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
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 transition hover:border-[#D94E28]/50 dark:border-stone-800 dark:bg-[#1C1A18]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-stone-900 dark:text-stone-50">
                        {m.dish.name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#C23E1B] dark:text-[#FF8A65]">
                          <MapPin className="h-3 w-3" />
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
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-[#D94E28] hover:text-white dark:bg-stone-800 dark:text-stone-200"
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
          <p className="px-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
            {dbMatches.length}{' '}
            {dbMatches.length === 1 ? 'piatto storico' : 'piatti storici'} nel database
          </p>

          <div className="space-y-2">
            {dbMatches.map((record) => (
              <button
                key={record.id}
                type="button"
                onClick={() => onOpenRecord(record)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 text-left transition hover:border-[#D94E28]/50 dark:border-stone-800 dark:bg-[#1C1A18]"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-50">
                    {record.name}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    {record.canteens.map((id) => CANTEEN_BY_ID[id]?.shortName ?? id).join(', ')}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#D94E28]/12 px-2.5 py-1 text-xs font-bold text-[#C23E1B] dark:bg-[#D94E28]/20 dark:text-[#FF8A65]">
                  {record.totalCount > 0 ? `${record.totalCount}×` : 'Ciclo Vivenda'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
