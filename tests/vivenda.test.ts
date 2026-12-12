import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CANTEEN_BY_ID } from '../src/lib/canteens';
import type { VivendaConfig, VivendaDataset } from '../src/lib/types';
import { buildVivendaCanteenWeekMenu, getVivendaWeekNumber } from '../src/lib/vivenda';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const config = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'vivenda-config.json'), 'utf8'),
) as VivendaConfig;
const dataset = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'vivenda-winter-2026.json'), 'utf8'),
) as VivendaDataset;

describe('Vivenda 4-week cycle', () => {
  it('calcola correttamente la settimana nel ciclo di 4 settimane', () => {
    expect(getVivendaWeekNumber('2026-12-07', config)).toBe(2);
    expect(getVivendaWeekNumber('2026-12-12', config)).toBe(2);
    expect(getVivendaWeekNumber('2026-12-14', config)).toBe(3);
    expect(getVivendaWeekNumber('2026-12-21', config)).toBe(4);
    expect(getVivendaWeekNumber('2026-12-28', config)).toBe(1);
    expect(getVivendaWeekNumber('2027-01-04', config)).toBe(2);
    expect(getVivendaWeekNumber('2026-11-30', config)).toBe(1);
    expect(getVivendaWeekNumber('2026-11-23', config)).toBe(4);
  });

  it('contiene tutte le 4 settimane complete da Lunedì a Venerdì senza scambiare Mercoledì/Giovedì in Settimana 3', () => {
    expect(dataset.weeks).toHaveLength(4);
    for (const week of dataset.weeks) {
      expect(week.days).toHaveLength(5);
      for (const day of week.days) {
        expect(day.primi).toHaveLength(4);
        expect(day.secondi).toHaveLength(3);
        expect(day.contorni).toHaveLength(3);
      }
    }

    // Verifica giornate vegetariane dal PDF
    expect(dataset.weeks[0].days.filter((d) => d.vegetarianDay).map((d) => d.dayOfWeek)).toEqual([3]);
    expect(dataset.weeks[1].days.filter((d) => d.vegetarianDay).map((d) => d.dayOfWeek)).toEqual([4]);
    expect(dataset.weeks[2].days.filter((d) => d.vegetarianDay).map((d) => d.dayOfWeek)).toEqual([5]);
    expect(dataset.weeks[3].days.filter((d) => d.vegetarianDay).map((d) => d.dayOfWeek)).toEqual([2]);

    // Verifica esplicita Settimana III Mercoledì vs Giovedì
    const w3Wed = dataset.weeks[2].days[2];
    const w3Thu = dataset.weeks[2].days[3];
    expect(w3Wed.primi.map((p) => p.name)).toContain('Pasta funghi e piselli');
    expect(w3Wed.secondi.map((s) => s.name)).toContain('Pollo alla cacciatora');
    expect(w3Thu.primi.map((p) => p.name)).toContain('Tonnarelli al sugo di brasato');
    expect(w3Thu.primi.map((p) => p.name)).toContain('Pasta al pesto genovese');
  });

  it('applica orario 11:45 a Castro Laurenziano e chiude nelle festività configurate', () => {
    const castro = buildVivendaCanteenWeekMenu(
      CANTEEN_BY_ID['castro-laurenziano'],
      '2026-12-07',
      dataset,
      config,
    );

    expect(castro.vivendaWeekNumber).toBe(2);
    expect(castro.schedule[1]?.pranzo).toEqual({ open: '11:45', close: '15:00' });
    expect(castro.days[1].date).toBe('2026-12-08');
    expect(castro.days[1].meals.pranzo?.available).toBe(false);
    expect(castro.days[1].meals.pranzo?.closedReason).toContain('Immacolata');
    expect(castro.days[2].meals.pranzo?.available).toBe(true);
  });
});
