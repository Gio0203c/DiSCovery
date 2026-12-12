/**
 * Vista "Vivenda" ultra-compatta a schermata singola su smartphone:
 * banner settimana attiva + orari compatti + selettore settimane I–IV +
 * selettore giorni Lun–Ven con swipe orizzontale e icona Info `(i)` sui piatti.
 */

import { useMemo, useRef, useState } from 'react';
import { CalendarRange, Clock, Info, MapPin, Salad, Soup, Sprout, Utensils } from 'lucide-react';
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
    <div className="space-y-3">
      {/* Banner rotazione live */}
      <div className="glass-active-blue flex items-center justify-between gap-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-3 text-white shadow-xs">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-sm font-extrabold">
            <CalendarRange className="h-4 w-4" />
            Vivenda · Settimana {currentWeekNumber}/4
          </p>
          <p className="mt-0.5 text-xs text-blue-100">
            Da lun {formatShortItalianDate(nextMondayIso)}: <strong className="text-amber-300">Sett. {nextWeekNumber}</strong>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold">
          {VIVENDA_CANTEENS.map((c) => (
            <a
              key={c.id}
              href={c.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`${c.name} · ${c.defaultHoursSummary}`}
              className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-white hover:bg-white/25"
            >
              <MapPin className="h-3.5 w-3.5 text-amber-300" />
              <span>{c.shortName}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Orari compatti su una riga */}
      <div className="flex items-center justify-between px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
        {VIVENDA_CANTEENS.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            {c.shortName}: {c.defaultSchedule[1]?.pranzo?.open}–{c.defaultSchedule[1]?.pranzo?.close}
          </span>
        ))}
      </div>

      {/* Selettore settimane I..IV */}
      <div className="glass-control grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {([1, 2, 3, 4] as const).map((num) => {
          const active = num === activeWeekNum;
          const isCurrent = num === currentWeekNumber;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setSelectedWeek(num)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] font-bold transition ${
                active
                  ? 'glass-active-blue bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <span>Sett. {['I', 'II', 'III', 'IV'][num - 1]}</span>
              {isCurrent && (
                <span
                  title="Settimana in corso"
                  className={`h-2 w-2 rounded-full ${
                    active ? 'bg-amber-300' : 'bg-emerald-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selettore compatto Lun–Ven sincronizzato con swipe su mobile */}
      <div className="grid grid-cols-5 gap-1.5">
        {weekData.days.map((d, idx) => {
          const active = idx === selectedDayIdx;
          return (
            <button
              key={d.dayOfWeek}
              type="button"
              onClick={() => scrollToDay(idx)}
              className={`flex items-center justify-center gap-1 rounded-2xl border py-2 text-[13px] font-bold transition ${
                active
                  ? 'glass-active-blue border-blue-600 bg-blue-600 text-white'
                  : 'glass-control border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200'
              }`}
            >
              <span>{d.dayName.slice(0, 3)}</span>
              {d.vegetarianDay && (
                <Sprout
                  className={`h-3.5 w-3.5 ${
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
          const sections: Array<{
            label: string;
            icon: typeof Soup;
            podClass: string;
            headerClass: string;
            countClass: string;
            list: VivendaDishSeed[];
          }> = [
            {
              label: 'Primi',
              icon: Soup,
              podClass: 'course-pod-blue bg-blue-50/85 dark:bg-blue-950/35',
              headerClass: 'text-blue-700 dark:text-blue-300',
              countClass: 'bg-blue-600/12 text-blue-700 dark:bg-blue-400/20 dark:text-blue-200',
              list: day.primi,
            },
            {
              label: 'Secondi',
              icon: Utensils,
              podClass: 'course-pod-red bg-rose-50/85 dark:bg-rose-950/30',
              headerClass: 'text-red-700 dark:text-red-300',
              countClass: 'bg-red-600/12 text-red-700 dark:bg-red-400/20 dark:text-red-200',
              list: day.secondi,
            },
            {
              label: 'Contorni',
              icon: Salad,
              podClass: 'course-pod-green bg-emerald-50/85 dark:bg-emerald-950/30',
              headerClass: 'text-emerald-700 dark:text-emerald-300',
              countClass:
                'bg-emerald-600/12 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200',
              list: day.contorni,
            },
          ];
          return (
            <div key={day.dayOfWeek} className="w-full shrink-0 snap-center px-0.5">
              <article className="glass-card rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
                <div className="mb-3 flex items-center justify-between px-0.5">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                    {day.dayName} · Sett. {['I', 'II', 'III', 'IV'][weekData.weekNumber - 1]}
                  </h3>
                  {day.vegetarianDay && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <Sprout className="h-3.5 w-3.5" /> Veg Day
                    </span>
                  )}
                </div>

                <div className="space-y-2.5">
                  {sections.map((sec) => {
                    const SectionIcon = sec.icon;
                    return (
                      <section
                        key={sec.label}
                        className={`course-pod rounded-2xl p-2 ${sec.podClass}`}
                      >
                        <div className="mb-1.5 flex items-center justify-between px-1.5">
                          <h4
                            className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${sec.headerClass}`}
                          >
                            <SectionIcon className="h-3.5 w-3.5" aria-hidden="true" />
                            {sec.label}
                          </h4>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${sec.countClass}`}
                          >
                            {sec.list.length}
                          </span>
                        </div>
                        <ul className="course-inner-plate space-y-0.5 rounded-xl px-1.5 py-1">
                          {sec.list.map((seed, idx) => (
                            <li key={`${sec.label}-${seed.name}-${idx}`}>
                              <button
                                type="button"
                                onClick={() => handleDishClick(seed, day.vegetarianDay)}
                                className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-[15px] font-medium leading-snug text-slate-800 transition hover:bg-slate-100/70 dark:text-slate-100 dark:hover:bg-slate-800/60"
                              >
                                <span className="flex min-w-0 flex-1 items-center gap-2">
                                  {seed.code && (
                                    <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-blue-100/80 px-1.5 py-0.5 text-[11px] font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                                      {seed.code}
                                    </span>
                                  )}
                                  <span>{seed.name}</span>
                                </span>
                                <Info
                                  aria-hidden="true"
                                  className="h-4 w-4 shrink-0 text-slate-400"
                                />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              </article>
            </div>
          );
        })}
      </div>

      {/* Legenda */}
      <div className="glass-control flex items-start gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
        <p>{vivendaCycle.dataset.note}</p>
      </div>
    </div>
  );
}
