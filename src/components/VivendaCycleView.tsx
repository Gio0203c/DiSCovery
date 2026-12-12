/**
 * Vista "Vivenda" con palette Blu/Verde/Giallo/Rosso e layout mobile a swipe:
 * mostra la settimana attiva nel ciclo a 4 settimane e permette di consultare
 * giorno per giorno (Lun–Ven) con swipe orizzontale o tap rapido.
 */

import { useMemo, useRef, useState } from 'react';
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
  const [selectedDayIdx, setSelectedDayIdx] = useState(() =>
    romeNow.dayOfWeek >= 1 && romeNow.dayOfWeek <= 5 ? romeNow.dayOfWeek - 1 : 0,
  );

  const dayCarouselRef = useRef<HTMLDivElement | null>(null);
  const programmaticScrollUntilRef = useRef<number>(0);

  const activeWeekNum = selectedWeek ?? currentWeekNumber;

  if (!vivendaCycle) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827]">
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

  const scrollToDay = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, weekData.days.length - 1));
    setSelectedDayIdx(clamped);
    const el = dayCarouselRef.current;
    if (!el) return;
    programmaticScrollUntilRef.current = Date.now() + 400;
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
  };

  const handleDayScroll = () => {
    if (Date.now() < programmaticScrollUntilRef.current) return;
    const el = dayCarouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const nearest = Math.round(el.scrollLeft / el.clientWidth);
    if (nearest !== selectedDayIdx && nearest >= 0 && nearest < weekData.days.length) {
      setSelectedDayIdx(nearest);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Banner compatto rotazione live */}
      <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 p-3.5 text-white shadow-xs">
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-blue-100">
          <span className="inline-flex items-center gap-1.5">
            <CalendarRange className="h-3.5 w-3.5" />
            Vivenda · {vivendaCycle.config.season}
          </span>
          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
            Sett. {currentWeekNumber}/4
          </span>
        </div>
        <p className="mt-1 text-xs text-blue-50">
          Da lunedì <strong>{formatShortItalianDate(nextMondayIso)}</strong> inizia la{' '}
          <strong className="text-amber-300">Settimana {nextWeekNumber}</strong>.
        </p>
      </div>

      {/* Orari compatti delle 2 mense Vivenda */}
      <div className="grid grid-cols-2 gap-2">
        {VIVENDA_CANTEENS.map((c) => (
          <div
            key={c.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between gap-1">
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-50">
                {c.name}
              </h3>
              <a
                href={c.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-blue-600 hover:underline dark:text-blue-400"
              >
                <MapPin className="h-3 w-3" /> Maps
              </a>
            </div>
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Clock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              {c.defaultSchedule[1]?.pranzo?.open}–{c.defaultSchedule[1]?.pranzo?.close}
            </p>
          </div>
        ))}
      </div>

      {/* Selettore settimane I..IV */}
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {([1, 2, 3, 4] as const).map((num) => {
          const active = num === activeWeekNum;
          const isCurrent = num === currentWeekNumber;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setSelectedWeek(num)}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold transition ${
                active
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <span>Sett. {['I', 'II', 'III', 'IV'][num - 1]}</span>
              {isCurrent && (
                <span
                  title="Settimana in corso"
                  className={`h-1.5 w-1.5 rounded-full ${
                    active ? 'bg-amber-300' : 'bg-emerald-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selettore compatto Lun–Ven sincronizzato con swipe su mobile */}
      <div className="grid grid-cols-5 gap-1">
        {weekData.days.map((d, idx) => {
          const active = idx === selectedDayIdx;
          return (
            <button
              key={d.dayOfWeek}
              type="button"
              onClick={() => scrollToDay(idx)}
              className={`flex items-center justify-center gap-1 rounded-xl border py-1.5 text-xs font-bold transition ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200'
              }`}
            >
              <span>{d.dayName.slice(0, 3)}</span>
              {d.vegetarianDay && (
                <Sprout
                  className={`h-3 w-3 ${
                    active ? 'text-emerald-200' : 'text-emerald-600'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Carosello swipeable dei 5 giorni */}
      <div
        ref={dayCarouselRef}
        onScroll={handleDayScroll}
        className="snap-carousel no-scrollbar flex items-start overflow-x-auto"
      >
        {weekData.days.map((day) => {
          const sections: Array<[string, string, VivendaDishSeed[]]> = [
            ['Primi', 'bg-blue-500', day.primi],
            ['Secondi', 'bg-red-500', day.secondi],
            ['Contorni', 'bg-emerald-500', day.contorni],
          ];
          return (
            <div key={day.dayOfWeek} className="w-full shrink-0 snap-center px-0.5">
              <article className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111827]">
                <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                    {day.dayName} · Settimana {['I', 'II', 'III', 'IV'][weekData.weekNumber - 1]}
                  </h3>
                  {day.vegetarianDay && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <Sprout className="h-3 w-3" /> Veg Day
                    </span>
                  )}
                </div>

                <div className="space-y-2.5">
                  {sections.map(([label, dotColor, list]) => (
                    <div key={label}>
                      <h4 className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                        {label}
                      </h4>
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {list.map((seed, idx) => (
                          <li key={`${label}-${seed.name}-${idx}`}>
                            <button
                              type="button"
                              onClick={() => handleDishClick(seed, day.vegetarianDay)}
                              className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 text-left text-[13px] font-semibold text-slate-800 transition hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
                            >
                              <span className="flex items-center gap-1.5">
                                {seed.code && (
                                  <span className="inline-flex h-4 min-w-5 items-center justify-center rounded bg-blue-50 px-1 text-[9px] font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                                    {seed.code}
                                  </span>
                                )}
                                <span>{seed.name}</span>
                              </span>
                              {seed.frozen && (
                                <span
                                  title="Può contenere prodotti surgelati"
                                  className="inline-flex shrink-0 items-center gap-0.5 rounded bg-blue-50 px-1 py-0.5 text-[9px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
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
            </div>
          );
        })}
      </div>

      {/* Legenda compatta */}
      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
        <p>{vivendaCycle.dataset.note}</p>
      </div>
    </div>
  );
}
