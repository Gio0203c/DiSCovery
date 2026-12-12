import type { CanteenWeekMenu, DayMenu, MealType, TimeWindow } from './types';

export const ROME_TIMEZONE = 'Europe/Rome';

export interface RomeNowParts {
  isoDate: string;
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  totalMinutes: number;
  dayOfWeek: number; // 1 = Monday .. 7 = Sunday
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

export function parseIsoDateUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatUtcIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIso(isoDate: string, days: number): string {
  const dt = parseIsoDateUtc(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUtcIsoDate(dt);
}

export function getDayOfWeekFromIso(isoDate: string): number {
  const day = parseIsoDateUtc(isoDate).getUTCDay();
  return day === 0 ? 7 : day; // 1=Mon .. 7=Sun
}

export function getMondayOfDate(isoDate: string): string {
  const dow = getDayOfWeekFromIso(isoDate);
  return addDaysToIso(isoDate, -(dow - 1));
}

export function getIsoWeekId(isoDate: string): string {
  const d = parseIsoDateUtc(isoDate);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function formatShortItalianDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${d} ${ITALIAN_MONTHS_SHORT[m - 1] ?? ''}`.trim();
}

export function formatLongItalianDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dow = getDayOfWeekFromIso(isoDate);
  const weekday = ITALIAN_WEEKDAYS[dow - 1] ?? '';
  const monthName = ITALIAN_MONTHS_LONG[m - 1] ?? '';
  return `${weekday} ${d} ${monthName} ${y}`;
}

export function formatDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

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

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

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

export function getCanteenLiveStatus(
  canteenMenu: CanteenWeekMenu,
  nowParts: RomeNowParts,
): CanteenLiveStatus {
  if (nowParts.dayOfWeek === 7) {
    return {
      kind: 'closed_today',
      label: 'Chiusa oggi',
      detail: 'Domenica',
    };
  }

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
    // Fallback when viewing an archived week or outside published range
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
      detail: nowParts.dayOfWeek === 6 ? 'Sabato non attiva' : 'Nessun turno previsto',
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
