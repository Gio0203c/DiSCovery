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
                  name: 'Piatto dello chef',
                  normalizedKey: 'piatto dello chef',
                  tags: [],
                  allergens: [],
                  isGeneric: true,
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
                  name: 'Frittata con patate',
                  normalizedKey: 'frittata con patate',
                  tags: ['vegetariano'],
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

describe('piatti del cuore', () => {
  it('normalizza e valida etichette in fase di creazione', () => {
    expect(createFavoriteDish('  a ')).toBeNull();
    expect(createFavoriteDish('')).toBeNull();

    expect(createFavoriteDish('  Ragù BIO  ')).toEqual({
      key: 'ragu',
      label: 'Ragù BIO',
    });
  });

  it('abbina per chiave esatta o sottostringa senza falsi positivi inversi', () => {
    const favorites = [
      createFavoriteDish('Carbonara')!,
      createFavoriteDish('Pasta al pesto')!,
    ];

    expect(isFavoriteDish('Spaghetti alla carbonara BIO', favorites)).toBe(true);
    expect(isFavoriteDish('Pasta al Pesto', favorites)).toBe(true);
    // "Pasta" da sola NON deve abbinarsi a "Pasta al pesto"
    expect(isFavoriteDish('Pasta', favorites)).toBe(false);
    expect(findMatchingFavorite('Zuppa di farro', favorites)).toBeNull();
  });

  it('trova le occorrenze nella settimana completa o filtrate per giorno e turno', () => {
    const payload = makeMockPayload();
    const favorites = [
      createFavoriteDish('Carbonara')!,
      createFavoriteDish('Pesto')!,
    ];

    const allMatches = findFavoriteMatchesInWeek(payload, favorites);
    expect(allMatches).toHaveLength(2);
    expect(allMatches[0].canteenId).toBe('de-lollis');
    expect(allMatches[0].date).toBe('2026-12-07');
    expect(allMatches[1].canteenId).toBe('casal-bertone');
    expect(allMatches[1].date).toBe('2026-12-09');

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
    expect(mondayDinner).toHaveLength(0);
  });
});
