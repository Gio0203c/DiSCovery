/**
 * Vista "Vivenda": riepiloga la rotazione ciclica a 4 settimane delle mense Vivenda
 * (Castro Laurenziano 11:45–15:00 e Roma Tre 12:00–15:00), indicando automaticamente
 * la settimana attiva e quella in partenza il lunedì successivo nel fuso `Europe/Rome`.
 */

import { useMemo, useState } from 'react';
import { CalendarRange, Clock, Info, MapPin, Snowflake, Sprout } from 'lucide-react';
import { VIVENDA_CANTEENS } from '../lib/canteens';
import { normalizeDishKey } from '../lib/dish-db';
import {
  addDaysToIso,
  formatShortItalianDate,
  getMondayOfDate,
  type RomeNowParts,
} from '../lib/time';
import type { Dish, VivendaCyclePayload, VivendaDishSeed } from '../lib/types';
import { getVivendaWeekNumber } from '../lib/vivenda';

interface VivendaCycleViewProps {
  vivendaCycle: VivendaCyclePayload | null;
  romeNow: RomeNowParts;
  onOpenDish: (dish: Dish) => void;
}

export function VivendaCycleView({
  vivendaCycle,
  romeNow,
  onOpenDish,
}: VivendaCycleViewProps) {
  const currentWeekNumber = useMemo(() => {
    if (!vivendaCycle) return 2;
    return getVivendaWeekNumber(romeNow.isoDate, vivendaCycle.config);
  }, [vivendaCycle, romeNow.isoDate]);

  const nextMondayIso = useMemo(() => {
    const thisMonday = getMondayOfDate(romeNow.isoDate);
    return addDaysToIso(thisMonday, 7);
  }, [romeNow.isoDate]);

  const nextWeekNumber = useMemo(() => {
    if (!vivendaCycle) return 3;
    return getVivendaWeekNumber(nextMondayIso, vivendaCycle.config);
  }, [vivendaCycle, nextMondayIso]);

  const [selectedWeek, setSelectedWeek] = useState<1 | 2 | 3 | 4 | null>(null);
  const activeWeekNum = selectedWeek ?? currentWeekNumber;

  if (!vivendaCycle) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-[#1C1A18]">
        Ciclo Vivenda non caricato.
      </div>
    );
  }

  const weekData =
    vivendaCycle.dataset.weeks.find((w) => w.weekNumber === activeWeekNum) ??
    vivendaCycle.dataset.weeks[0];

  const handleDishClick = (seed: VivendaDishSeed, vegetarianDay: boolean) => {
    const tags: Dish['tags'] = [...(seed.tags ?? [])];
    if (vegetarianDay && !tags.includes('vegetariano')) tags.push('vegetariano');
    if (seed.frozen && !tags.includes('surgelato')) tags.push('surgelato');

    onOpenDish({
      name: seed.name,
      normalizedKey: normalizeDishKey(seed.name),
      tags,
      allergens: [],
      ...(seed.code ? { vivendaCode: seed.code } : {}),
    });
  };

  return (
    <div className="space-y-4">
      {/* Live rotation banner */}
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 to-indigo-800 p-5 text-white shadow-sm">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-100">
          <CalendarRange className="h-4 w-4" />
          Menù Ciclico Vivenda · {vivendaCycle.config.season}
        </div>
        <h2 className="mt-1.5 text-xl font-extrabold">
          Settimana {currentWeekNumber} di 4 in corso
        </h2>
        <p className="mt-1 text-xs text-indigo-100">
          Dal prossimo lunedì ({formatShortItalianDate(nextMondayIso)}) inizierà la{' '}
          <strong className="text-white">Settimana {nextWeekNumber}</strong>.
        </p>
      </div>

      {/* Vivenda Canteens Info */}
      <div className="grid gap-3 sm:grid-cols-2">
        {VIVENDA_CANTEENS.map((c) => (
          <div
            key={c.id}
            className="flex items-start justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#1C1A18]"
          >
            <div>
              <h3 className="text-sm font-extrabold text-stone-900 dark:text-stone-50">
                {c.name}
              </h3>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                {c.address}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-stone-700 dark:text-stone-200">
                <Clock className="h-3.5 w-3.5 text-[#D94E28]" />
                {c.defaultHoursSummary}
              </p>
            </div>
            <a
              href={c.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:text-[#D94E28] dark:bg-stone-800 dark:text-stone-200"
            >
              <MapPin className="h-3.5 w-3.5" /> Maps
            </a>
          </div>
        ))}
      </div>

      {/* Week switcher */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-stone-200 bg-stone-100/80 p-1 dark:border-stone-800 dark:bg-[#181614]">
        {([1, 2, 3, 4] as const).map((num) => {
          const active = num === activeWeekNum;
          const isCurrent = num === currentWeekNumber;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setSelectedWeek(num)}
              className={`flex flex-col items-center justify-center rounded-xl py-2 text-xs font-bold transition ${
                active
                  ? 'bg-white text-stone-900 shadow-xs dark:bg-[#262320] dark:text-stone-50'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
              }`}
            >
              <span>Sett. {['I', 'II', 'III', 'IV'][num - 1]}</span>
              {isCurrent && (
                <span className="mt-0.5 rounded-full bg-indigo-100 px-1.5 text-[9px] font-extrabold text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300">
                  Attuale
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 5 Days */}
      <div className="grid gap-4 lg:grid-cols-2">
        {weekData.days.map((day) => {
          const sections: Array<[string, VivendaDishSeed[]]> = [
            ['Primi', day.primi],
            ['Secondi', day.secondi],
            ['Contorni', day.contorni],
          ];
          return (
            <article
              key={day.dayOfWeek}
              className="rounded-3xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#1C1A18]"
            >
              <div className="mb-3 flex items-center justify-between border-b border-stone-100 pb-2.5 dark:border-stone-800">
                <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-50">
                  {day.dayName}
                </h3>
                {day.vegetarianDay && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <Sprout className="h-3 w-3" /> Giornata Vegetariana
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {sections.map(([label, list]) => (
                  <div key={label}>
                    <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">
                      {label}
                    </h4>
                    <ul className="space-y-1">
                      {list.map((seed, idx) => (
                        <li key={`${label}-${seed.name}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => handleDishClick(seed, day.vegetarianDay)}
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1 text-left text-sm font-medium text-stone-800 transition hover:bg-stone-50 dark:text-stone-100 dark:hover:bg-stone-800/60"
                          >
                            <span className="flex items-center gap-2">
                              {seed.code && (
                                <span className="inline-flex h-5 min-w-6 items-center justify-center rounded-md bg-stone-100 px-1 text-[10px] font-extrabold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                                  {seed.code}
                                </span>
                              )}
                              <span>{seed.name}</span>
                            </span>
                            {seed.frozen && (
                              <span
                                title="Può contenere prodotti surgelati"
                                className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                              >
                                <Snowflake className="h-2.5 w-2.5" />*
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-start gap-2 rounded-2xl border border-stone-200 bg-white/80 p-3.5 text-xs text-stone-600 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D94E28]" />
        <p>{vivendaCycle.dataset.note}</p>
      </div>
    </div>
  );
}
