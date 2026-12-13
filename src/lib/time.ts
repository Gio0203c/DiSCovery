/**
 * Utility pure per date, settimane ISO, formattazione italiana e calcolo dello stato live
 * delle mense sempre nel fuso orario di Roma (`Europe/Rome`), indipendentemente dal browser.
 */

import type { CanteenWeekMenu, DayMenu, MealType, TimeWindow } from './types';

export const ROME_TIMEZONE = 'Europe/Rome';

/** Componenti di data e ora correnti scomposti nel fuso di Roma. */
export interface RomeNowParts {
  isoDate: string;
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  totalMinutes: number;
  dayOfWeek: number; // 1 = Lunedì .. 7 = Domenica
}

const WEEKDAY_MAP: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const ITALIAN_MONTHS_SHORT = [
  'gen',
  'feb',
  'mar',
  'apr',
  'mag',
  'giu',
  'lug',
  'ago',
  'set',
  'ott',
  'nov',
  'dic',
];

const ITALIAN_MONTHS_LONG = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

const ITALIAN_WEEKDAYS = [
  'Lunedì',
  'Martedì',
  'Mercoledì',
  'Giovedì',
  'Venerdì',
  'Sabato',
  'Domenica',
];

/**
 * Estrae data e ora correnti nel fuso `Europe/Rome` usando `Intl.DateTimeFormat`.
 * L'opzione `hourCycle: 'h23'` evita l'output "24" a mezzanotte in alcune versioni di ICU.
 */
export function getRomeNowParts(date: Date = new Date()): RomeNowParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: ROME_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const byType: Record<string, string> = {};
  for (const part of parts) {
    byType[part.type] = part.value;
  }

  const year = Number(byType.year);
  const month = Number(byType.month);
  const day = Number(byType.day);
  const hours = Number(byType.hour) % 24;
  const minutes = Number(byType.minute);
  const dayOfWeek = WEEKDAY_MAP[byType.weekday] ?? 1;

  const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    isoDate,
    year,
    month,
    day,
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
    dayOfWeek,
  };
}

/** Converte una stringa `YYYY-MM-DD` in un `Date` ancorato a UTC 00:00 (sicuro per DST). */
export function parseIsoDateUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Formatta un `Date` UTC in stringa `YYYY-MM-DD`. */
export function formatUtcIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Somma o sottrae giorni a una data `YYYY-MM-DD` operando in UTC puro. */
export function addDaysToIso(isoDate: string, days: number): string {
  const dt = parseIsoDateUtc(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUtcIsoDate(dt);
}

/** Restituisce il numero ISO del giorno della settimana (1=Lunedì .. 7=Domenica). */
export function getDayOfWeekFromIso(isoDate: string): number {
  const day = parseIsoDateUtc(isoDate).getUTCDay();
  return day === 0 ? 7 : day; // 1=Lun .. 7=Dom
}

/** Restituisce la data del lunedì della settimana a cui appartiene `isoDate`. */
export function getMondayOfDate(isoDate: string): string {
  const dow = getDayOfWeekFromIso(isoDate);
  return addDaysToIso(isoDate, -(dow - 1));
}

/** Calcola l'identificativo ISO 8601 della settimana (es. `2026-W50`) spostandosi sul giovedì di riferimento. */
export function getIsoWeekId(isoDate: string): string {
  const d = parseIsoDateUtc(isoDate);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** Formatta una data ISO in forma breve italiana (es. `12 dic`). */
export function formatShortItalianDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${d} ${ITALIAN_MONTHS_SHORT[m - 1] ?? ''}`.trim();
}

/** Formatta una data ISO in forma breve italiana includendo l'anno (es. `12 dic 2026`). */
export function formatShortItalianDateWithYear(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${ITALIAN_MONTHS_SHORT[m - 1] ?? ''} ${y}`.trim();
}

/** Formatta una data ISO per esteso in italiano (es. `Sabato 12 Dicembre 2026`). */
export function formatLongItalianDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dow = getDayOfWeekFromIso(isoDate);
  const weekday = ITALIAN_WEEKDAYS[dow - 1] ?? '';
  const monthName = ITALIAN_MONTHS_LONG[m - 1] ?? '';
  return `${weekday} ${d} ${monthName} ${y}`;
}

/** Formatta una data ISO come giorno/mese compatto (es. `12/12`). */
export function formatDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** Formatta l'intervallo lunedì–domenica in forma leggibile senza codici ISO (es. `14–20 dic` o `28 dic – 3 gen`). */
export function formatWeekDateRange(mondayDate: string, sundayDate: string): string {
  const [y1, m1, d1] = mondayDate.split('-').map(Number);
  const [y2, m2, d2] = sundayDate.split('-').map(Number);
  const month1 = ITALIAN_MONTHS_SHORT[m1 - 1] ?? '';
  const month2 = ITALIAN_MONTHS_SHORT[m2 - 1] ?? '';
  if (y1 === y2 && m1 === m2) {
    return `${d1}–${d2} ${month1}`.trim();
  }
  return `${d1} ${month1} – ${d2} ${month2}`.trim();
}

/** Restituisce una stringa relativa leggibile rispetto all'ultimo aggiornamento (es. `5 min fa`). */
export function formatRelativeSyncTime(isoTimestamp: string, now: Date = new Date()): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;

  const diffMin = Math.round((now.getTime() - parsed.getTime()) / 60000);
  if (diffMin < 1) return 'adesso';
  if (diffMin < 60) return `${diffMin} min fa`;

  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? 'ora' : 'ore'} fa`;

  const parts = getRomeNowParts(parsed);
  return `${formatShortItalianDate(parts.isoDate)} ${String(parts.hours).padStart(2, '0')}:${String(parts.minutes).padStart(2, '0')}`;
}

/** Converte un orario `HH:MM` in minuti trascorsi dalla mezzanotte. */
export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Seleziona il turno predefinito in base all'ora di Roma (dopo le 15:00 propone Cena, tranne il sabato). */
export function getDefaultMealForRomeTime(
  nowParts: RomeNowParts,
  selectedDayOfWeek?: number,
): MealType {
  if (selectedDayOfWeek === 6) return 'pranzo';
  return nowParts.totalMinutes >= 15 * 60 ? 'cena' : 'pranzo';
}

export type LiveStatusKind =
  | 'open'
  | 'opening_soon'
  | 'closed_now'
  | 'closed_today'
  | 'closed_holiday';

export interface CanteenLiveStatus {
  kind: LiveStatusKind;
  label: string;
  detail?: string;
  currentMeal?: MealType;
  window?: TimeWindow;
}

/**
 * Calcola in tempo reale se la mensa è aperta, in apertura entro 45 minuti o chiusa
 * (inclusi giorni festivi e chiusure domenicali), combinando menù reale e orari del giorno.
 */
export function getCanteenLiveStatus(
  canteenMenu: CanteenWeekMenu,
  nowParts: RomeNowParts,
): CanteenLiveStatus {
  const todayDay: DayMenu | undefined = canteenMenu.days.find(
    (d) => d.date === nowParts.isoDate,
  );
  const scheduleDay = canteenMenu.schedule[nowParts.dayOfWeek] ?? {};

  const activeSlots: Array<{ meal: MealType; window: TimeWindow }> = [];
  let holidayReason: string | undefined;

  if (todayDay) {
    for (const meal of ['pranzo', 'cena'] as const) {
      const mealMenu = todayDay.meals[meal];
      const window = scheduleDay[meal];
      if (mealMenu?.available && window) {
        activeSlots.push({ meal, window });
      } else if (mealMenu?.closedReason && !holidayReason) {
        holidayReason = mealMenu.closedReason;
      }
    }
  } else {
    // Fallback usato quando si consulta una settimana archiviata diversa da quella odierna
    for (const meal of ['pranzo', 'cena'] as const) {
      const window = scheduleDay[meal];
      if (window) activeSlots.push({ meal, window });
    }
  }

  if (activeSlots.length === 0) {
    if (holidayReason) {
      return {
        kind: 'closed_holiday',
        label: 'Chiusa oggi',
        detail: holidayReason,
      };
    }
    return {
      kind: 'closed_today',
      label: 'Chiusa oggi',
      detail:
        nowParts.dayOfWeek === 7
          ? 'Domenica'
          : nowParts.dayOfWeek === 6
            ? 'Sabato non attiva'
            : 'Nessun turno previsto',
    };
  }

  const nowMin = nowParts.totalMinutes;

  for (const slot of activeSlots) {
    const openMin = parseTimeToMinutes(slot.window.open);
    const closeMin = parseTimeToMinutes(slot.window.close);
    if (nowMin >= openMin && nowMin < closeMin) {
      return {
        kind: 'open',
        label: 'Aperta ora',
        detail: `Chiude alle ${slot.window.close}`,
        currentMeal: slot.meal,
        window: slot.window,
      };
    }
  }

  for (const slot of activeSlots) {
    const openMin = parseTimeToMinutes(slot.window.open);
    if (openMin > nowMin) {
      const diff = openMin - nowMin;
      const mealName = slot.meal === 'pranzo' ? 'Pranzo' : 'Cena';
      if (diff <= 45) {
        return {
          kind: 'opening_soon',
          label: `Apre tra ${diff} min`,
          detail: `${mealName} ${slot.window.open}–${slot.window.close}`,
          currentMeal: slot.meal,
          window: slot.window,
        };
      }
      return {
        kind: 'closed_now',
        label: `Apre alle ${slot.window.open}`,
        detail: `${mealName} ${slot.window.open}–${slot.window.close}`,
        currentMeal: slot.meal,
        window: slot.window,
      };
    }
  }

  return {
    kind: 'closed_now',
    label: 'Chiusa ora',
    detail: 'Servizio di oggi terminato',
  };
}
