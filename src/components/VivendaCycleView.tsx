/**
 * Vista "Vivenda" ultra-compatta a schermata singola su smartphone:
 * banner settimana attiva + orari compatti + selettore settimane I–IV +
 * selettore giorni Lun–Ven con swipe orizzontale e icona Info `(i)` sui piatti.
 */

import { useMemo, useRef, useState } from 'react';
import { CalendarRange, Clock, Info, MapPin, Sprout } from 'lucide-react';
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
    <div className="space-y-2">
      {/* Banner compatto rotazione live */}
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 px-3.5 py-2 text-white shadow-xs">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold">
            <CalendarRange className="h-3.5 w-3.5" />
            Vivenda · Sett. {currentWeekNumber}/4
          </p>
          <p className="truncate text-[11px] text-blue-100">
            Da lun {formatShortItalianDate(nextMondayIso)}: <strong className="text-amber-300">Sett. {nextWeekNumber}</strong>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[10px] font-bold">
          {VIVENDA_CANTEENS.map((c) => (
            <a
              key={c.id}
              href={c.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`${c.name} · ${c.defaultHoursSummary}`}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-white hover:bg-white/25"
            >
              <MapPin className="h-3 w-3 text-amber-300" />
              <span>{c.shortName}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Orari compatti su una riga */}
      <div className="flex items-center justify-between px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
        {VIVENDA_CANTEENS.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            {c.shortName}: {c.defaultSchedule[1]?.pranzo?.open}–{c.defaultSchedule[1]?.pranzo?.close}
          </span>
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
              <article className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                    {day.dayName} · Sett. {['I', 'II', 'III', 'IV'][weekData.weekNumber - 1]}
                  </h3>
                  {day.vegetarianDay && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <Sprout className="h-3 w-3" /> Veg Day
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {sections.map(([label, dotColor, list]) => (
                    <div key={label}>
                      <h4 className="mb-0.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                        {label}
                      </h4>
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {list.map((seed, idx) => (
                          <li key={`${label}-${seed.name}-${idx}`}>
                            <button
                              type="button"
                              onClick={() => handleDishClick(seed, day.vegetarianDay)}
                              className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left text-[13px] font-medium text-slate-800 transition hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
                            >
                              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                                {seed.code && (
                                  <span className="inline-flex h-4 min-w-5 shrink-0 items-center justify-center rounded bg-blue-50 px-1 text-[9px] font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                                    {seed.code}
                                  </span>
                                )}
                                <span className="truncate">{seed.name}</span>
                              </span>
                              <Info
                                aria-hidden="true"
                                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                              />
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
