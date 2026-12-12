/**
 * Scheda di dettaglio del singolo piatto: mostra tag dietetici, calorie, collegamento rapido
 * alla ricerca della ricetta online, allergeni cliccabili e disponibilità nelle mense.
 */

import { useEffect } from 'react';
import {
  Calendar,
  ChefHat,
  ExternalLink,
  Flame,
  History,
  MapPin,
  PlayCircle,
  Search,
  Snowflake,
  Sprout,
  Tag,
  X,
} from 'lucide-react';
import { ALLERGENS, CANTEEN_BY_ID, COURSE_LABELS } from '../lib/canteens';
import { buildGoogleRecipeUrl, buildYouTubeRecipeUrl } from '../lib/recipes';
import { formatShortItalianDate } from '../lib/time';
import type { CanteenId, Dish, DishRecord } from '../lib/types';

interface DishDetailSheetProps {
  dish: Dish | null;
  record: DishRecord | null;
  onClose: () => void;
  onSelectAllergen?: (code: number) => void;
}

export function DishDetailSheet({
  dish,
  record,
  onClose,
  onSelectAllergen,
}: DishDetailSheetProps) {
  useEffect(() => {
    if (!dish && !record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dish, record, onClose]);

  if (!dish && !record) return null;

  const title = dish?.name ?? record?.name ?? '';
  const tags = Array.from(new Set([...(dish?.tags ?? []), ...(record?.tags ?? [])]));
  const allergens = Array.from(
    new Set([...(dish?.allergens ?? []), ...(record?.allergens ?? [])]),
  ).sort((a, b) => a - b);

  const countEntries = record
    ? (Object.entries(record.countByCanteen) as Array<[CanteenId, number]>).sort(
        (a, b) => b[1] - a[1],
      )
    : [];
  const maxCanteenCount = countEntries[0]?.[1] ?? 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] md:items-center md:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-detail-title"
    >
      <div
        className="glass-sheet flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl bg-[#F8FAFC] shadow-2xl dark:bg-[#0F172A] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {dish?.vivendaCode && (
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  Vivenda · {dish.vivendaCode}
                </span>
              )}
              {record?.courses.map((c) => (
                <span
                  key={c}
                  className="rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
                >
                  {COURSE_LABELS[c]}
                </span>
              ))}
            </div>
            <h2
              id="dish-detail-title"
              className="mt-1.5 text-lg font-extrabold leading-snug text-slate-900 dark:text-slate-50"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi scheda piatto"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-slate-600 hover:bg-slate-300/80 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {(tags.length > 0 || dish?.kcal || record?.kcalRange) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {tags.includes('vegano') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Sprout className="h-3.5 w-3.5" /> Vegano
                </span>
              )}
              {tags.includes('vegetariano') && !tags.includes('vegano') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-800 dark:bg-green-950/60 dark:text-green-300">
                  <Sprout className="h-3.5 w-3.5" /> Vegetariano
                </span>
              )}
              {tags.includes('regionale') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  <Tag className="h-3.5 w-3.5" /> Regionale
                </span>
              )}
              {tags.includes('bio') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  BIO
                </span>
              )}
              {tags.includes('surgelato') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                  <Snowflake className="h-3.5 w-3.5" /> Surgelato*
                </span>
              )}
              {(dish?.kcal || record?.kcalRange) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Flame className="h-3.5 w-3.5 text-red-500" />
                  {dish?.kcal
                    ? `${dish.kcal} kcal`
                    : record?.kcalRange
                      ? record.kcalRange.min === record.kcalRange.max
                        ? `${record.kcalRange.min} kcal`
                        : `${record.kcalRange.min}–${record.kcalRange.max} kcal`
                      : ''}
                </span>
              )}
            </div>
          )}

          {/* Come si prepara? Collegamenti diretti a ricetta scritta e video */}
          <div className="glass-card rounded-2xl border border-blue-200/80 bg-blue-50/70 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
            <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              <ChefHat className="h-3.5 w-3.5" /> Come si prepara?
            </h3>
            <p className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-300">
              Vuoi rifarlo a casa? Cerca ingredienti e preparazione:
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <a
                href={buildGoogleRecipeUrl(title)}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-active-blue inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-blue-700"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Cerca ricetta</span>
                <ExternalLink className="h-3 w-3 opacity-80" />
              </a>
              <a
                href={buildYouTubeRecipeUrl(title)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white/90 px-3 py-2 text-xs font-bold text-red-600 shadow-2xs transition hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900/80 dark:text-red-400"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span>Video YouTube</span>
                <ExternalLink className="h-3 w-3 opacity-75" />
              </a>
            </div>
          </div>

          {/* Allergeni */}
          <div className="glass-card rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Allergeni rilevati
            </h3>
            {allergens.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {allergens.map((code) => {
                  const info = ALLERGENS[code];
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onSelectAllergen?.(code)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 hover:border-red-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <span className="font-extrabold text-red-600 dark:text-red-400">
                        {code}
                      </span>
                      <span>{info?.short ?? `Allergene ${code}`}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Nessun codice allergene indicato nella fonte (per i menù Vivenda consultare il personale in mensa).
              </p>
            )}
          </div>

          {/* Disponibilità e presenze nelle mense */}
          {record && (
            <div className="glass-card space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <History className="h-3.5 w-3.5 text-blue-600" /> Dove esce in mensa
                </h3>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  {record.totalCount > 0
                    ? `${record.totalCount} ${record.totalCount === 1 ? 'volta' : 'volte'}`
                    : 'Ciclo Vivenda'}
                </span>
              </div>

              {record.totalCount > 0 && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Prima volta
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      {record.firstSeen.includes('-')
                        ? formatShortItalianDate(record.firstSeen)
                        : record.firstSeen}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Ultima volta
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      {record.lastSeen.includes('-')
                        ? formatShortItalianDate(record.lastSeen)
                        : record.lastSeen}
                    </p>
                  </div>
                </div>
              )}

              {countEntries.length > 0 ? (
                <div className="space-y-1.5 pt-0.5">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Ripartizione per mensa
                  </p>
                  {countEntries.map(([canteenId, count]) => {
                    const meta = CANTEEN_BY_ID[canteenId];
                    const widthPct = Math.max(10, Math.round((count / maxCanteenCount) * 100));
                    return (
                      <div key={canteenId} className="space-y-0.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {meta?.name ?? canteenId}
                          </span>
                          <span className="font-bold text-blue-600 dark:text-blue-400">
                            {count}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Disponibile nelle mense Vivenda (
                  {record.canteens.map((c) => CANTEEN_BY_ID[c]?.name).join(', ')}).
                </p>
              )}

              {record.recentDates.length > 0 && (
                <div className="pt-0.5">
                  <p className="mb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Ultime date in menù
                  </p>
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {record.recentDates.map((occ, idx) => (
                      <div
                        key={`${occ.date}-${occ.canteenId}-${occ.meal}-${idx}`}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-2.5 py-1 text-xs dark:bg-slate-800/50"
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          {formatShortItalianDate(occ.date)} ·{' '}
                          {occ.meal === 'pranzo' ? 'Pranzo' : 'Cena'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400">
                          <MapPin className="h-3 w-3" />
                          {CANTEEN_BY_ID[occ.canteenId]?.shortName ?? occ.canteenId}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {record.variants.length > 1 && (
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Varianti rilevate
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {record.variants.join(' · ')}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
