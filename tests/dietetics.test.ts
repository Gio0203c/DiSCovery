import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildDieteticsIndex, findDieteticSheet } from '../src/lib/dietetics';
import type { DieteticDataset } from '../src/lib/types';

const DATA_PATH = path.resolve(process.cwd(), 'data', 'castro-dietetics.json');
const dataset = JSON.parse(readFileSync(DATA_PATH, 'utf8')) as DieteticDataset;
const index = buildDieteticsIndex(dataset);

describe('Castro dietetics dataset & lookup', () => {
  it('contiene tutte le 248 ricette ufficiali estratte senza duplicati', () => {
    expect(dataset.recipes).toHaveLength(248);
    expect(index.size).toBe(248);
  });

  it('associa correttamente allergeni, grammature e kcal alle schede chiave', () => {
    const lasagna = findDieteticSheet('Lasagna', index);
    expect(lasagna).not.toBeNull();
    expect(lasagna?.nutrition.kcal).toBe(367);
    expect(lasagna?.allergens).toEqual([1, 3, 7]);
    expect(lasagna?.ingredients.length).toBeGreaterThanOrEqual(10);

    const gamberetti = findDieteticSheet('Pasta gamberetti e limone', index);
    expect(gamberetti?.allergens).toEqual([1, 2]);

    const totani = findDieteticSheet('Frittura di anelli di totano', index);
    expect(totani?.allergens).toEqual([1, 2, 4, 14]);

    const crostatina = findDieteticSheet('Crostatina', index);
    expect(crostatina?.allergens).toEqual([1, 3, 6, 7, 8, 10, 13]);
  });

  it('risolve gli alias semantici tra i menù settimanali e le tabelle ufficiali', () => {
    expect(findDieteticSheet('Pasta cacio e pepe', index)?.name).toBe('Tonnarelli cacio e pepe');
    expect(findDieteticSheet('Purè', index)?.name).toBe('Purea di patate');
    expect(findDieteticSheet('Hamburger di ceci', index)?.name).toBe('Burger di ceci');
    expect(findDieteticSheet('Scamorza ai ferri', index)?.name).toBe('Scamorza alla piastra');
  });
});
