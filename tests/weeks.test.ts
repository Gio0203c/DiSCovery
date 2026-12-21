import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CANTEEN_BY_ID } from '../src/lib/canteens';
import { parseCimasHtml } from '../src/lib/cimas-parser';
import type {
  CurrentMenusPayload,
  VivendaConfig,
  VivendaDataset,
  WeeksIndex,
} from '../src/lib/types';
import {
  buildFutureWeekPayload,
  getMondayFromIsoWeekId,
  getWeekNavigationState,
  isCanteenMenuUnpublishedForWeek,
  MAX_FUTURE_WEEKS,
} from '../src/lib/weeks';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const FIXTURES_DIR = path.resolve(process.cwd(), 'tests', 'fixtures');

const config = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'vivenda-config.json'), 'utf8'),
) as VivendaConfig;
const dataset = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'vivenda-winter-2026.json'), 'utf8'),
) as VivendaDataset;

const sampleWeeksIndex: WeeksIndex = {
  generatedAt: '2026-12-13T18:45:00.000Z',
  weeks: [
    {
      weekId: '2026-W51',
      mondayDate: '2026-12-14',
      sundayDate: '2026-12-20',
      vivendaWeekNumber: 3,
      scrapedAt: '2026-12-13T18:45:00.000Z',
      canteenCount: 8,
    },
    {
      weekId: '2026-W50',
      mondayDate: '2026-12-07',
      sundayDate: '2026-12-13',
      vivendaWeekNumber: 2,
      scrapedAt: '2026-12-12T21:44:00.000Z',
      canteenCount: 8,
    },
  ],
};

describe('weeks navigation & unpublished handling', () => {
  it('converte correttamente weekId ISO in lunedì YYYY-MM-DD anche al cambio anno', () => {
    expect(getMondayFromIsoWeekId('2026-W50')).toBe('2026-12-07');
    expect(getMondayFromIsoWeekId('2026-W51')).toBe('2026-12-14');
    expect(getMondayFromIsoWeekId('2026-W53')).toBe('2026-12-28');
    expect(getMondayFromIsoWeekId('2027-W01')).toBe('2027-01-04');
    expect(getMondayFromIsoWeekId('2025-W53')).toBeNull();
    expect(getMondayFromIsoWeekId('invalid')).toBeNull();
  });

  it('calcola prevWeekId e nextWeekId tra archivio, settimana corrente e future', () => {
    expect(
      getWeekNavigationState('2026-W50', '2026-12-07', sampleWeeksIndex, '2026-12-14'),
    ).toEqual({
      prevWeekId: null,
      nextWeekId: '2026-W51',
      isFutureWeek: false,
    });

    expect(
      getWeekNavigationState('2026-W51', '2026-12-14', sampleWeeksIndex, '2026-12-14'),
    ).toEqual({
      prevWeekId: '2026-W50',
      nextWeekId: '2026-W52',
      isFutureWeek: false,
    });

    expect(
      getWeekNavigationState('2026-W52', '2026-12-21', sampleWeeksIndex, '2026-12-14'),
    ).toEqual({
      prevWeekId: '2026-W51',
      nextWeekId: '2026-W53',
      isFutureWeek: true,
    });

    const maxFuture = getWeekNavigationState(
      '2027-W02',
      '2027-01-11',
      sampleWeeksIndex,
      '2026-12-14',
    );
    expect(MAX_FUTURE_WEEKS).toBe(4);
    expect(maxFuture).toEqual({
      prevWeekId: '2027-W01',
      nextWeekId: null,
      isFutureWeek: true,
    });
  });

  it('rileva le mense CIMAS rimaste alla settimana precedente come non ancora pubblicate', () => {
    const setteSaleW50 = parseCimasHtml(
      readFileSync(path.join(FIXTURES_DIR, 'sette-sale.html'), 'utf8'),
      CANTEEN_BY_ID['sette-sale'],
    );

    expect(isCanteenMenuUnpublishedForWeek(setteSaleW50, '2026-12-07')).toBe(false);
    expect(isCanteenMenuUnpublishedForWeek(setteSaleW50, '2026-12-14')).toBe(true);
  });

  it('costruisce una settimana futura con Vivenda da ciclo e CIMAS in stato unpublished', () => {
    const baseMenus: CurrentMenusPayload = {
      generatedAt: '2026-12-13T18:45:00.000Z',
      weekId: '2026-W51',
      mondayDate: '2026-12-14',
      sundayDate: '2026-12-20',
      vivendaWeekNumber: 3,
      warnings: {},
      canteens: {} as CurrentMenusPayload['canteens'],
    };

    const future = buildFutureWeekPayload(
      '2026-W52',
      baseMenus,
      { config, dataset },
      null,
    );

    expect(future).not.toBeNull();
    expect(future?.weekId).toBe('2026-W52');
    expect(future?.mondayDate).toBe('2026-12-21');
    expect(future?.vivendaWeekNumber).toBe(4);
    expect(future?.canteens['de-lollis'].sourceStatus).toBe('unpublished');
    expect(future?.canteens['de-lollis'].days).toHaveLength(0);
    expect(future?.canteens['castro-laurenziano'].sourceStatus).toBe('static_cycle');
    expect(future?.canteens['castro-laurenziano'].days).toHaveLength(0);
    expect(future?.canteens['castro-laurenziano'].closure?.reopenDate).toBe('2027-01-07');

    const afterReopen = buildFutureWeekPayload(
      '2027-W02',
      baseMenus,
      { config, dataset },
      null,
    );
    expect(afterReopen?.canteens['castro-laurenziano'].days).toHaveLength(5);
  });
});
