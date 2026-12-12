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
  Heart,
  History,
  Leaf,
  MapPin,
  PlayCircle,
  Search,
  Snowflake,
  Sprout,
  Tag,
  X,
} from 'lucide-react';
import { ALLERGENS, CANTEEN_BY_ID, COURSE_LABELS } from '../lib/canteens';
import { normalizeDishKey } from '../lib/dish-db';
import { buildGoogleRecipeUrl, buildYouTubeRecipeUrl } from '../lib/recipes';
import { formatShortItalianDateWithYear } from '../lib/time';
import type { CanteenId, DieteticSheet, Dish, DishRecord } from '../lib/types';

interface DishDetailSheetProps {
  dish: Dish | null;
  record: DishRecord | null;
  dieteticSheet?: DieteticSheet | null;
  isFavoriteDish?: boolean;
  onToggleFavoriteDish?: (label: string) => void;
  onClose: () => void;
  onSelectAllergen?: (code: number) => void;
}

export function DishDetailSheet({
  dish,
  record,
  dieteticSheet,
  isFavoriteDish = false,
  onToggleFavoriteDish,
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
    new Set([
      ...(dish?.allergens ?? []),
      ...(record?.allergens ?? []),
      ...(dieteticSheet?.allergens ?? []),
    ]),
  ).sort((a, b) => a - b);
  const displayKcal = dish?.kcal ?? dieteticSheet?.nutrition.kcal;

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
          <div className="flex shrink-0 items-center gap-1.5">
            {onToggleFavoriteDish && title && (
              <button
                type="button"
                onClick={() => onToggleFavoriteDish(title)}
                aria-label={
                  isFavoriteDish
                    ? `Rimuovi ${title} dai piatti del cuore`
                    : `Salva ${title} tra i piatti del cuore`
                }
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                  isFavoriteDish
                    ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'border-slate-200 bg-white text-slate-500 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${isFavoriteDish ? 'fill-current' : ''}`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi scheda piatto"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200/80 text-slate-600 hover:bg-slate-300/80 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {(tags.length > 0 || displayKcal || record?.kcalRange) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {tags.includes('vegano') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-0.5 text-xs font-extrabold text-white dark:bg-teal-500 dark:text-slate-950">
                  <Sprout className="h-3.5 w-3.5" /> Vegano
                </span>
              )}
              {tags.includes('vegetariano') && !tags.includes('vegano') && (
                <span className="inline-flex items-center gap-1 rounded-full border border-lime-400/90 bg-lime-100/90 px-2.5 py-0.5 text-xs font-extrabold text-lime-900 dark:border-lime-700 dark:bg-lime-950/60 dark:text-lime-200">
                  <Leaf className="h-3.5 w-3.5" /> Vegetariano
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
              {(displayKcal || record?.kcalRange) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Flame className="h-3.5 w-3.5 text-red-500" />
                  {displayKcal
                    ? `${displayKcal} kcal`
                    : record?.kcalRange
                      ? record.kcalRange.min === record.kcalRange.max
                        ? `${record.kcalRange.min} kcal`
                        : `${record.kcalRange.min}–${record.kcalRange.max} kcal`
                      : ''}
                </span>
              )}
            </div>
          )}

          {/* Come si prepara? Ingredienti ufficiali Vivenda (quando presenti) + ricerca ricetta */}
          <div className="glass-card rounded-2xl border border-blue-200/80 bg-blue-50/70 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
            <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              <ChefHat className="h-3.5 w-3.5" /> Come si prepara?
            </h3>

            {dieteticSheet && dieteticSheet.ingredients.length > 0 && (
              <div className="mt-2 rounded-xl border border-blue-200/70 bg-white/85 p-2.5 dark:border-blue-900/50 dark:bg-slate-900/70">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  <span>Ingredienti ufficiali Vivenda</span>
                  <span className="rounded-md bg-blue-100/80 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                    Porzione cotta {dieteticSheet.cookedWeightG} g
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-x-3 gap-y-1 text-xs sm:grid-cols-2">
                  {dieteticSheet.ingredients.map((ing, idx) => (
                    <div
                      key={`${ing.name}-${idx}`}
                      className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-0.5 last:border-b-0 dark:border-slate-800/70"
                    >
                      <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">
                        {ing.name}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {ing.grams} g
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-2 text-xs leading-snug text-slate-600 dark:text-slate-300">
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

          {/* Valori nutrizionali dalle tabelle dietetiche ufficiali di Castro Laurenziano */}
          {dieteticSheet && (
            <div className="glass-card space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Flame className="h-3.5 w-3.5 text-amber-500" /> Valori nutrizionali · Castro
                  Laurenziano
                </h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {dieteticSheet.nutrition.kcal} kcal
                </span>
              </div>

              {normalizeDishKey(dieteticSheet.name) !== normalizeDishKey(title) && (
                <p className="text-[11px] font-medium text-blue-700 dark:text-blue-300">
                  Rif. scheda Vivenda: <strong>{dieteticSheet.name}</strong>
                </p>
              )}

              <div className="space-y-1.5">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="bg-blue-500"
                    style={{ width: `${Math.max(0, dieteticSheet.nutrition.proteinPct)}%` }}
                    title={`Proteine ${dieteticSheet.nutrition.proteinPct}%`}
                  />
                  <div
                    className="bg-amber-400"
                    style={{ width: `${Math.max(0, dieteticSheet.nutrition.carbsPct)}%` }}
                    title={`Carboidrati ${dieteticSheet.nutrition.carbsPct}%`}
                  />
                  <div
                    className="bg-rose-500"
                    style={{ width: `${Math.max(0, dieteticSheet.nutrition.fatPct)}%` }}
                    title={`Grassi ${dieteticSheet.nutrition.fatPct}%`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                  <div className="rounded-xl bg-blue-50/80 px-2 py-1.5 dark:bg-blue-950/35">
                    <span className="block text-[10px] font-bold text-blue-700 dark:text-blue-300">
                      Proteine
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-slate-100">
                      {dieteticSheet.nutrition.proteinG} g
                    </span>
                    <span className="ml-1 text-[10px] text-slate-500 dark:text-slate-400">
                      ({dieteticSheet.nutrition.proteinPct}%)
                    </span>
                  </div>
                  <div className="rounded-xl bg-amber-50/80 px-2 py-1.5 dark:bg-amber-950/35">
                    <span className="block text-[10px] font-bold text-amber-800 dark:text-amber-300">
                      Carboidrati
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-slate-100">
                      {dieteticSheet.nutrition.carbsG} g
                    </span>
                    <span className="ml-1 text-[10px] text-slate-500 dark:text-slate-400">
                      ({dieteticSheet.nutrition.carbsPct}%)
                    </span>
                  </div>
                  <div className="rounded-xl bg-rose-50/80 px-2 py-1.5 dark:bg-rose-950/35">
                    <span className="block text-[10px] font-bold text-rose-700 dark:text-rose-300">
                      Grassi
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-slate-100">
                      {dieteticSheet.nutrition.fatG} g
                    </span>
                    <span className="ml-1 text-[10px] text-slate-500 dark:text-slate-400">
                      ({dieteticSheet.nutrition.fatPct}%)
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-3">
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/50">
                  <span className="text-slate-500 dark:text-slate-400">Saturi</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {dieteticSheet.nutrition.saturatedFatG} g
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/50">
                  <span className="text-slate-500 dark:text-slate-400">Zuccheri</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {dieteticSheet.nutrition.sugarsG} g
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/50">
                  <span className="text-slate-500 dark:text-slate-400">Fibre</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {dieteticSheet.nutrition.fiberG} g
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/50">
                  <span className="text-slate-500 dark:text-slate-400">Sodio</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {dieteticSheet.nutrition.sodiumMg} mg
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/50">
                  <span className="text-slate-500 dark:text-slate-400">Calcio</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {dieteticSheet.nutrition.calciumMg} mg
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/50">
                  <span className="text-slate-500 dark:text-slate-400">Ferro</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {dieteticSheet.nutrition.ironMg} mg
                  </span>
                </div>
              </div>
            </div>
          )}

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
                {dieteticSheet
                  ? 'Nessuno dei 14 allergeni principali rilevato nella scheda dietetica ufficiale.'
                  : 'Nessun codice allergene indicato nella fonte (per i menù Vivenda consultare il personale in mensa).'}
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
                        ? formatShortItalianDateWithYear(record.firstSeen)
                        : record.firstSeen}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Ultima volta
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      {record.lastSeen.includes('-')
                        ? formatShortItalianDateWithYear(record.lastSeen)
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
                          {formatShortItalianDateWithYear(occ.date)} ·{' '}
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
