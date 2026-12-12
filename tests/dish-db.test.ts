import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CANTEEN_BY_ID } from '../src/lib/canteens';
import { parseCimasHtml } from '../src/lib/cimas-parser';
import { buildDishDatabase, normalizeDishKey } from '../src/lib/dish-db';
import { computeWeekContentHash } from '../src/lib/hash';
import type { VivendaConfig, VivendaDataset, WeekSnapshot } from '../src/lib/types';
import { buildVivendaCanteenWeekMenu } from '../src/lib/vivenda';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const FIXTURES_DIR = path.resolve(process.cwd(), 'tests', 'fixtures');

const config = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'vivenda-config.json'), 'utf8'),
) as VivendaConfig;
const dataset = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'vivenda-winter-2026.json'), 'utf8'),
) as VivendaDataset;

describe('Dish database & deterministic hash', () => {
  it('normalizza e deduplica piatti tra CIMAS e Vivenda', () => {
    expect(normalizeDishKey("Pasta all’arrabbiata")).toBe(
      normalizeDishKey("Pasta all'arrabbiata"),
    );
    expect(normalizeDishKey('Lenticchie in umido BIO')).toBe(
      normalizeDishKey('Lenticchie in umido'),
    );

    const deLollis = parseCimasHtml(
      readFileSync(path.join(FIXTURES_DIR, 'universita-roma-1.html'), 'utf8'),
      CANTEEN_BY_ID['de-lollis'],
    );
    const foro = parseCimasHtml(
      readFileSync(path.join(FIXTURES_DIR, 'foro-italico-roma.html'), 'utf8'),
      CANTEEN_BY_ID['foro-italico'],
    );
    const castro = buildVivendaCanteenWeekMenu(
      CANTEEN_BY_ID['castro-laurenziano'],
      '2026-12-07',
      dataset,
      config,
    );

    const snapshot: WeekSnapshot = {
      weekId: '2026-W50',
      mondayDate: '2026-12-07',
      sundayDate: '2026-12-13',
      vivendaWeekNumber: 2,
      scrapedAt: '2026-12-12T00:00:00.000Z',
      contentHash: 'test',
      canteens: {
        'de-lollis': deLollis,
        'foro-italico': foro,
        'castro-laurenziano': castro,
      },
    };

    const db = buildDishDatabase([snapshot], dataset.weeks, '2026-12-12T00:00:00.000Z');
    expect(db.stats.archivedWeeks).toBe(1);
    expect(db.stats.uniqueDishes).toBeGreaterThan(50);

    // Pasta e ceci appare sia a De Lollis, Foro Italico che Castro Laurenziano
    const pastaCeci = db.dishes.find((d) => d.id === 'pasta e ceci');
    expect(pastaCeci).toBeDefined();
    expect(pastaCeci?.canteens).toEqual(
      expect.arrayContaining(['de-lollis', 'foro-italico', 'castro-laurenziano']),
    );
    expect(pastaCeci?.totalCount).toBeGreaterThanOrEqual(3);

    // Piatto dello chef marcato come generico
    const chef = db.dishes.find((d) => d.id === 'piatto dello chef');
    expect(chef?.isGeneric).toBe(true);
  });

  it('calcola un contentHash stabile indipendente dall ordine delle mense', () => {
    const foro = parseCimasHtml(
      readFileSync(path.join(FIXTURES_DIR, 'foro-italico-roma.html'), 'utf8'),
      CANTEEN_BY_ID['foro-italico'],
    );
    const sette = parseCimasHtml(
      readFileSync(path.join(FIXTURES_DIR, 'sette-sale.html'), 'utf8'),
      CANTEEN_BY_ID['sette-sale'],
    );

    const h1 = computeWeekContentHash({
      weekId: '2026-W50',
      mondayDate: '2026-12-07',
      sundayDate: '2026-12-13',
      vivendaWeekNumber: 2,
      canteens: { 'foro-italico': foro, 'sette-sale': sette },
    });

    const h2 = computeWeekContentHash({
      weekId: '2026-W50',
      mondayDate: '2026-12-07',
      sundayDate: '2026-12-13',
      vivendaWeekNumber: 2,
      canteens: { 'sette-sale': sette, 'foro-italico': foro },
    });

    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
  });
});
