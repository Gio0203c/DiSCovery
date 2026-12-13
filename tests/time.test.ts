import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CANTEEN_BY_ID } from '../src/lib/canteens';
import { parseCimasHtml } from '../src/lib/cimas-parser';
import {
  formatShortItalianDateWithYear,
  formatWeekDateRange,
  getCanteenLiveStatus,
  getDefaultMealForRomeTime,
  getRomeNowParts,
} from '../src/lib/time';
import type { VivendaConfig, VivendaDataset } from '../src/lib/types';
import { buildVivendaCanteenWeekMenu } from '../src/lib/vivenda';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const FIXTURES_DIR = path.resolve(process.cwd(), 'tests', 'fixtures');

const config = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'vivenda-config.json'), 'utf8'),
) as VivendaConfig;
const dataset = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'vivenda-winter-2026.json'), 'utf8'),
) as VivendaDataset;

describe('Rome timezone & live canteen status', () => {
  const castro = buildVivendaCanteenWeekMenu(
    CANTEEN_BY_ID['castro-laurenziano'],
    '2026-12-07',
    dataset,
    config,
  );
  const romaTre = buildVivendaCanteenWeekMenu(
    CANTEEN_BY_ID['roma-tre'],
    '2026-12-07',
    dataset,
    config,
  );
  const deLollis = parseCimasHtml(
    readFileSync(path.join(FIXTURES_DIR, 'universita-roma-1.html'), 'utf8'),
    CANTEEN_BY_ID['de-lollis'],
  );
  const coni = parseCimasHtml(
    readFileSync(path.join(FIXTURES_DIR, 'coni.html'), 'utf8'),
    CANTEEN_BY_ID.coni,
  );

  it('rispetta apertura alle 11:45 per Castro Laurenziano vs 12:00 per Roma Tre', () => {
    // 2026-12-09 11:40 CET = 10:40 UTC
    const at1140 = getRomeNowParts(new Date('2026-12-09T10:40:00Z'));
    expect(getCanteenLiveStatus(castro, at1140).kind).toBe('opening_soon');
    expect(getCanteenLiveStatus(romaTre, at1140).kind).toBe('opening_soon');

    // 2026-12-09 11:50 CET = 10:50 UTC -> Castro open, Roma Tre still opening soon
    const at1150 = getRomeNowParts(new Date('2026-12-09T10:50:00Z'));
    expect(getCanteenLiveStatus(castro, at1150).kind).toBe('open');
    expect(getCanteenLiveStatus(romaTre, at1150).kind).toBe('opening_soon');

    // 2026-12-09 15:05 CET = 14:05 UTC -> lunch closed
    const at1505 = getRomeNowParts(new Date('2026-12-09T14:05:00Z'));
    expect(getCanteenLiveStatus(castro, at1505).kind).toBe('closed_now');
    expect(getCanteenLiveStatus(deLollis, at1505).label).toBe('Apre alle 18:45');
  });

  it('rileva correttamente festività, sabato e domenica', () => {
    // Martedì 8 dicembre (festivo) alle 13:00 CET
    const holidayNoon = getRomeNowParts(new Date('2026-12-08T12:00:00Z'));
    expect(getCanteenLiveStatus(castro, holidayNoon).kind).toBe('closed_holiday');
    expect(getCanteenLiveStatus(deLollis, holidayNoon).kind).toBe('closed_holiday');

    // Sabato 12 dicembre 19:30 CET -> De Lollis chiusa perché sabato fa solo pranzo
    const satEvening = getRomeNowParts(new Date('2026-12-12T18:30:00Z'));
    expect(getCanteenLiveStatus(deLollis, satEvening).kind).toBe('closed_now');
    expect(getDefaultMealForRomeTime(satEvening, 6)).toBe('pranzo');

    // Domenica 13 dicembre 12:30 CET -> De Lollis chiusa, CONI aperta per pranzo
    const sundayLunch = getRomeNowParts(new Date('2026-12-13T11:30:00Z'));
    expect(getCanteenLiveStatus(deLollis, sundayLunch).kind).toBe('closed_today');
    expect(getCanteenLiveStatus(coni, sundayLunch).kind).toBe('open');
  });

  it("formatta correttamente le date brevi italiane includendo l'anno", () => {
    expect(formatShortItalianDateWithYear('2026-12-12')).toBe('12 dic 2026');
    expect(formatShortItalianDateWithYear('2027-01-05')).toBe('5 gen 2027');
    expect(formatWeekDateRange('2026-12-14', '2026-12-20')).toBe('14–20 dic');
    expect(formatWeekDateRange('2026-12-28', '2027-01-03')).toBe('28 dic – 3 gen');
  });
});
