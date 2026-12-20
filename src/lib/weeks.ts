/**
 * Utility per la navigazione tra settimane (archiviate, corrente e future)
 * e per rilevare quando una mensa non ha ancora pubblicato il menù della settimana selezionata.
 */

import { CIMAS_CANTEENS, VIVENDA_CANTEENS } from './canteens';
import { buildDieteticsIndex } from './dietetics';
import {
  addDaysToIso,
  formatUtcIsoDate,
  getIsoWeekId,
  getMondayOfDate,
  parseIsoDateUtc,
} from './time';
import type {
  CanteenId,
  CanteenWeekMenu,
  CurrentMenusPayload,
  DieteticDataset,
  VivendaCyclePayload,
  WeeksIndex,
} from './types';
import { buildVivendaCanteenWeekMenu, getVivendaWeekNumber } from './vivenda';

export const MAX_FUTURE_WEEKS = 4;

export interface WeekNavigationState {
  prevWeekId: string | null;
  nextWeekId: string | null;
  isFutureWeek: boolean;
}

/** Converte un identificativo ISO `YYYY-Www` nella data `YYYY-MM-DD` del relativo lunedì. */
export function getMondayFromIsoWeekId(weekId: string): string | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekId.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const weekNum = Number(match[2]);
  if (weekNum < 1 || weekNum > 53) return null;

  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Dow = jan4.getUTCDay() || 7; // 1=Lun .. 7=Dom
  const week1Monday = new Date(Date.UTC(year, 0, 4 - (jan4Dow - 1)));
  const monday = addDaysToIso(formatUtcIsoDate(week1Monday), (weekNum - 1) * 7);

  // Verifica che il weekId ricostruito coincida (es. evita W53 in anni da 52 settimane)
  return getIsoWeekId(monday) === weekId ? monday : null;
}

/**
 * Calcola settimana precedente e successiva per la barra con frecce laterali:
 * - indietro (`<`): attraversa le settimane salvate in `weeksIndex` fino alla più vecchia;
 * - avanti (`>`): sale verso la settimana corrente e fino a `MAX_FUTURE_WEEKS` settimane future.
 */
export function getWeekNavigationState(
  activeWeekId: string,
  activeMondayDate: string,
  weeksIndex: WeeksIndex | null,
  currentMondayDate?: string,
): WeekNavigationState {
  const weeks = weeksIndex?.weeks ?? [];
  const latestMonday = weeks[0]?.mondayDate ?? currentMondayDate ?? activeMondayDate;
  const activeIdx = weeks.findIndex((w) => w.weekId === activeWeekId);

  if (activeIdx !== -1) {
    const prevWeekId = weeks[activeIdx + 1]?.weekId ?? null;
    const nextWeekId =
      activeIdx > 0
        ? weeks[activeIdx - 1].weekId
        : getIsoWeekId(addDaysToIso(activeMondayDate, 7));

    return {
      prevWeekId,
      nextWeekId,
      isFutureWeek: Boolean(currentMondayDate && activeMondayDate > currentMondayDate),
    };
  }

  const diffWeeks = Math.round(
    (parseIsoDateUtc(activeMondayDate).getTime() - parseIsoDateUtc(latestMonday).getTime()) /
      (7 * 86400000),
  );

  if (diffWeeks <= 0) {
    return {
      prevWeekId: null,
      nextWeekId: weeks[0]?.weekId ?? null,
      isFutureWeek: false,
    };
  }

  const prevWeekId =
    diffWeeks === 1
      ? (weeks[0]?.weekId ?? getIsoWeekId(addDaysToIso(activeMondayDate, -7)))
      : getIsoWeekId(addDaysToIso(activeMondayDate, -7));

  const nextWeekId =
    diffWeeks < MAX_FUTURE_WEEKS
      ? getIsoWeekId(addDaysToIso(activeMondayDate, 7))
      : null;

  return {
    prevWeekId,
    nextWeekId,
    isFutureWeek: true,
  };
}

/**
 * Rileva se i dati di una mensa non coprono ancora la settimana selezionata
 * (settimana futura non ancora pubblicata oppure pagina CIMAS rimasta alla settimana precedente).
 */
export function isCanteenMenuUnpublishedForWeek(
  weekMenu: CanteenWeekMenu | undefined,
  targetMondayDate: string,
): boolean {
  if (!weekMenu) return true;
  if (weekMenu.closure) return false;
  if (weekMenu.sourceStatus === 'unpublished') return true;
  if (weekMenu.provider === 'cimas') {
    const firstValidDay = weekMenu.days.find((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date));
    if (firstValidDay && getMondayOfDate(firstValidDay.date) < targetMondayDate) {
      return true;
    }
    if (weekMenu.days.length === 0 && weekMenu.sourceStatus !== 'cached_fallback') {
      return true;
    }
  }
  return false;
}

/**
 * Costruisce in memoria il payload di una settimana futura non ancora pubblicata da CIMAS:
 * - le mense Vivenda mostrano già il turno previsto dal ciclo a 4 settimane;
 * - le mense CIMAS mostrano lo stato "Menù non ancora pubblicato".
 */
export function buildFutureWeekPayload(
  weekId: string,
  currentMenus: CurrentMenusPayload,
  vivendaCycle: VivendaCyclePayload | null,
  dietetics: DieteticDataset | null,
): CurrentMenusPayload | null {
  const mondayDate = getMondayFromIsoWeekId(weekId);
  if (!mondayDate) return null;

  const sundayDate = addDaysToIso(mondayDate, 6);
  const vivendaWeekNumber = vivendaCycle
    ? getVivendaWeekNumber(mondayDate, vivendaCycle.config)
    : currentMenus.vivendaWeekNumber;
  const dieteticsIndex = buildDieteticsIndex(dietetics);

  const canteens = {} as Record<CanteenId, CanteenWeekMenu>;

  for (const canteen of CIMAS_CANTEENS) {
    const base = currentMenus.canteens[canteen.id];
    canteens[canteen.id] = {
      canteenId: canteen.id,
      provider: canteen.provider,
      weekLabel: 'Menù della settimana non ancora pubblicato',
      hoursText: base?.hoursText ?? canteen.defaultHoursSummary,
      schedule: base?.schedule ?? canteen.defaultSchedule,
      ...(base?.notes ?? canteen.defaultNotes
        ? { notes: base?.notes ?? canteen.defaultNotes }
        : {}),
      days: [],
      sourceStatus: 'unpublished',
      warning: 'Il menù CIMAS per questa settimana non è ancora stato pubblicato.',
    };
  }

  for (const canteen of VIVENDA_CANTEENS) {
    if (vivendaCycle) {
      canteens[canteen.id] = buildVivendaCanteenWeekMenu(
        canteen,
        mondayDate,
        vivendaCycle.dataset,
        vivendaCycle.config,
        dieteticsIndex,
      );
    } else {
      const base = currentMenus.canteens[canteen.id];
      canteens[canteen.id] = {
        canteenId: canteen.id,
        provider: canteen.provider,
        weekLabel: 'Menù della settimana non ancora pubblicato',
        hoursText: base?.hoursText ?? canteen.defaultHoursSummary,
        schedule: base?.schedule ?? canteen.defaultSchedule,
        ...(base?.notes ?? canteen.defaultNotes
          ? { notes: base?.notes ?? canteen.defaultNotes }
          : {}),
        days: [],
        sourceStatus: 'unpublished',
      };
    }
  }

  return {
    generatedAt: currentMenus.generatedAt,
    weekId,
    mondayDate,
    sundayDate,
    vivendaWeekNumber,
    warnings: {},
    canteens,
  };
}
