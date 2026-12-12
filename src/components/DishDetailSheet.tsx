/**
 * Scheda di dettaglio del singolo piatto: mostra tag dietetici, calorie, allergeni cliccabili
 * e le statistiche ricavate dal database storico (`dishes-db.json`), tra cui frequenza per mensa
 * ed elenco delle ultime apparizioni.
 */

import { useEffect } from 'react';
import { Calendar, Flame, History, MapPin, Snowflake, Sprout, Tag, X } from 'lucide-react';
import { ALLERGENS, CANTEEN_BY_ID, COURSE_LABELS } from '../lib/canteens';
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] md:items-center md:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-detail-title"
    >
      <div
        className="flex max-h-[86dvh] w-full max-w-lg flex-col rounded-t-3xl bg-[#FAF8F5] shadow-2xl dark:bg-[#1A1816] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4 dark:border-stone-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {dish?.vivendaCode && (
                <span className="rounded-md bg-stone-200 px-1.5 py-0.5 text-[10px] font-bold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  Vivenda · {dish.vivendaCode}
                </span>
              )}
              {record?.courses.map((c) => (
                <span
                  key={c}
                  className="rounded-md bg-stone-200/70 px-2 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                >
                  {COURSE_LABELS[c]}
                </span>
              ))}
            </div>
            <h2
              id="dish-detail-title"
              className="mt-1.5 text-lg font-extrabold leading-snug text-stone-900 dark:text-stone-50"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi scheda piatto"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-200/70 text-stone-600 hover:bg-stone-300/70 dark:bg-stone-800 dark:text-stone-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {/* Tags & Kcal */}
          {(tags.length > 0 || dish?.kcal || record?.kcalRange) && (
            <div className="flex flex-wrap items-center gap-2">
              {tags.includes('vegano') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Sprout className="h-3.5 w-3.5" /> Vegano
                </span>
              )}
              {tags.includes('vegetariano') && !tags.includes('vegano') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800 dark:bg-green-950/60 dark:text-green-300">
                  <Sprout className="h-3.5 w-3.5" /> Vegetariano
                </span>
              )}
              {tags.includes('regionale') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  <Tag className="h-3.5 w-3.5" /> Regionale
                </span>
              )}
              {tags.includes('bio') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-lime-100 px-2.5 py-1 text-xs font-semibold text-lime-800 dark:bg-lime-950/60 dark:text-lime-300">
                  BIO
                </span>
              )}
              {tags.includes('surgelato') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                  <Snowflake className="h-3.5 w-3.5" /> Può contenere surgelati
                </span>
              )}
              {(dish?.kcal || record?.kcalRange) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-200/80 px-2.5 py-1 text-xs font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-200">
                  <Flame className="h-3.5 w-3.5 text-[#D94E28]" />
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

          {/* Allergens */}
          <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#221F1C]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 hover:border-[#D94E28] dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200"
                    >
                      <span className="font-bold text-[#D94E28] dark:text-[#FF8A65]">
                        {code}
                      </span>
                      <span>{info?.short ?? `Allergene ${code}`}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
                Nessun codice allergene indicato nella fonte (per i menù Vivenda consultare il personale in mensa).
              </p>
            )}
          </div>

          {/* Historical DB Stats */}
          {record && (
            <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#221F1C]">
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  <History className="h-3.5 w-3.5" /> Storico nel Database
                </h3>
                <span className="rounded-full bg-[#D94E28]/12 px-2.5 py-0.5 text-xs font-bold text-[#C23E1B] dark:bg-[#D94E28]/20 dark:text-[#FF8A65]">
                  {record.totalCount > 0
                    ? `${record.totalCount} ${record.totalCount === 1 ? 'volta' : 'volte'}`
                    : 'Nel ciclo Vivenda'}
                </span>
              </div>

              {record.totalCount > 0 && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-800/60">
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      Prima volta vista
                    </span>
                    <p className="mt-0.5 font-semibold text-stone-800 dark:text-stone-100">
                      {record.firstSeen.includes('-')
                        ? formatShortItalianDate(record.firstSeen)
                        : record.firstSeen}
                    </p>
                  </div>
                  <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-800/60">
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      Ultima apparizione
                    </span>
                    <p className="mt-0.5 font-semibold text-stone-800 dark:text-stone-100">
                      {record.lastSeen.includes('-')
                        ? formatShortItalianDate(record.lastSeen)
                        : record.lastSeen}
                    </p>
                  </div>
                </div>
              )}

              {countEntries.length > 0 ? (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Ripartizione per mensa
                  </p>
                  {countEntries.map(([canteenId, count]) => {
                    const meta = CANTEEN_BY_ID[canteenId];
                    const widthPct = Math.max(10, Math.round((count / maxCanteenCount) * 100));
                    return (
                      <div key={canteenId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-stone-700 dark:text-stone-200">
                            {meta?.name ?? canteenId}
                          </span>
                          <span className="font-semibold text-stone-500 dark:text-stone-400">
                            {count}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                          <div
                            className="h-full rounded-full bg-[#D94E28]"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Disponibile nelle mense Vivenda ({record.canteens.map((c) => CANTEEN_BY_ID[c]?.name).join(', ')}) nelle rispettive settimane del ciclo invernale.
                </p>
              )}

              {record.recentDates.length > 0 && (
                <div className="pt-1">
                  <p className="mb-1.5 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Ultime uscite registrate
                  </p>
                  <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                    {record.recentDates.map((occ, idx) => (
                      <div
                        key={`${occ.date}-${occ.canteenId}-${occ.meal}-${idx}`}
                        className="flex items-center justify-between rounded-xl bg-stone-50 px-2.5 py-1.5 text-xs dark:bg-stone-800/50"
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium text-stone-800 dark:text-stone-200">
                          <Calendar className="h-3 w-3 text-stone-400" />
                          {formatShortItalianDate(occ.date)}
                          <span className="text-stone-400">·</span>
                          {occ.meal === 'pranzo' ? 'Pranzo' : 'Cena'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-stone-600 dark:text-stone-300">
                          <MapPin className="h-3 w-3 text-[#D94E28]" />
                          {CANTEEN_BY_ID[occ.canteenId]?.shortName ?? occ.canteenId}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {record.variants.length > 1 && (
                <div className="pt-1">
                  <p className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Varianti rilevate
                  </p>
                  <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-300">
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
