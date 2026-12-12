/**
 * Vista "Storico DB": mostra le statistiche complessive dell'archivio (piatti unici,
 * uscite totali, settimane salvate, peso in KB) e consente di esplorare il catalogo
 * storico dei piatti o riaprire una delle settimane passate archiviate in `data/archive/`.
 */

import { useMemo, useState } from 'react';
import { Calendar, Database, Flame, HardDrive, Search, Sprout, Utensils } from 'lucide-react';
import { CANTEENS, CANTEEN_BY_ID, COURSE_LABELS } from '../lib/canteens';
import { formatDayMonth, formatShortItalianDate } from '../lib/time';
import type {
  CanteenId,
  CourseCategory,
  DishDatabase,
  DishRecord,
  WeeksIndex,
} from '../lib/types';

type SortOption = 'frequency' | 'recent' | 'alpha' | 'kcal';

interface HistoryDbViewProps {
  dishesDb: DishDatabase | null;
  weeksIndex: WeeksIndex | null;
  onOpenRecord: (record: DishRecord) => void;
  onOpenArchivedWeek: (weekId: string) => void;
}

/** Formatta la dimensione in byte del DB in una stringa leggibile (`B`, `KB`, `MB`). */
function formatBytes(bytes?: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HistoryDbView({
  dishesDb,
  weeksIndex,
  onOpenRecord,
  onOpenArchivedWeek,
}: HistoryDbViewProps) {
  const [subTab, setSubTab] = useState<'dishes' | 'weeks'>('dishes');
  const [query, setQuery] = useState('');
  const [canteenFilter, setCanteenFilter] = useState<CanteenId | 'all'>('all');
  const [courseFilter, setCourseFilter] = useState<CourseCategory | 'all'>('all');
  const [dietFilter, setDietFilter] = useState<'all' | 'vegetariano' | 'vegano' | 'bio'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('frequency');
  const [includeGeneric, setIncludeGeneric] = useState(false);

  const filteredDishes = useMemo(() => {
    if (!dishesDb) return [];
    const q = query.trim().toLowerCase();

    const list = dishesDb.dishes.filter((d) => {
      if (!includeGeneric && d.isGeneric) return false;
      if (canteenFilter !== 'all' && !d.canteens.includes(canteenFilter)) return false;
      if (courseFilter !== 'all' && !d.courses.includes(courseFilter)) return false;
      if (dietFilter === 'vegano' && !d.tags.includes('vegano')) return false;
      if (
        dietFilter === 'vegetariano' &&
        !d.tags.includes('vegetariano') &&
        !d.tags.includes('vegano')
      ) {
        return false;
      }
      if (dietFilter === 'bio' && !d.tags.includes('bio')) return false;

      if (q) {
        const hit =
          d.name.toLowerCase().includes(q) ||
          d.id.includes(q) ||
          d.variants.some((v) => v.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'frequency') {
        const countA =
          canteenFilter === 'all' ? a.totalCount : (a.countByCanteen[canteenFilter] ?? 0);
        const countB =
          canteenFilter === 'all' ? b.totalCount : (b.countByCanteen[canteenFilter] ?? 0);
        if (countB !== countA) return countB - countA;
        return a.name.localeCompare(b.name, 'it');
      }
      if (sortBy === 'recent') {
        const aDate = a.lastSeen.includes('-') ? a.lastSeen : '0000-00-00';
        const bDate = b.lastSeen.includes('-') ? b.lastSeen : '0000-00-00';
        if (bDate !== aDate) return bDate.localeCompare(aDate);
        return b.totalCount - a.totalCount;
      }
      if (sortBy === 'kcal') {
        const ka = a.kcalRange?.min ?? 99999;
        const kb = b.kcalRange?.min ?? 99999;
        if (ka !== kb) return ka - kb;
        return a.name.localeCompare(b.name, 'it');
      }
      return a.name.localeCompare(b.name, 'it');
    });
  }, [dishesDb, query, canteenFilter, courseFilter, dietFilter, sortBy, includeGeneric]);

  if (!dishesDb) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-[#1C1A18]">
        Database storico non ancora caricato.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Header */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#1C1A18]">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">
            <Utensils className="h-3.5 w-3.5 text-[#D94E28]" /> Piatti unici
          </div>
          <p className="mt-1 text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            {dishesDb.stats.uniqueDishes}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#1C1A18]">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">
            <Database className="h-3.5 w-3.5 text-[#D94E28]" /> Uscite totali
          </div>
          <p className="mt-1 text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            {dishesDb.stats.totalAppearances}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#1C1A18]">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">
            <Calendar className="h-3.5 w-3.5 text-[#D94E28]" /> Settimane
          </div>
          <p className="mt-1 text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            {dishesDb.stats.archivedWeeks}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#1C1A18]">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">
            <HardDrive className="h-3.5 w-3.5 text-[#D94E28]" /> Peso DB
          </div>
          <p className="mt-1 text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            {formatBytes(dishesDb.stats.dbSizeBytes)}
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-2 rounded-2xl border border-stone-200 bg-stone-100/80 p-1 dark:border-stone-800 dark:bg-[#181614]">
        <button
          type="button"
          onClick={() => setSubTab('dishes')}
          className={`rounded-xl py-2 text-xs font-bold transition sm:text-sm ${
            subTab === 'dishes'
              ? 'bg-white text-stone-900 shadow-xs dark:bg-[#262320] dark:text-stone-50'
              : 'text-stone-500 dark:text-stone-400'
          }`}
        >
          Catalogo Piatti ({dishesDb.stats.uniqueDishes})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('weeks')}
          className={`rounded-xl py-2 text-xs font-bold transition sm:text-sm ${
            subTab === 'weeks'
              ? 'bg-white text-stone-900 shadow-xs dark:bg-[#262320] dark:text-stone-50'
              : 'text-stone-500 dark:text-stone-400'
          }`}
        >
          Settimane Archiviate ({weeksIndex?.weeks.length ?? 0})
        </button>
      </div>

      {subTab === 'dishes' ? (
        <>
          <div className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#1C1A18]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtra il catalogo storico..."
                className="w-full rounded-2xl border border-stone-200 bg-[#FAF8F5] py-2.5 pl-10 pr-4 text-sm font-medium text-stone-900 placeholder:text-stone-400 focus:border-[#D94E28] focus:outline-none dark:border-stone-700 dark:bg-[#141210] dark:text-stone-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                aria-label="Mensa"
                value={canteenFilter}
                onChange={(e) => setCanteenFilter(e.target.value as CanteenId | 'all')}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-200"
              >
                <option value="all">Tutte le mense</option>
                {CANTEENS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Portata"
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value as CourseCategory | 'all')}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-200"
              >
                <option value="all">Tutte le portate</option>
                <option value="primi">Primi</option>
                <option value="secondi">Secondi</option>
                <option value="contorni">Contorni</option>
                <option value="pizza">Pizza</option>
                <option value="extra">Extra</option>
                <option value="a_scelta">A scelta</option>
              </select>

              <select
                aria-label="Dieta"
                value={dietFilter}
                onChange={(e) =>
                  setDietFilter(e.target.value as 'all' | 'vegetariano' | 'vegano' | 'bio')
                }
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-200"
              >
                <option value="all">Qualsiasi dieta</option>
                <option value="vegetariano">Vegetariano</option>
                <option value="vegano">Vegano</option>
                <option value="bio">Solo BIO</option>
              </select>

              <select
                aria-label="Ordina per"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-[#141210] dark:text-stone-200"
              >
                <option value="frequency">Più frequenti</option>
                <option value="recent">Più recenti</option>
                <option value="alpha">Ordine A–Z</option>
                <option value="kcal">Kcal crescenti</option>
              </select>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <input
                type="checkbox"
                checked={includeGeneric}
                onChange={() => setIncludeGeneric((p) => !p)}
                className="h-3.5 w-3.5 rounded accent-[#D94E28]"
              />
              Includi voci generiche (&ldquo;Piatto dello chef&rdquo;, &ldquo;Pizza del giorno&rdquo;)
            </label>
          </div>

          <p className="px-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
            {filteredDishes.length} piatti mostrati (tocca un piatto per vedere storico e mense)
          </p>

          <div className="space-y-2">
            {filteredDishes.slice(0, 150).map((record) => {
              const countForFilter =
                canteenFilter === 'all'
                  ? record.totalCount
                  : (record.countByCanteen[canteenFilter] ?? 0);

              return (
                <button
                  key={record.id}
                  type="button"
                  onClick={() => onOpenRecord(record)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 text-left transition hover:border-[#D94E28]/50 dark:border-stone-800 dark:bg-[#1C1A18]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-stone-900 dark:text-stone-50">
                        {record.name}
                      </span>
                      {record.tags.includes('vegano') && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <Sprout className="h-2.5 w-2.5" /> Vegano
                        </span>
                      )}
                      {record.tags.includes('vegetariano') &&
                        !record.tags.includes('vegano') && (
                          <span className="rounded-md bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-800 dark:bg-green-950/60 dark:text-green-300">
                            Veg
                          </span>
                        )}
                      {record.tags.includes('bio') && (
                        <span className="rounded-md bg-lime-100 px-1.5 py-0.5 text-[10px] font-bold text-lime-800 dark:bg-lime-950/60 dark:text-lime-300">
                          BIO
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
                      <span>
                        {record.courses.map((c) => COURSE_LABELS[c]).join(' / ')}
                      </span>
                      <span>·</span>
                      <span>
                        {record.canteens
                          .map((id) => CANTEEN_BY_ID[id]?.shortName ?? id)
                          .join(', ')}
                      </span>
                      {record.kcalRange && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Flame className="h-3 w-3 text-[#D94E28]" />
                            {record.kcalRange.min === record.kcalRange.max
                              ? `${record.kcalRange.min} kcal`
                              : `${record.kcalRange.min}–${record.kcalRange.max} kcal`}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="inline-block rounded-full bg-[#D94E28]/12 px-2.5 py-1 text-xs font-extrabold text-[#C23E1B] dark:bg-[#D94E28]/20 dark:text-[#FF8A65]">
                      {countForFilter > 0 ? `${countForFilter}×` : 'Vivenda'}
                    </span>
                    {record.lastSeen.includes('-') && (
                      <p className="mt-1 text-[10px] text-stone-400">
                        {formatShortItalianDate(record.lastSeen)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-2.5">
          {weeksIndex?.weeks.map((week) => (
            <div
              key={week.weekId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#1C1A18]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-stone-900 dark:text-stone-50">
                    {week.weekId}
                  </span>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                    Vivenda Sett. {week.vivendaWeekNumber}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  Dal {formatDayMonth(week.mondayDate)} al {formatDayMonth(week.sundayDate)} ·{' '}
                  {week.canteenCount} mense archiviate
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenArchivedWeek(week.weekId)}
                className="rounded-xl bg-[#D94E28] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#BA3918]"
              >
                Apri nel Menù
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
