/**
 * Costruttore del database storico deduplicato (`data/dishes-db.json`).
 * Aggrega tutti gli snapshot settimanali archiviati e il catalogo del ciclo Vivenda,
 * normalizzando i nomi per unire lo stesso piatto servito in mense diverse.
 */

import { findDieteticSheet } from './dietetics';
import type {
  CanteenId,
  CourseCategory,
  DieteticSheet,
  DishDatabase,
  DishOccurrence,
  DishRecord,
  DishTag,
  MealType,
  VivendaWeek,
  WeekSnapshot,
} from './types';

/**
 * Normalizza il nome di un piatto in una chiave canonica (minuscolo, senza accenti,
 * apostrofi uniformati, senza suffissi "BIO" o "*") per aggregare varianti dello stesso piatto.
 */
export function normalizeDishKey(rawName: string): string {
  return rawName
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\*\s*$/g, '')
    .replace(/\(uova\s+bio\)/gi, '')
    .replace(/\bbio\b/gi, '')
    .replace(/\*/g, '')
    .replace(/[^a-z0-9'\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Segnala voci generiche che cambiano ogni giorno e falserebbero le classifiche storiche. */
export function isGenericDishName(name: string): boolean {
  const key = normalizeDishKey(name);
  return key === 'piatto dello chef' || key === 'pizza del giorno';
}

interface MutableDishAcc {
  id: string;
  nameCounts: Map<string, number>;
  variants: Set<string>;
  courses: Set<CourseCategory>;
  canteens: Set<CanteenId>;
  totalCount: number;
  countByCanteen: Partial<Record<CanteenId, number>>;
  firstSeen: string;
  lastSeen: string;
  occurrences: DishOccurrence[];
  kcalMin?: number;
  kcalMax?: number;
  allergens: Set<number>;
  tags: Set<DishTag>;
  isGeneric: boolean;
}

function getOrCreateAcc(
  map: Map<string, MutableDishAcc>,
  id: string,
  isGeneric: boolean,
): MutableDishAcc {
  let acc = map.get(id);
  if (!acc) {
    acc = {
      id,
      nameCounts: new Map(),
      variants: new Set(),
      courses: new Set(),
      canteens: new Set(),
      totalCount: 0,
      countByCanteen: {},
      firstSeen: '',
      lastSeen: '',
      occurrences: [],
      allergens: new Set(),
      tags: new Set(),
      isGeneric,
    };
    map.set(id, acc);
  }
  return acc;
}

function updateSeenDates(acc: MutableDishAcc, date: string): void {
  if (!acc.firstSeen || date < acc.firstSeen) {
    acc.firstSeen = date;
  }
  if (!acc.lastSeen || date > acc.lastSeen) {
    acc.lastSeen = date;
  }
}

/**
 * Ricostruisce l'intero database storico a partire da tutti gli snapshot settimanali salvati
 * e garantisce la presenza di tutti i piatti del ciclo Vivenda a 4 settimane.
 */
export function buildDishDatabase(
  snapshots: WeekSnapshot[],
  vivendaWeeks: VivendaWeek[],
  generatedAt: string = new Date().toISOString(),
  dieteticsIndex?: Map<string, DieteticSheet>,
): DishDatabase {
  const map = new Map<string, MutableDishAcc>();
  let totalAppearances = 0;

  // Deduplica per (data, mensa, turno, portata, id) nel caso esistessero snapshot sovrapposti
  const seenOccurrenceKeys = new Set<string>();

  for (const snapshot of snapshots) {
    const canteenEntries = Object.entries(snapshot.canteens) as Array<
      [CanteenId, NonNullable<WeekSnapshot['canteens'][CanteenId]>]
    >;

    for (const [canteenId, weekMenu] of canteenEntries) {
      if (!weekMenu) continue;

      for (const day of weekMenu.days) {
        for (const meal of ['pranzo', 'cena'] as const satisfies MealType[]) {
          const mealMenu = day.meals[meal];
          if (!mealMenu || !mealMenu.available) continue;

          for (const courseGroup of mealMenu.courses) {
            for (const dish of courseGroup.dishes) {
              const id = dish.normalizedKey || normalizeDishKey(dish.name);
              if (!id) continue;

              const occKey = `${day.date}|${canteenId}|${meal}|${courseGroup.category}|${id}`;
              if (seenOccurrenceKeys.has(occKey)) continue;
              seenOccurrenceKeys.add(occKey);

              totalAppearances += 1;
              const generic = Boolean(dish.isGeneric) || isGenericDishName(dish.name);
              const acc = getOrCreateAcc(map, id, generic);

              acc.nameCounts.set(dish.name, (acc.nameCounts.get(dish.name) ?? 0) + 1);
              acc.variants.add(dish.name);
              acc.courses.add(courseGroup.category);
              acc.canteens.add(canteenId);
              acc.totalCount += 1;
              acc.countByCanteen[canteenId] = (acc.countByCanteen[canteenId] ?? 0) + 1;

              updateSeenDates(acc, day.date);
              acc.occurrences.push({
                date: day.date,
                canteenId,
                meal,
                course: courseGroup.category,
              });

              if (typeof dish.kcal === 'number') {
                acc.kcalMin =
                  acc.kcalMin === undefined ? dish.kcal : Math.min(acc.kcalMin, dish.kcal);
                acc.kcalMax =
                  acc.kcalMax === undefined ? dish.kcal : Math.max(acc.kcalMax, dish.kcal);
              }

              for (const code of dish.allergens) {
                acc.allergens.add(code);
              }
              for (const tag of dish.tags) {
                acc.tags.add(tag);
              }
            }
          }
        }
      }
    }
  }

  // Assicura che ogni piatto del catalogo Vivenda sia presente nel DB anche prima della sua settimana
  for (const week of vivendaWeeks) {
    for (const day of week.days) {
      const sections: Array<[CourseCategory, typeof day.primi]> = [
        ['primi', day.primi],
        ['secondi', day.secondi],
        ['contorni', day.contorni],
      ];

      for (const [category, list] of sections) {
        for (const seed of list) {
          const id = normalizeDishKey(seed.name);
          if (!id) continue;

          const acc = getOrCreateAcc(map, id, isGenericDishName(seed.name));
          acc.nameCounts.set(seed.name, acc.nameCounts.get(seed.name) ?? 0);
          acc.variants.add(seed.name);
          acc.courses.add(category);
          acc.canteens.add('roma-tre');
          acc.canteens.add('castro-laurenziano');

          if (day.vegetarianDay || seed.tags?.includes('vegetariano')) {
            acc.tags.add('vegetariano');
          }
          if (seed.frozen || seed.tags?.includes('surgelato')) {
            acc.tags.add('surgelato');
          }
          for (const t of seed.tags ?? []) {
            acc.tags.add(t);
          }

          const sheet = dieteticsIndex ? findDieteticSheet(seed.name, dieteticsIndex) : null;
          if (sheet) {
            const kcal = sheet.nutrition.kcal;
            acc.kcalMin = acc.kcalMin === undefined ? kcal : Math.min(acc.kcalMin, kcal);
            acc.kcalMax = acc.kcalMax === undefined ? kcal : Math.max(acc.kcalMax, kcal);
            for (const code of sheet.allergens) {
              acc.allergens.add(code);
            }
          }
        }
      }
    }
  }

  const dishes: DishRecord[] = [];
  for (const acc of map.values()) {
    // Sceglie il nome visualizzato più frequente tra le varianti incontrate
    const sortedNames = Array.from(acc.nameCounts.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0], 'it');
    });
    const canonicalName = sortedNames[0]?.[0] ?? acc.id;

    acc.occurrences.sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      if (a.canteenId !== b.canteenId) return a.canteenId.localeCompare(b.canteenId);
      return a.meal.localeCompare(b.meal);
    });

    dishes.push({
      id: acc.id,
      name: canonicalName,
      variants: Array.from(acc.variants).sort((a, b) => a.localeCompare(b, 'it')),
      courses: Array.from(acc.courses),
      canteens: Array.from(acc.canteens),
      totalCount: acc.totalCount,
      countByCanteen: acc.countByCanteen,
      firstSeen: acc.firstSeen || 'ciclo-vivenda',
      lastSeen: acc.lastSeen || 'ciclo-vivenda',
      recentDates: acc.occurrences.slice(0, 20),
      ...(acc.kcalMin !== undefined && acc.kcalMax !== undefined
        ? { kcalRange: { min: acc.kcalMin, max: acc.kcalMax } }
        : {}),
      allergens: Array.from(acc.allergens).sort((a, b) => a - b),
      tags: Array.from(acc.tags).sort(),
      isGeneric: acc.isGeneric,
    });
  }

  dishes.sort((a, b) => {
    if (a.isGeneric !== b.isGeneric) return a.isGeneric ? 1 : -1;
    if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
    return a.name.localeCompare(b.name, 'it');
  });

  return {
    version: 1,
    generatedAt,
    stats: {
      uniqueDishes: dishes.length,
      totalAppearances,
      archivedWeeks: snapshots.length,
    },
    dishes,
  };
}
