/**
 * Vista "Ricettario" delle mense DiSCo: raccoglie i piatti visti nei menù
 * e permette all'utente di filtrarli, vedere dove vengono serviti e cercare
 * subito online la ricetta per prepararli a casa.
 */

import { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  ChefHat,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flame,
  Leaf,
  Search,
  Sprout,
} from 'lucide-react';
import { CANTEENS, CANTEEN_BY_ID, COURSE_LABELS } from '../lib/canteens';
import { findDieteticSheet } from '../lib/dietetics';
import { buildGoogleRecipeUrl } from '../lib/recipes';
import { formatDayMonth } from '../lib/time';
import type {
  CanteenId,
  CourseCategory,
  DieteticSheet,
  DishDatabase,
  DishRecord,
  WeeksIndex,
} from '../lib/types';

type SortOption = 'frequency' | 'recent' | 'alpha' | 'kcal';

interface HistoryDbViewProps {
  dishesDb: DishDatabase | null;
  weeksIndex: WeeksIndex | null;
  dieteticsIndex?: Map<string, DieteticSheet>;
  onOpenRecord: (record: DishRecord) => void;
  onOpenArchivedWeek: (weekId: string) => void;
}

export function HistoryDbView({
  dishesDb,
  weeksIndex,
  dieteticsIndex,
  onOpenRecord,
  onOpenArchivedWeek,
}: HistoryDbViewProps) {
  const [query, setQuery] = useState('');
  const [canteenFilter, setCanteenFilter] = useState<CanteenId | 'all'>('all');
  const [courseFilter, setCourseFilter] = useState<CourseCategory | 'all'>('all');
  const [dietFilter, setDietFilter] = useState<'all' | 'vegetariano' | 'vegano' | 'bio'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('frequency');
  const [includeGeneric, setIncludeGeneric] = useState(false);
  const [showPastWeeks, setShowPastWeeks] = useState(false);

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
      <div className="glass-card rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827]">
        Ricettario in caricamento...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Intestazione amichevole del Ricettario */}
      <div className="glass-active-blue flex items-center justify-between gap-3 rounded-3xl bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-3.5 text-white shadow-xs">
        <div className="min-w-0">
          <h2 className="inline-flex items-center gap-2 text-base font-extrabold tracking-tight">
            <BookOpen className="h-4.5 w-4.5 text-amber-300" />
            Ricettario delle Mense
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-blue-100">
            Scegli un piatto assaggiato in mensa per vedere in quali sedi esce e cercare la ricetta su Google o YouTube.
          </p>
        </div>
        <span className="shrink-0 rounded-2xl bg-white/15 px-3 py-1.5 text-center text-xs font-extrabold">
          {filteredDishes.length}
          <span className="block text-[10px] font-semibold text-blue-100">piatti</span>
        </span>
      </div>

      {/* Ricerca e filtri */}
      <div className="glass-card space-y-2.5 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca piatto o ingrediente (es. pasta al forno, ceci)..."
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
            <option value="frequency">Più serviti</option>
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

      {/* Elenco piatti con accesso rapido alla ricetta */}
      <div className="space-y-2">
        {filteredDishes.length === 0 ? (
          <div className="glass-card rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
            Nessun piatto trovato con questi filtri. Prova a cambiare ricerca!
          </div>
        ) : (
          filteredDishes.slice(0, 150).map((record) => {
            const countForFilter =
              canteenFilter === 'all'
                ? record.totalCount
                : (record.countByCanteen[canteenFilter] ?? 0);
            const hasDieteticSheet = Boolean(
              dieteticsIndex && findDieteticSheet(record.name, dieteticsIndex),
            );

            return (
              <div
                key={record.id}
                className="glass-card flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-blue-400 dark:border-slate-800 dark:bg-[#111827]"
              >
                <button
                  type="button"
                  onClick={() => onOpenRecord(record)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
                      {record.name}
                    </span>
                    {record.tags.includes('vegano') && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-teal-500 dark:text-slate-950">
                        <Sprout className="h-3 w-3" /> Vegano
                      </span>
                    )}
                    {record.tags.includes('vegetariano') &&
                      !record.tags.includes('vegano') && (
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-lime-400/90 bg-lime-100/90 px-2 py-0.5 text-[10px] font-extrabold text-lime-900 dark:border-lime-700 dark:bg-lime-950/60 dark:text-lime-200">
                          <Leaf className="h-3 w-3" /> Veg
                        </span>
                      )}
                    {hasDieteticSheet && (
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        Scheda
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
                </button>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <a
                    href={buildGoogleRecipeUrl(record.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Cerca la ricetta per ${record.name}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300"
                  >
                    <ChefHat className="h-3.5 w-3.5" />
                    <span>Ricetta</span>
                    <ExternalLink className="h-3 w-3 opacity-75" />
                  </a>
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    {countForFilter > 0 ? `Servito ${countForFilter}×` : 'Ciclo Vivenda'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Sezione secondaria richiudibile per consultare i menù delle settimane passate */}
      {weeksIndex && weeksIndex.weeks.length > 0 && (
        <div className="glass-card overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <button
            type="button"
            onClick={() => setShowPastWeeks((p) => !p)}
            aria-expanded={showPastWeeks}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <Calendar className="h-4 w-4 text-amber-500" />
              Consulta i menù delle settimane passate ({weeksIndex.weeks.length})
            </span>
            {showPastWeeks ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {showPastWeeks && (
            <div className="space-y-2 border-t border-slate-200/80 p-3 dark:border-slate-800">
              {weeksIndex.weeks.map((week) => (
                <div
                  key={week.weekId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                        {week.weekId}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Vivenda Sett. {week.vivendaWeekNumber}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Dal {formatDayMonth(week.mondayDate)} al {formatDayMonth(week.sundayDate)} ·{' '}
                      {week.canteenCount} mense
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenArchivedWeek(week.weekId)}
                    className="glass-active-blue rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-blue-700"
                  >
                    Apri menù
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
