/**
 * Gestione dei "Piatti del cuore" scelti dal ricettario ufficiale o dai menù delle mense:
 * normalizzazione della chiave canonica del piatto e ricerca delle occorrenze settimanali.
 */

import { CANTEENS } from './canteens';
import { normalizeDishKey } from './dish-db';
import { isCanteenMenuUnpublishedForWeek } from './weeks';
import type {
  CanteenId,
  CourseCategory,
  CurrentMenusPayload,
  Dish,
  MealType,
} from './types';

export interface FavoriteDishItem {
  key: string;
  label: string;
}

export interface FavoriteWeekMatch {
  canteenId: CanteenId;
  dayOfWeek: number;
  dayName: string;
  date: string;
  meal: MealType;
  course: CourseCategory;
  dish: Dish;
  matchedFavorite: FavoriteDishItem;
}

/**
 * Crea un elemento "Piatto del cuore" partendo dal nome di un piatto reale del ricettario o menù.
 * Scarta stringhe vuote o troppo corte (< 2 caratteri utili).
 */
export function createFavoriteDish(rawLabel: string): FavoriteDishItem | null {
  const trimmed = rawLabel.trim().replace(/\s+/g, ' ');
  const key = normalizeDishKey(trimmed);
  if (key.length < 2) return null;
  return { key, label: trimmed };
}

/**
 * Restituisce il piatto del cuore corrispondente esclusivamente tramite chiave canonica esatta
 * (unificando varianti di maiuscole, accenti, "BIO" e "(uova BIO)" tramite `normalizeDishKey`).
 */
export function findMatchingFavorite(
  dishNameOrKey: string,
  favorites: ReadonlyArray<FavoriteDishItem>,
): FavoriteDishItem | null {
  if (favorites.length === 0) return null;
  const normalized = normalizeDishKey(dishNameOrKey);
  if (!normalized) return null;

  for (const fav of favorites) {
    if (normalized === fav.key) return fav;
  }

  return null;
}

/** Verifica rapidamente se il piatto selezionato appartiene ai piatti del cuore salvati. */
export function isFavoriteDish(
  dishNameOrKey: string,
  favorites: ReadonlyArray<FavoriteDishItem>,
): boolean {
  return findMatchingFavorite(dishNameOrKey, favorites) !== null;
}

/**
 * Cerca tutte le occorrenze dei piatti del cuore nel pacchetto settimanale attivo,
 * con filtro opzionale su singolo giorno della settimana e turno (Pranzo/Cena).
 */
export function findFavoriteMatchesInWeek(
  menuPayload: CurrentMenusPayload,
  favorites: ReadonlyArray<FavoriteDishItem>,
  filter?: { dayOfWeek?: number; meal?: MealType },
): FavoriteWeekMatch[] {
  if (favorites.length === 0) return [];

  const matches: FavoriteWeekMatch[] = [];
  const mealsToCheck: MealType[] = filter?.meal
    ? [filter.meal]
    : ['pranzo', 'cena'];

  for (const canteen of CANTEENS) {
    const weekMenu = menuPayload.canteens[canteen.id];
    if (!weekMenu || isCanteenMenuUnpublishedForWeek(weekMenu, menuPayload.mondayDate)) {
      continue;
    }

    for (const day of weekMenu.days) {
      if (
        filter?.dayOfWeek !== undefined &&
        day.dayOfWeek !== filter.dayOfWeek
      ) {
        continue;
      }

      for (const meal of mealsToCheck) {
        const mealMenu = day.meals[meal];
        if (!mealMenu?.available) continue;

        for (const group of mealMenu.courses) {
          for (const dish of group.dishes) {
            const matched = findMatchingFavorite(dish.name, favorites);
            if (!matched) continue;
            matches.push({
              canteenId: canteen.id,
              dayOfWeek: day.dayOfWeek,
              dayName: day.dayName,
              date: day.date,
              meal,
              course: group.category,
              dish,
              matchedFavorite: matched,
            });
          }
        }
      }
    }
  }

  return matches.sort((a, b) => a.date.localeCompare(b.date));
}
