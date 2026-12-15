import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CANTEEN_BY_ID } from '../src/lib/canteens';
import { parseCimasHtml } from '../src/lib/cimas-parser';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests', 'fixtures');

function loadFixture(filename: string): string {
  return readFileSync(path.join(FIXTURES_DIR, filename), 'utf8');
}

function getAllDishes(weekMenu: ReturnType<typeof parseCimasHtml>) {
  return weekMenu.days.flatMap((d) =>
    (['pranzo', 'cena'] as const).flatMap((meal) =>
      (d.meals[meal]?.courses ?? []).flatMap((c) => c.dishes),
    ),
  );
}

describe('parseCimasHtml', () => {
  it('parsa De Lollis (universita-roma-1) gestendo festività, sabato, kcal, typo ckal e 59->5,9', () => {
    const menu = parseCimasHtml(
      loadFixture('universita-roma-1.html'),
      CANTEEN_BY_ID['de-lollis'],
    );

    expect(menu.weekLabel).toContain('07 Dicembre 2026');
    expect(menu.days).toHaveLength(6);

    // Lun 7 e Mar 8 Dicembre chiusi per festività
    expect(menu.days[0].meals.pranzo?.available).toBe(false);
    expect(menu.days[0].meals.pranzo?.closedReason).toMatch(/festivit/i);
    expect(menu.days[1].meals.pranzo?.available).toBe(false);

    // Sabato solo pranzo, nessuna cena
    const saturday = menu.days[5];
    expect(saturday.dayName).toBe('Sabato');
    expect(saturday.meals.pranzo?.available).toBe(true);
    expect(saturday.meals.cena).toBeUndefined();
    expect(menu.schedule[6]?.pranzo).toEqual({ open: '11:45', close: '15:00' });
    expect(menu.schedule[6]?.cena).toBeUndefined();
    expect(menu.schedule[3]?.cena).toEqual({ open: '18:45', close: '21:00' });

    const allDishes = getAllDishes(menu);

    const farfalle = allDishes.find((d) => d.name.includes('Farfalle al pesto'));
    expect(farfalle).toBeDefined();
    expect(farfalle?.tags).toEqual(expect.arrayContaining(['vegetariano', 'regionale']));
    expect(farfalle?.kcal).toBe(500);
    expect(farfalle?.allergens).toEqual(expect.arrayContaining([1, 3, 5, 6, 7, 8, 9, 10, 13]));
    expect(farfalle?.allergens.every((a) => a >= 1 && a <= 14)).toBe(true);

    const pastaCeci = allDishes.find((d) => d.name.includes('Pasta e ceci'));
    expect(pastaCeci?.tags).toEqual(expect.arrayContaining(['vegano', 'bio']));
    expect(pastaCeci?.kcal).toBe(450);
    expect(pastaCeci?.allergens).toEqual([1, 6, 9, 10, 11, 13]);

    const ghiotta = allDishes.find((d) => d.name.includes('Patate alla ghiotta'));
    expect(ghiotta?.kcal).toBe(260);

    const frittata = allDishes.find((d) => d.name.includes('Frittata con patate'));
    expect(frittata?.kcal).toBe(340);
    expect(frittata?.tags).toEqual(expect.arrayContaining(['vegetariano', 'bio']));

    const seppie = allDishes.find((d) => d.name.includes('Seppie alla mediterranea'));
    expect(seppie?.allergens).toEqual([2, 4, 12, 14]);
    expect(seppie?.kcal).toBe(210);

    const pizzaVeg = allDishes.find(
      (d) => d.name === 'Pizza del giorno' && d.tags.includes('vegetariano'),
    );
    expect(pizzaVeg?.isGeneric).toBe(true);
  });

  it('parsa Casal Bertone senza confondere "4 Formaggi" con gli allergeni', () => {
    const menu = parseCimasHtml(
      loadFixture('casal-bertone.html'),
      CANTEEN_BY_ID['casal-bertone'],
    );

    expect(menu.days).toHaveLength(6);
    expect(menu.schedule[3]?.pranzo).toEqual({ open: '12:00', close: '15:00' });
    expect(menu.schedule[3]?.cena).toEqual({ open: '19:00', close: '21:00' });
    expect(menu.schedule[6]?.cena).toBeUndefined();

    const allDishes = getAllDishes(menu);
    const quattroFormaggi = allDishes.find((d) => d.name.includes('4 Formaggi'));
    expect(quattroFormaggi?.name).toBe('Pasta ai 4 Formaggi');
    expect(quattroFormaggi?.allergens).toEqual([1, 3, 5, 6, 7, 10, 13]);

    const zucchine = allDishes.find((d) => d.name === 'Zucchine al Gratin');
    expect(zucchine?.allergens).toEqual([1]);

    const lenticchie = allDishes.find((d) => d.name === 'Lenticchie');
    expect(lenticchie?.allergens).toEqual([9]);

    const merPranzoCourses = menu.days[2].meals.pranzo?.courses.map((c) => c.category);
    expect(merPranzoCourses).toEqual(['primi', 'secondi', 'contorni', 'extra', 'a_scelta']);
  });

  it('parsa Sette Sale solo a pranzo Lun–Ven', () => {
    const menu = parseCimasHtml(
      loadFixture('sette-sale.html'),
      CANTEEN_BY_ID['sette-sale'],
    );

    expect(menu.days).toHaveLength(5);
    expect(menu.schedule[3]?.pranzo).toEqual({ open: '12:00', close: '15:00' });
    expect(menu.schedule[3]?.cena).toBeUndefined();
    expect(menu.schedule[6]).toBeUndefined();

    const allDishes = getAllDishes(menu);
    const marsala = allDishes.find((d) => d.name.includes('Arrosto di maiale al marsala'));
    expect(marsala?.allergens).toEqual([12]);

    const aScelta = menu.days[2].meals.pranzo?.courses.find(
      (c) => c.category === 'a_scelta',
    );
    expect(aScelta?.dishes.length).toBeGreaterThan(0);
  });

  it('parsa Foro Italico estraendo tag <strong> (Vegano, Vegetariano R, R Vegano, R) e Bio', () => {
    const menu = parseCimasHtml(
      loadFixture('foro-italico-roma.html'),
      CANTEEN_BY_ID['foro-italico'],
    );

    expect(menu.days).toHaveLength(5);
    const allDishes = getAllDishes(menu);

    const zuppa = allDishes.find((d) => d.name === 'Zuppa di farro');
    expect(zuppa?.tags).toEqual(['vegano']);
    expect(zuppa?.kcal).toBe(350);
    expect(zuppa?.allergens).toEqual([1, 6, 9, 10, 11, 13]);

    const pesto = allDishes.find((d) => d.name === 'Farfalle al pesto');
    expect(pesto?.tags).toEqual(expect.arrayContaining(['vegetariano', 'regionale']));
    expect(pesto?.kcal).toBe(500);

    const ceci = allDishes.find((d) => d.name === 'Pasta e ceci Bio');
    expect(ceci?.tags).toEqual(expect.arrayContaining(['bio', 'regionale', 'vegano']));
    expect(ceci?.kcal).toBe(450);

    const orecchiette = allDishes.find((d) => d.name === 'Orecchiette alla pugliese');
    expect(orecchiette?.tags).toEqual(['regionale']);

    const tofu = allDishes.find((d) => d.name.includes('Tofu e verdure'));
    expect(tofu?.tags).toEqual(expect.arrayContaining(['bio', 'vegano']));
    expect(tofu?.kcal).toBe(300);
  });

  it('parsa Città Metropolitana estraendo orario Lun–Gio 12:30–15:30, note e tag surgelato (*)', () => {
    const menu = parseCimasHtml(
      loadFixture('citta-metropolitana-roma.html'),
      CANTEEN_BY_ID['citta-metropolitana'],
    );

    expect(menu.days).toHaveLength(4);
    expect(menu.days[0].meals.pranzo?.available).toBe(false);
    expect(menu.days[0].meals.pranzo?.closedReason).toMatch(/festivit/i);
    expect(menu.days[2].meals.pranzo?.available).toBe(true);
    expect(menu.days[2].meals.cena).toBeUndefined();

    expect(menu.hoursText).toContain('12:30');
    expect(menu.hoursText).toContain('15:30');
    expect(menu.notes).toContain('MENU GRILL');
    expect(menu.schedule[3]?.pranzo).toEqual({ open: '12:30', close: '15:30' });
    expect(menu.schedule[5]).toBeUndefined();

    const allDishes = getAllDishes(menu);
    const lasagna = allDishes.find((d) => d.name === 'Lasagna ai carciofi');
    expect(lasagna).toBeDefined();
    expect(lasagna?.tags).toContain('surgelato');
    expect(lasagna?.allergens).toEqual([1, 3, 6, 7, 9, 10]);

    const ombrina = allDishes.find((d) =>
      d.name === 'Filetto di ombrina in crosta di patate',
    );
    expect(ombrina?.tags).toContain('surgelato');
    expect(ombrina?.allergens).toEqual([2, 4, 14]);

    const burger = allDishes.find((d) => d.name === 'Burger di verdure');
    expect(burger?.tags).toContain('surgelato');
    expect(burger?.allergens).toEqual([1, 6, 10]);
  });

  it('parsa CONI gestendo Lun–Dom Pranzo/Cena e tag <sup> anche annidati', () => {
    const menu = parseCimasHtml(loadFixture('coni.html'), CANTEEN_BY_ID.coni);

    expect(menu.days).toHaveLength(7);
    expect(menu.days[5].meals.cena?.available).toBe(true);
    expect(menu.days[6].dayName).toBe('Domenica');
    expect(menu.days[6].meals.pranzo?.available).toBe(true);
    expect(menu.days[6].meals.cena?.available).toBe(true);
    expect(menu.schedule[7]?.pranzo).toEqual({ open: '12:00', close: '14:30' });
    expect(menu.schedule[7]?.cena).toEqual({ open: '19:00', close: '21:00' });

    const allDishes = getAllDishes(menu);
    const orzotto = allDishes.find((d) => d.name === 'Orzotto con verdure');
    expect(orzotto).toBeDefined();
    expect(orzotto?.allergens).toEqual([1, 3, 7, 9]);

    const roastBeef = allDishes.find((d) => d.name === 'Roast-beef');
    expect(roastBeef).toBeDefined();
    expect(roastBeef?.allergens).toEqual([9, 12]);

    const risotto = allDishes.find((d) => d.name === 'Risotto ai 4 formaggi');
    expect(risotto).toBeDefined();
    expect(risotto?.allergens).toEqual([1, 7, 8, 12]);
  });

  it('gestisce refusi CIMAS come 150kcqal e 1-101-3-6-7-2-4-14', () => {
    const html = loadFixture('sette-sale.html').replace(
      /Arrosto di maiale al marsala[\s\S]*?<\/li>/,
      'Pennette al salmone 1-101-3-6-7-2-4-14</li><li>Broccoli BIO ripassati 150kcqal</li>',
    );
    const menu = parseCimasHtml(html, CANTEEN_BY_ID['sette-sale']);
    const dishes = getAllDishes(menu);

    const salmone = dishes.find((d) => d.name.startsWith('Pennette al salmone'));
    expect(salmone).toBeDefined();
    expect(salmone?.name).toBe('Pennette al salmone');
    expect(salmone?.allergens).toEqual([1, 2, 3, 4, 6, 7, 10, 14]);

    const broccoli = dishes.find((d) => d.name.startsWith('Broccoli BIO ripassati'));
    expect(broccoli).toBeDefined();
    expect(broccoli?.name).toBe('Broccoli BIO ripassati');
    expect(broccoli?.kcal).toBe(150);
    expect(broccoli?.tags).toContain('bio');
  });
});
