import { describe, expect, it } from 'vitest';
import { CANTEENS } from '../src/lib/canteens';
import {
  createFavoriteDish,
  findFavoriteMatchesInWeek,
  findMatchingFavorite,
  isFavoriteDish,
} from '../src/lib/favorites';
import type { CanteenWeekMenu, CurrentMenusPayload } from '../src/lib/types';

function makeMockPayload(): CurrentMenusPayload {
  const canteens = {} as Record<(typeof CANTEENS)[number]['id'], CanteenWeekMenu>;
  for (const meta of CANTEENS) {
    canteens[meta.id] = {
      canteenId: meta.id,
      provider: meta.provider,
      weekLabel: 'Settimana 7–13 dic',
      hoursText: meta.defaultHoursSummary,
      schedule: meta.defaultSchedule,
      sourceStatus: 'live',
      days: [],
    };
  }

  canteens['de-lollis'].days = [
    {
      dayOfWeek: 1,
      dayName: 'Lunedì',
      date: '2026-12-07',
      meals: {
        pranzo: {
          available: true,
          courses: [
            {
              category: 'primi',
              label: 'Primi',
              dishes: [
                {
                  name: 'Spaghetti alla carbonara BIO',
                  normalizedKey: 'spaghetti alla carbonara',
                  tags: ['bio'],
                  allergens: [1, 3, 7],
                },
                {
                  name: 'Frittata di verdure',
                  normalizedKey: 'frittata di verdure',
                  tags: ['vegetariano'],
                  allergens: [3],
                },
              ],
            },
          ],
        },
        cena: {
          available: true,
          courses: [
            {
              category: 'secondi',
              label: 'Secondi',
              dishes: [
                {
                  name: 'Frittata con patate (uova BIO)',
                  normalizedKey: 'frittata con patate',
                  tags: ['bio', 'vegetariano'],
                  allergens: [3],
                },
              ],
            },
          ],
        },
      },
    },
  ];

  canteens['casal-bertone'].days = [
    {
      dayOfWeek: 3,
      dayName: 'Mercoledì',
      date: '2026-12-09',
      meals: {
        pranzo: {
          available: true,
          courses: [
            {
              category: 'primi',
              label: 'Primi',
              dishes: [
                {
                  name: 'Pasta al pesto',
                  normalizedKey: 'pasta al pesto',
                  tags: ['vegetariano'],
                  allergens: [1, 7, 8],
                },
              ],
            },
          ],
        },
      },
    },
  ];

  return {
    weekId: '2026-W50',
    mondayDate: '2026-12-07',
    sundayDate: '2026-12-13',
    vivendaWeekNumber: 2,
    generatedAt: '2026-12-12T00:00:00Z',
    warnings: {},
    canteens,
  };
}

describe('piatti del cuore da ricettario', () => {
  it('normalizza e valida etichette dei piatti', () => {
    expect(createFavoriteDish('  a ')).toBeNull();
    expect(createFavoriteDish('')).toBeNull();

    expect(createFavoriteDish('  Frittata con patate BIO  ')).toEqual({
      key: 'frittata con patate',
      label: 'Frittata con patate BIO',
    });
  });

  it('abbina varianti canoniche dello stesso piatto senza falsi abbinamenti su piatti diversi', () => {
    const favorites = [
      createFavoriteDish('Frittata con patate')!,
      createFavoriteDish('Pasta al pesto')!,
    ];

    expect(isFavoriteDish('Frittata con patate (uova BIO)', favorites)).toBe(
      true,
    );
    expect(isFavoriteDish('Pasta al Pesto', favorites)).toBe(true);

    // Piatti diversi con parola comune NON devono abbinarsi
    expect(isFavoriteDish('Frittata di verdure', favorites)).toBe(false);
    expect(isFavoriteDish('Pasta', favorites)).toBe(false);
    expect(findMatchingFavorite('Carbonara', favorites)).toBeNull();
  });

  it('trova solo le occorrenze esatte nella settimana e per giorno/turno', () => {
    const payload = makeMockPayload();
    const favorites = [
      createFavoriteDish('Spaghetti alla carbonara')!,
      createFavoriteDish('Pasta al pesto')!,
      createFavoriteDish('Frittata con patate')!,
    ];

    const allMatches = findFavoriteMatchesInWeek(payload, favorites);
    expect(allMatches).toHaveLength(3);
    expect(allMatches.map((m) => m.dish.normalizedKey)).toEqual([
      'spaghetti alla carbonara',
      'frittata con patate',
      'pasta al pesto',
    ]);

    const mondayLunch = findFavoriteMatchesInWeek(payload, favorites, {
      dayOfWeek: 1,
      meal: 'pranzo',
    });
    expect(mondayLunch).toHaveLength(1);
    expect(mondayLunch[0].dish.normalizedKey).toBe('spaghetti alla carbonara');

    const mondayDinner = findFavoriteMatchesInWeek(payload, favorites, {
      dayOfWeek: 1,
      meal: 'cena',
    });
    expect(mondayDinner).toHaveLength(1);
    expect(mondayDinner[0].dish.normalizedKey).toBe('frittata con patate');
  });
});
