/**
 * Vista "Storico DB" con palette Blu/Verde/Giallo/Rosso e KPI compatti su mobile:
 * mostra le statistiche dell'archivio (piatti unici, uscite, settimane, peso in KB)
 * e permette di esplorare il catalogo storico o riaprire una settimana passata.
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
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827]">
        Database storico non ancora caricato.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* KPI compatti (4 colonne su desktop, 2x2 compatti su smartphone) */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
        <div className="glass-card rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
            <Utensils className="h-3 w-3 text-blue-600" /> Piatti
          </div>
          <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-slate-50 sm:text-xl">
            {dishesDb.stats.uniqueDishes}
          </p>
        </div>

        <div className="glass-card rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
            <Database className="h-3 w-3 text-emerald-600" /> Uscite
          </div>
          <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-slate-50 sm:text-xl">
            {dishesDb.stats.totalAppearances}
          </p>
        </div>

        <div className="glass-card rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
            <Calendar className="h-3 w-3 text-amber-500" /> Sett.
          </div>
          <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-slate-50 sm:text-xl">
            {dishesDb.stats.archivedWeeks}
          </p>
        </div>

        <div className="glass-card rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
            <HardDrive className="h-3 w-3 text-red-500" /> Peso
          </div>
          <p className="mt-0.5 text-base font-extrabold text-slate-900 dark:text-slate-50 sm:text-xl">
            {formatBytes(dishesDb.stats.dbSizeBytes)}
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="glass-control grid grid-cols-2 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setSubTab('dishes')}
          className={`rounded-xl py-2 text-[13px] font-bold transition ${
            subTab === 'dishes'
              ? 'glass-active-blue bg-blue-600 text-white shadow-2xs'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          Catalogo ({dishesDb.stats.uniqueDishes})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('weeks')}
          className={`rounded-xl py-2 text-[13px] font-bold transition ${
            subTab === 'weeks'
              ? 'glass-active-blue bg-blue-600 text-white shadow-2xs'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          Settimane ({weeksIndex?.weeks.length ?? 0})
        </button>
      </div>

      {subTab === 'dishes' ? (
        <>
          <div className="glass-card space-y-2.5 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtra il catalogo storico..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                aria-label="Mensa"
                value={canteenFilter}
                onChange={(e) => setCanteenFilter(e.target.value as CanteenId | 'all')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="frequency">Più frequenti</option>
                <option value="recent">Più recenti</option>
                <option value="alpha">Ordine A–Z</option>
                <option value="kcal">Kcal crescenti</option>
              </select>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <input
                type="checkbox"
                checked={includeGeneric}
                onChange={() => setIncludeGeneric((p) => !p)}
                className="h-4 w-4 rounded accent-blue-600"
              />
              Includi voci generiche (&ldquo;Piatto dello chef&rdquo;, &ldquo;Pizza del giorno&rdquo;)
            </label>
          </div>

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
                  className="glass-card flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-blue-400 dark:border-slate-800 dark:bg-[#111827]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
                        {record.name}
                      </span>
                      {record.tags.includes('vegano') && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <Sprout className="h-3 w-3" /> Vegano
                        </span>
                      )}
                      {record.tags.includes('vegetariano') &&
                        !record.tags.includes('vegano') && (
                          <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-800 dark:bg-green-950/60 dark:text-green-300">
                            Veg
                          </span>
                        )}
                      {record.tags.includes('bio') && (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          BIO
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{record.courses.map((c) => COURSE_LABELS[c]).join(' / ')}</span>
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
                            <Flame className="h-3.5 w-3.5 text-red-500" />
                            {record.kcalRange.min === record.kcalRange.max
                              ? `${record.kcalRange.min}`
                              : `${record.kcalRange.min}–${record.kcalRange.max}`}{' '}
                            kcal
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                      {countForFilter > 0 ? `${countForFilter}×` : 'Vivenda'}
                    </span>
                    {record.lastSeen.includes('-') && (
                      <p className="mt-1 text-[11px] text-slate-400">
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
              className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                    {week.weekId}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Vivenda Sett. {week.vivendaWeekNumber}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Dal {formatDayMonth(week.mondayDate)} al {formatDayMonth(week.sundayDate)} ·{' '}
                  {week.canteenCount} mense
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenArchivedWeek(week.weekId)}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-blue-700"
              >
                Apri
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
