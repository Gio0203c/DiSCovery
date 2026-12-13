import { describe, expect, it } from 'vitest';
import { resolveNextSelectedWeekId } from '../src/hooks/useMenusData';
import {
  BUNDLE_STORAGE_KEY,
  MAX_CACHED_WEEKS,
  readCachedWeekSnapshot,
  readOfflineBundle,
  writeCachedWeekSnapshot,
  writeOfflineBundle,
  type StorageLike,
} from '../src/lib/offline-cache';
import type {
  CurrentMenusPayload,
  DishDatabase,
  VivendaCyclePayload,
  WeekSnapshot,
  WeeksIndex,
} from '../src/lib/types';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

function createSampleWeekSnapshot(weekId: string): WeekSnapshot {
  return {
    weekId,
    mondayDate: '2026-12-07',
    sundayDate: '2026-12-13',
    vivendaWeekNumber: 2,
    scrapedAt: '2026-12-12T01:00:00.000Z',
    contentHash: `hash-${weekId}`,
    canteens: {},
  };
}

const sampleBundleData: {
  currentMenus: CurrentMenusPayload;
  dishesDb: DishDatabase;
  weeksIndex: WeeksIndex;
  vivendaCycle: VivendaCyclePayload;
} = {
  currentMenus: {
    generatedAt: '2026-12-12T01:00:00.000Z',
    weekId: '2026-W50',
    mondayDate: '2026-12-07',
    sundayDate: '2026-12-13',
    vivendaWeekNumber: 2,
    warnings: {},
    canteens: {} as CurrentMenusPayload['canteens'],
  },
  dishesDb: {
    version: 1,
    generatedAt: '2026-12-12T01:00:00.000Z',
    stats: { uniqueDishes: 0, totalAppearances: 0, archivedWeeks: 1 },
    dishes: [],
  },
  weeksIndex: {
    generatedAt: '2026-12-12T01:00:00.000Z',
    weeks: [
      {
        weekId: '2026-W50',
        mondayDate: '2026-12-07',
        sundayDate: '2026-12-13',
        vivendaWeekNumber: 2,
        scrapedAt: '2026-12-12T01:00:00.000Z',
        canteenCount: 6,
      },
    ],
  },
  vivendaCycle: {
    config: {
      season: 'inverno-2026',
      anchorMonday: '2026-12-07',
      anchorWeekNumber: 2,
      cycleLength: 4,
      holidays: [],
    },
    dataset: {
      season: 'inverno-2026',
      note: 'Nota test',
      weeks: [],
    },
  },
};

describe('offline-cache', () => {
  it('salva e rilegge correttamente il pacchetto completo dei menù', () => {
    const storage = createMemoryStorage();
    const savedAt = writeOfflineBundle(sampleBundleData, storage);

    expect(savedAt).toBeTruthy();
    expect(Number.isNaN(Date.parse(savedAt!))).toBe(false);

    const restored = readOfflineBundle(storage);
    expect(restored).not.toBeNull();
    expect(restored?.version).toBe(1);
    expect(restored?.savedAt).toBe(savedAt);
    expect(restored?.currentMenus.weekId).toBe('2026-W50');
    expect(restored?.weeksIndex.weeks).toHaveLength(1);
    expect(restored?.vivendaCycle.config.anchorWeekNumber).toBe(2);
  });

  it('restituisce null in caso di JSON corrotto o versione incompatibile', () => {
    const storage = createMemoryStorage();
    storage.setItem(BUNDLE_STORAGE_KEY, '{non valido');
    expect(readOfflineBundle(storage)).toBeNull();

    storage.setItem(
      BUNDLE_STORAGE_KEY,
      JSON.stringify({ version: 99, savedAt: '2026-12-12T01:00:00.000Z' }),
    );
    expect(readOfflineBundle(storage)).toBeNull();
  });

  it('memorizza fino a MAX_CACHED_WEEKS settimane archiviate eliminando le più vecchie', () => {
    const storage = createMemoryStorage();
    const weekIds = ['2026-W46', '2026-W47', '2026-W48', '2026-W49', '2026-W50'];
    expect(weekIds.length).toBe(MAX_CACHED_WEEKS + 1);

    for (const weekId of weekIds) {
      writeCachedWeekSnapshot(createSampleWeekSnapshot(weekId), storage);
    }

    expect(readCachedWeekSnapshot('2026-W46', storage)).toBeNull();
    expect(readCachedWeekSnapshot('2026-W47', storage)?.weekId).toBe('2026-W47');
    expect(readCachedWeekSnapshot('2026-W50', storage)?.weekId).toBe('2026-W50');
  });

  it('aggiorna selectedWeekId alla nuova settimana corrente preservando eventuali selezioni archiviate', () => {
    expect(resolveNextSelectedWeekId(null, null, '2026-W51')).toBe('2026-W51');
    expect(resolveNextSelectedWeekId('2026-W50', '2026-W50', '2026-W51')).toBe('2026-W51');
    expect(resolveNextSelectedWeekId('2026-W49', '2026-W50', '2026-W51')).toBe('2026-W49');
  });
});
