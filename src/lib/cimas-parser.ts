/**
 * Parser HTML per le pagine settimanali di CIMAS Ristorazione (sedi di Roma: De Lollis,
 * Casal Bertone, Sette Sale, Foro Italico, Città Metropolitana, CONI). Gestisce le variazioni
 * reali tra sedi: tag `<strong>`, apici `<sup>`, marcatore surgelato `*`, calorie con formati
 * diversi (`kcal`/`ckal`), allergeni con `/` o `-`, refusi come `59`, giorni festivi e turni effettivi.
 */

import * as cheerio from 'cheerio';
import { COURSE_LABELS } from './canteens';
import { isGenericDishName, normalizeDishKey } from './dish-db';
import { addDaysToIso, formatUtcIsoDate, getMondayOfDate, parseIsoDateUtc } from './time';
import type {
  CanteenMetadata,
  CanteenWeekMenu,
  CourseCategory,
  CourseGroup,
  DayMenu,
  Dish,
  DishTag,
  MealMenu,
  MealType,
  TimeWindow,
  WeekSchedule,
} from './types';

const ITALIAN_MONTH_MAP: Record<string, number> = {
  gennaio: 1,
  febbraio: 2,
  marzo: 3,
  aprile: 4,
  maggio: 5,
  giugno: 6,
  luglio: 7,
  agosto: 8,
  settembre: 9,
  ottobre: 10,
  novembre: 11,
  dicembre: 12,
};

const DAY_NAME_MAP: Record<string, { num: number; canonical: string }> = {
  lunedi: { num: 1, canonical: 'Lunedì' },
  martedi: { num: 2, canonical: 'Martedì' },
  mercoledi: { num: 3, canonical: 'Mercoledì' },
  giovedi: { num: 4, canonical: 'Giovedì' },
  venerdi: { num: 5, canonical: 'Venerdì' },
  sabato: { num: 6, canonical: 'Sabato' },
  domenica: { num: 7, canonical: 'Domenica' },
};

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function cleanSpaces(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Converte una data testuale italiana (es. `"09 Dicembre 2026"`) in formato ISO `YYYY-MM-DD`. */
export function parseItalianDateText(rawDate: string): string | null {
  const clean = cleanSpaces(rawDate);
  const match = clean.match(/^(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const monthName = stripAccents(match[2]).toLowerCase();
  const month = ITALIAN_MONTH_MAP[monthName];
  const year = Number(match[3]);

  if (!month || day < 1 || day > 31 || year < 2020) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Mappa il titolo `<h5>` della portata nella categoria normalizzata interna. */
function mapCourseHeading(rawHeading: string): CourseCategory | null {
  const normalized = stripAccents(cleanSpaces(rawHeading)).toLowerCase();
  if (!normalized) return null;
  if (normalized.includes('primi')) return 'primi';
  if (normalized.includes('secondi')) return 'secondi';
  if (normalized.includes('contorni')) return 'contorni';
  if (normalized.includes('pizza')) return 'pizza';
  if (normalized.includes('extra')) return 'extra';
  if (normalized.includes('a scelta') || normalized === 'scelta') return 'a_scelta';
  return null;
}

/** Riconosce i pannelli festivi (es. `"Chiuso per Festività"` / `"CHIUSURA PER FESTIVITA'"`). */
function isClosedHeading(rawHeading: string): boolean {
  const normalized = stripAccents(cleanSpaces(rawHeading)).toLowerCase();
  return /chius[oa]|chiusura|festivit/.test(normalized);
}

/**
 * Estrae i tag dietetici dai nodi `<strong>` (es. `Vegano`, `Vegetariano`, `Regionale`, `R`).
 * `isTagOnly` impedisce di rimuovere `<strong>` se un domani contenesse parte del nome del piatto.
 */
function parseStrongTags(strongText: string): { tags: DishTag[]; isTagOnly: boolean } {
  const clean = cleanSpaces(strongText);
  const tags: DishTag[] = [];

  if (/\bvegan[oa]\b/i.test(clean)) tags.push('vegano');
  if (/\bvegetarian[oa]\b/i.test(clean)) tags.push('vegetariano');
  if (/\bregionale\b/i.test(clean) || /\bR\b/.test(clean)) tags.push('regionale');

  const isTagOnly =
    /^[\s:/,\-]*(?:vegan[oa]|vegetarian[oa]|regionale|r)(?:[\s/,\-:]+(?:vegan[oa]|vegetarian[oa]|regionale|r))*[\s:/,\-]*$/i.test(
      clean,
    );

  return { tags, isTagOnly };
}

/**
 * Estrae i codici allergeni SOLO dalla parte finale della riga (dopo eventuali `kcal`),
 * così numeri dentro al nome del piatto (es. `"Pasta ai 4 Formaggi"`) non vengono toccati.
 */
function extractTrailingAllergens(text: string): { textWithoutAllergens: string; allergens: number[] } {
  const match = text.match(/\s+(\d+(?:\s*[/\-]\s*\d+)*\s*[/\-]?)\s*$/);
  if (!match || match.index === undefined) {
    return { textWithoutAllergens: text, allergens: [] };
  }

  const block = match[1].trim();
  const hasSeparator = /[\/\-]/.test(block);
  const tokens = block
    .split(/[\/\-]/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return { textWithoutAllergens: text, allergens: [] };
  }

  const parsed: number[] = [];
  for (const token of tokens) {
    const num = Number(token);
    if (!Number.isInteger(num)) {
      return { textWithoutAllergens: text, allergens: [] };
    }
    if (num >= 1 && num <= 14) {
      parsed.push(num);
    } else if (hasSeparator && token.length === 2) {
      // Gestisce refusi occasionali di CIMAS come "59" al posto di "5/9" dentro la lista allergeni
      const d1 = Number(token[0]);
      const d2 = Number(token[1]);
      if (d1 >= 1 && d2 >= 1) {
        parsed.push(d1, d2);
      } else {
        return { textWithoutAllergens: text, allergens: [] };
      }
    } else if (hasSeparator && token.length === 3) {
      // Gestisce refusi occasionali di CIMAS come "101" al posto di "10-1" dentro la lista allergeni
      const firstTwo = Number(token.slice(0, 2));
      const lastOne = Number(token.slice(2));
      const firstOne = Number(token[0]);
      const lastTwo = Number(token.slice(1));
      if (firstTwo >= 10 && firstTwo <= 14 && lastOne >= 1 && lastOne <= 9) {
        parsed.push(firstTwo, lastOne);
      } else if (firstOne >= 1 && firstOne <= 9 && lastTwo >= 10 && lastTwo <= 14) {
        parsed.push(firstOne, lastTwo);
      } else {
        return { textWithoutAllergens: text, allergens: [] };
      }
    } else {
      return { textWithoutAllergens: text, allergens: [] };
    }
  }

  const uniqueSorted = Array.from(new Set(parsed)).sort((a, b) => a - b);
  return {
    textWithoutAllergens: text.slice(0, match.index).trim(),
    allergens: uniqueSorted,
  };
}

type CheerioNode = Parameters<cheerio.CheerioAPI>[0];

/** Analizza un singolo elemento `<li>` di CIMAS separando nome, tag, calorie e allergeni. */
export function parseCimasDishElement($: cheerio.CheerioAPI, liEl: CheerioNode): Dish | null {
  const $clone = $(liEl).clone();
  const rawText = cleanSpaces($(liEl).text());
  if (!rawText) return null;

  const tagSet = new Set<DishTag>();

  $clone.find('strong').each((_, strongEl) => {
    const strongText = cleanSpaces($(strongEl).text());
    const { tags, isTagOnly } = parseStrongTags(strongText);
    for (const tag of tags) tagSet.add(tag);
    if (isTagOnly) {
      $(strongEl).remove();
    }
  });

  // Inserisce uno spazio prima dei tag `<sup>` foglia (usati su CONI, anche annidati)
  // così i codici allergeni restano separati dal nome del piatto
  $clone.find('sup').each((_, supEl) => {
    if ($(supEl).find('sup').length === 0) {
      $(supEl).before(' ');
    }
  });

  let working = cleanSpaces($clone.text());
  if (!working) return null;

  // Estrae le calorie (gestisce anche refusi come "260ckal", "150kcqal", maiuscole "340KCAL" o "(350kcal)")
  let kcal: number | undefined;
  const kcalRegex = /(?:\(\s*)?(\d{2,4})\s*(?:kcal|ckal|kcqal)(?:\s*\))?/gi;
  working = working.replace(kcalRegex, (_, digits: string) => {
    const parsed = Number(digits);
    if (parsed >= 20 && parsed <= 3000) {
      kcal = parsed;
    }
    return ' ';
  });

  working = cleanSpaces(working.replace(/\(\s*\)/g, ' '));

  // Estrae gli allergeni finali (supporta 1/3/6, 1-3-6, slash finale "/", codice singolo "12")
  const { textWithoutAllergens, allergens } = extractTrailingAllergens(working);
  working = textWithoutAllergens;

  // Rileva il marcatore `*` (prodotto surgelato, es. Città Metropolitana) e ripulisce il nome canonico
  if (/\*/.test(working)) {
    tagSet.add('surgelato');
    working = cleanSpaces(working.replace(/\s*\*\s*/g, ' '));
  }

  // Ripulisce punteggiatura residua o spazi interni alle parentesi
  working = working
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/^[\s:,\-]+|[\s:,\-/]+$/g, '');
  working = cleanSpaces(working);

  if (!working) return null;

  if (/\bbio\b/i.test(working)) {
    tagSet.add('bio');
  }

  return {
    name: working,
    normalizedKey: normalizeDishKey(working),
    tags: Array.from(tagSet).sort(),
    allergens,
    ...(kcal !== undefined ? { kcal } : {}),
    isGeneric: isGenericDishName(working),
    raw: rawText,
  };
}

function parseTimeWindowMatch(
  text: string,
  keyword: 'pranzo' | 'cena',
): TimeWindow | undefined {
  const re = new RegExp(
    `${keyword}\\s+dalle\\s+(\\d{1,2})[:.](\\d{2})\\s+alle\\s+(\\d{1,2})[:.](\\d{2})`,
    'i',
  );
  const m = text.match(re);
  if (!m) return undefined;

  const open = `${m[1].padStart(2, '0')}:${m[2]}`;
  const close = `${m[3].padStart(2, '0')}:${m[4]}`;
  return { open, close };
}

/**
 * Ricostruisce gli orari giornalieri combinando il testo di `.orari-mense` con i tab realmente
 * presenti in ogni giorno (es. il sabato di De Lollis e Casal Bertone ha solo Pranzo).
 */
function parseScheduleFromPage(
  hoursText: string,
  days: DayMenu[],
  fallbackSchedule: WeekSchedule,
): WeekSchedule {
  let pranzoWin = parseTimeWindowMatch(hoursText, 'pranzo');
  let cenaWin = parseTimeWindowMatch(hoursText, 'cena');

  // Sedi a turno unico (es. Città Metropolitana) indicano solo "Dalle 12:30 alle 15:30" senza parola Pranzo/Cena
  if (!pranzoWin && !cenaWin) {
    const genericMatch = hoursText.match(
      /\bdalle\s+(\d{1,2})[:.](\d{2})\s+alle\s+(\d{1,2})[:.](\d{2})/i,
    );
    if (genericMatch) {
      const openHour = Number(genericMatch[1]);
      const win: TimeWindow = {
        open: `${genericMatch[1].padStart(2, '0')}:${genericMatch[2]}`,
        close: `${genericMatch[3].padStart(2, '0')}:${genericMatch[4]}`,
      };
      if (openHour < 17) {
        pranzoWin = win;
      } else {
        cenaWin = win;
      }
    }
  }

  if (days.length === 0) return fallbackSchedule;

  const schedule: WeekSchedule = {};
  for (const day of days) {
    const fbDay = fallbackSchedule[day.dayOfWeek] ?? {};
    const entry: { pranzo?: TimeWindow; cena?: TimeWindow } = {};

    if (day.meals.pranzo !== undefined) {
      entry.pranzo = pranzoWin ?? fbDay.pranzo;
    }
    if (day.meals.cena !== undefined) {
      entry.cena = cenaWin ?? fbDay.cena;
    }

    if (entry.pranzo || entry.cena) {
      schedule[day.dayOfWeek] = entry;
    }
  }

  return schedule;
}

function parsePane($: cheerio.CheerioAPI, paneEl: CheerioNode): MealMenu {
  const $pane = $(paneEl);
  const coursesByCategory = new Map<CourseCategory, Dish[]>();
  let closedReason: string | undefined;

  let currentCategory: CourseCategory | null = null;
  $pane.children().each((_, child) => {
    const tagName = 'tagName' in child ? child.tagName?.toLowerCase() : undefined;
    if (tagName === 'h5') {
      const heading = cleanSpaces($(child).text());
      if (!heading) {
        currentCategory = null;
        return;
      }
      if (isClosedHeading(heading)) {
        closedReason = heading;
        currentCategory = null;
        return;
      }
      currentCategory = mapCourseHeading(heading);
    } else if (tagName === 'ul' && currentCategory) {
      const dishes: Dish[] = [];
      $(child)
        .find('li')
        .each((__, liEl) => {
          const dish = parseCimasDishElement($, liEl);
          if (dish) dishes.push(dish);
        });
      if (dishes.length > 0) {
        const existing = coursesByCategory.get(currentCategory) ?? [];
        coursesByCategory.set(currentCategory, [...existing, ...dishes]);
      }
    }
  });

  const courses: CourseGroup[] = [];
  for (const [category, dishes] of coursesByCategory.entries()) {
    courses.push({
      category,
      label: COURSE_LABELS[category],
      dishes,
    });
  }

  if (courses.length === 0) {
    return {
      available: false,
      closedReason: closedReason ?? 'Menù non disponibile',
      courses: [],
    };
  }

  return {
    available: true,
    courses,
  };
}

/**
 * Estrae orari sintetici ed eventuali note di servizio dal blocco `.orari-mense`.
 * Sulle pagine compatte mantiene la riga singola; su sedi estese con elenchi puntati
 * (es. Città Metropolitana) separa gli orari dal testo descrittivo.
 */
function extractOrariParts(
  $: cheerio.CheerioAPI,
  $orari: ReturnType<cheerio.CheerioAPI>,
): { rawHoursText: string; hoursText: string; orariNotes?: string } {
  if ($orari.length === 0) {
    return { rawHoursText: '', hoursText: '' };
  }

  const rawHoursText = cleanSpaces($orari.text());
  if ($orari.find('ul').length === 0 && rawHoursText.length <= 220) {
    const hoursText = rawHoursText
      .replace(/\s+Pranzo\s+dalle/i, ' · Pranzo dalle')
      .replace(/\s+Cena\s+dalle/i, ' · Cena dalle');
    return { rawHoursText, hoursText };
  }

  let hoursIndex = -1;
  let hoursText = '';
  const childBlocks: Array<{ idx: number; tag: string; text: string }> = [];

  $orari.children().each((idx, child) => {
    const tag = ('tagName' in child ? child.tagName?.toLowerCase() : '') ?? '';
    if (tag === 'ul' || tag === 'ol') {
      const items = $(child)
        .find('li')
        .map((_, li) => cleanSpaces($(li).text()))
        .get()
        .filter(Boolean);
      if (items.length > 0) {
        childBlocks.push({ idx, tag, text: items.map((item) => `• ${item}`).join(' ') });
      }
      return;
    }

    const $clone = $(child).clone();
    $clone.find('br').replaceWith(' · ');
    const text = cleanSpaces($clone.text())
      .replace(/\s*·\s*/g, ' · ')
      .replace(/^(?:·\s*)+|(?:\s*·)+$/g, '');
    if (!text) return;

    if (
      hoursIndex === -1 &&
      (/\bdalle\s+\d{1,2}[:.]\d{2}/i.test(text) || /\b(?:pranzo|cena)\b/i.test(text))
    ) {
      hoursIndex = idx;
      hoursText = text;
    }
    childBlocks.push({ idx, tag, text });
  });

  if (hoursIndex === -1 && childBlocks.length > 0) {
    hoursIndex = childBlocks[0].idx;
    hoursText = childBlocks[0].text;
  }

  const noteParts = childBlocks
    .filter((b) => b.idx !== hoursIndex && !/^ci\s+trovi\s+in\b/i.test(b.text))
    .map((b) => b.text);

  return {
    rawHoursText,
    hoursText: hoursText || rawHoursText,
    orariNotes: noteParts.length > 0 ? noteParts.join(' ') : undefined,
  };
}

/** Estrae eventuali note operative dal box `.jumbotron` ignorando la legenda allergeni ripetitiva. */
function extractNotes(jumbotronText: string, fallbackNotes?: string): string | undefined {
  if (!jumbotronText) return fallbackNotes;
  const parts = jumbotronText.split(/\b(?:LISTA\s+ALLERGENI|Legenda\s+Allergeni)\b/i);
  const beforeLegend = cleanSpaces(parts[0] ?? '');
  if (!beforeLegend) return fallbackNotes;
  // Mantiene le note operative utili (es. take-away/gluten-free) e filtra l'informativa standard
  if (
    /^Le informazioni circa la presenza di sostanze o prodotti che provocano allergie/i.test(
      beforeLegend,
    )
  ) {
    return fallbackNotes;
  }
  return beforeLegend;
}

/** Funzione principale: parsa l'intera pagina HTML CIMAS in un oggetto `CanteenWeekMenu`. */
export function parseCimasHtml(
  html: string,
  canteen: CanteenMetadata,
): CanteenWeekMenu {
  const $ = cheerio.load(html);
  const $page = $('.page-menu-mense').first();

  if ($page.length === 0) {
    throw new Error(`Struttura CIMAS non trovata per ${canteen.id}`);
  }

  let weekLabel = '';
  $page.find('.hentry-header h5, h1, h2, h3, h4, h5, p').each((_, el) => {
    const txt = cleanSpaces($(el).text());
    if (!weekLabel && /^Settimana\s+dal\b/i.test(txt) && txt.length < 100) {
      weekLabel = txt;
    }
  });

  const { rawHoursText, hoursText, orariNotes } = extractOrariParts(
    $,
    $page.find('.orari-mense').first(),
  );

  const jumbotronText = cleanSpaces($page.find('.jumbotron').first().text());
  const notes = extractNotes(jumbotronText, orariNotes ?? canteen.defaultNotes);

  const days: DayMenu[] = [];
  let inferredMonday: string | null = null;

  $page.find('.day-menu').each((idx, dayEl) => {
    const $day = $(dayEl);
    const rawDayName = cleanSpaces($day.find('.day').first().text());
    const rawDateText = cleanSpaces($day.find('.date').first().text());

    const dayKey = stripAccents(rawDayName).toLowerCase();
    const dayMeta = DAY_NAME_MAP[dayKey];
    const dayOfWeek = dayMeta?.num ?? idx + 1;
    const dayName = dayMeta?.canonical ?? rawDayName;

    let isoDate = parseItalianDateText(rawDateText);
    if (isoDate && !inferredMonday) {
      inferredMonday = getMondayOfDate(isoDate);
    }
    if (!isoDate && inferredMonday) {
      isoDate = addDaysToIso(inferredMonday, dayOfWeek - 1);
    }
    if (!isoDate) {
      isoDate = formatUtcIsoDate(parseIsoDateUtc('2026-01-05'));
    }

    const meals: DayMenu['meals'] = {};

    const $tabLinks = $day.find('.menu-nav-tabs a');
    $tabLinks.each((_, linkEl) => {
      const href = $(linkEl).attr('href') ?? '';
      const tabText = stripAccents(cleanSpaces($(linkEl).text())).toLowerCase();
      const targetId = href.replace(/^#/, '');

      const mealType: MealType | null = tabText.includes('pranzo') || targetId.startsWith('pranzo')
        ? 'pranzo'
        : tabText.includes('cena') || targetId.startsWith('cena')
          ? 'cena'
          : null;

      if (!mealType) return;

      const $pane = targetId
        ? $day.find(`.tab-pane#${targetId}`).first()
        : $day.find('.tab-pane').eq(mealType === 'pranzo' ? 0 : 1);

      if ($pane.length > 0) {
        meals[mealType] = parsePane($, $pane.get(0)!);
      }
    });

    days.push({
      date: isoDate,
      dayOfWeek,
      dayName,
      meals,
    });
  });

  if (days.length === 0) {
    // Rileva avvisi ufficiali di chiusura prolungata (es. festività natalizie dal 20 dicembre al 6 gennaio)
    const fullText = cleanSpaces($page.text());
    if (/chius[ao]|festivit|natalizi|buone feste/i.test(fullText)) {
      let closureMessage = '';
      $page.find('p, h4, h5, div').each((_, el) => {
        if (closureMessage) return;
        const txt = cleanSpaces($(el).text());
        if (
          /chius[ao]/i.test(txt) &&
          txt.length >= 20 &&
          txt.length <= 400 &&
          $(el).children('p, div, h4, h5').length === 0
        ) {
          closureMessage = txt;
        }
      });

      const rangeMatch = weekLabel.match(
        /dal\s+(.+?)\s+al\s+(.+)$/i,
      );
      const startDate = rangeMatch ? parseItalianDateText(rangeMatch[1]) : null;
      const endDate = rangeMatch ? parseItalianDateText(rangeMatch[2]) : null;
      const fallbackMessage =
        closureMessage || 'La mensa è chiusa per le festività.';

      if (startDate && endDate) {
        return {
          canteenId: canteen.id,
          provider: 'cimas',
          weekLabel,
          hoursText: hoursText || canteen.defaultHoursSummary,
          schedule: canteen.defaultSchedule,
          ...(notes ? { notes } : {}),
          days: [],
          sourceStatus: 'live',
          closure: {
            startDate,
            endDate,
            reopenDate: addDaysToIso(endDate, 1),
            message: fallbackMessage,
          },
        };
      }
    }

    throw new Error(`Nessun giorno trovato nel menù CIMAS per ${canteen.id}`);
  }

  const schedule = parseScheduleFromPage(rawHoursText, days, canteen.defaultSchedule);

  return {
    canteenId: canteen.id,
    provider: 'cimas',
    weekLabel: weekLabel || `Settimana dal ${days[0].date}`,
    hoursText: hoursText || canteen.defaultHoursSummary,
    schedule,
    ...(notes ? { notes } : {}),
    days,
    sourceStatus: 'live',
  };
}
