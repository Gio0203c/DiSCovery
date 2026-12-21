/**
 * Motore di rotazione ciclica a 4 settimane per le mense Vivenda (Roma Tre e Castro Laurenziano).
 * Usa aritmetica UTC pura per evitare slittamenti nei cambi dell'ora legale (CET/CEST).
 */

import { COURSE_LABELS } from './canteens';
import { findDieteticSheet } from './dietetics';
import { isGenericDishName, normalizeDishKey } from './dish-db';
import {
  addDaysToIso,
  formatShortItalianDate,
  getMondayOfDate,
  parseIsoDateUtc,
} from './time';
import type {
  CanteenMetadata,
  CanteenWeekMenu,
  CourseCategory,
  CourseGroup,
  DayMenu,
  DieteticSheet,
  Dish,
  DishTag,
  VivendaConfig,
  VivendaDataset,
  VivendaDishSeed,
  VivendaWeek,
} from './types';

/**
 * Restituisce il numero di settimana Vivenda (`1..4`) attiva per la data indicata,
 * calcolando la distanza in settimane intere rispetto al lunedì di ancoraggio configurato.
 */
export function getVivendaWeekNumber(
  isoDate: string,
  config: VivendaConfig,
): 1 | 2 | 3 | 4 {
  const targetMonday = getMondayOfDate(isoDate);
  const anchorMonday = getMondayOfDate(config.anchorMonday);

  const diffMs =
    parseIsoDateUtc(targetMonday).getTime() - parseIsoDateUtc(anchorMonday).getTime();
  const diffWeeks = Math.round(diffMs / (7 * 86400000));
  const len = config.cycleLength || 4;
  const zeroBased = (((config.anchorWeekNumber - 1 + diffWeeks) % len) + len) % len;
  return (zeroBased + 1) as 1 | 2 | 3 | 4;
}

function mapVivendaSeedToDish(
  seed: VivendaDishSeed,
  vegetarianDay: boolean,
  dieteticsIndex?: Map<string, DieteticSheet>,
): Dish {
  const tagSet = new Set<DishTag>(seed.tags ?? []);
  if (vegetarianDay) {
    tagSet.add('vegetariano');
  }
  if (seed.frozen) {
    tagSet.add('surgelato');
  }

  const sheet = dieteticsIndex ? findDieteticSheet(seed.name, dieteticsIndex) : null;

  return {
    name: seed.name,
    normalizedKey: normalizeDishKey(seed.name),
    tags: Array.from(tagSet).sort(),
    allergens: sheet ? [...sheet.allergens] : [],
    ...(sheet ? { kcal: sheet.nutrition.kcal } : {}),
    ...(seed.code ? { vivendaCode: seed.code } : {}),
    isGeneric: isGenericDishName(seed.name),
  };
}

/**
 * Genera il menù settimanale Lun–Ven di una mensa Vivenda per il lunedì indicato,
 * applicando le chiusure festive da `vivenda-config.json` e arricchendolo con kcal/allergeni
 * dalle tabelle dietetiche ufficiali di Castro Laurenziano quando disponibili.
 */
export function buildVivendaCanteenWeekMenu(
  canteen: CanteenMetadata,
  mondayIso: string,
  dataset: VivendaDataset,
  config: VivendaConfig,
  dieteticsIndex?: Map<string, DieteticSheet>,
): CanteenWeekMenu {
  const weekNumber = getVivendaWeekNumber(mondayIso, config);
  const weekSeed: VivendaWeek | undefined = dataset.weeks.find(
    (w) => w.weekNumber === weekNumber,
  );

  if (!weekSeed) {
    throw new Error(`Settimana Vivenda ${weekNumber} non trovata nel dataset`);
  }

  const holidayMap = new Map(config.holidays.map((h) => [h.date, h.name]));
  const closures = config.closures ?? [];
  const fridayIso = addDaysToIso(mondayIso, 4);

  const fullClosure = closures.find(
    (c) => mondayIso >= c.startDate && fridayIso <= c.endDate,
  );
  if (fullClosure) {
    return {
      canteenId: canteen.id,
      provider: 'vivenda',
      weekLabel: `${weekSeed.label} di 4 · dal ${formatShortItalianDate(mondayIso)} al ${formatShortItalianDate(fridayIso)}`,
      hoursText: canteen.defaultHoursSummary,
      schedule: canteen.defaultSchedule,
      notes: canteen.defaultNotes,
      vivendaWeekNumber: weekNumber,
      days: [],
      sourceStatus: 'static_cycle',
      closure: fullClosure,
    };
  }

  const days: DayMenu[] = weekSeed.days.map((daySeed) => {
    const date = addDaysToIso(mondayIso, daySeed.dayOfWeek - 1);
    const holidayName = holidayMap.get(date);
    const activeClosure = closures.find(
      (c) => date >= c.startDate && date <= c.endDate,
    );

    if (holidayName || activeClosure) {
      return {
        date,
        dayOfWeek: daySeed.dayOfWeek,
        dayName: daySeed.dayName,
        vegetarianDay: daySeed.vegetarianDay,
        meals: {
          pranzo: {
            available: false,
            closedReason: holidayName
              ? `Chiuso per festività (${holidayName})`
              : 'Chiusa per le festività natalizie',
            courses: [],
          },
        },
      };
    }

    const groups: Array<[CourseCategory, VivendaDishSeed[]]> = [
      ['primi', daySeed.primi],
      ['secondi', daySeed.secondi],
      ['contorni', daySeed.contorni],
    ];

    const courses: CourseGroup[] = groups.map(([category, seeds]) => ({
      category,
      label: COURSE_LABELS[category],
      dishes: seeds.map((seed) =>
        mapVivendaSeedToDish(seed, daySeed.vegetarianDay, dieteticsIndex),
      ),
    }));

    return {
      date,
      dayOfWeek: daySeed.dayOfWeek,
      dayName: daySeed.dayName,
      vegetarianDay: daySeed.vegetarianDay,
      meals: {
        pranzo: {
          available: true,
          courses,
        },
      },
    };
  });

  return {
    canteenId: canteen.id,
    provider: 'vivenda',
    weekLabel: `${weekSeed.label} di 4 · dal ${formatShortItalianDate(mondayIso)} al ${formatShortItalianDate(fridayIso)}`,
    hoursText: canteen.defaultHoursSummary,
    schedule: canteen.defaultSchedule,
    notes: canteen.defaultNotes,
    vivendaWeekNumber: weekNumber,
    days,
    sourceStatus: 'static_cycle',
  };
}
