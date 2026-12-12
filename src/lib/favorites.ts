/**
 * Gestione dei "Piatti del cuore": normalizzazione delle chiavi, matching per
 * parola chiave o piatto esatto e ricerca delle occorrenze nei menù settimanali.
 */

import { CANTEENS } from './canteens';
import { normalizeDishKey } from './dish-db';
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
 * Crea un elemento "Piatto del cuore" normalizzando il testo inserito.
 * Scarta stringhe vuote o troppo corte (< 2 caratteri utili).
 */
export function createFavoriteDish(rawLabel: string): FavoriteDishItem | null {
  const trimmed = rawLabel.trim().replace(/\s+/g, ' ');
  const key = normalizeDishKey(trimmed);
  if (key.length < 2) return null;
  return { key, label: trimmed };
}

/**
 * Restituisce il preferito che corrisponde al piatto indicato (corrispondenza esatta
 * oppure contenimento della parola chiave preferita nel nome del piatto).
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

  for (const fav of favorites) {
    if (fav.key.length >= 3 && normalized.includes(fav.key)) {
      return fav;
    }
  }

  return null;
}

/** Verifica rapidamente se un piatto rientra nei piatti del cuore dell'utente. */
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
    if (!weekMenu) continue;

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
            if (
              dish.isGeneric &&
              normalizeDishKey(dish.name) !== matched.key
            ) {
              continue;
            }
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
