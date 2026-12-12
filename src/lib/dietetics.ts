/**
 * Indice e risoluzione semantica delle tabelle dietetiche ufficiali di Castro Laurenziano (Vivenda).
 * Collega i nomi usati nei menù settimanali (Vivenda e CIMAS) alle 248 schede complete
 * con ingredienti, grammature, macronutrienti, micronutrienti e allergeni UE.
 */

import { normalizeDishKey } from './dish-db';
import type { DieteticDataset, DieteticSheet } from './types';

/**
 * Mappa di alias verificati tra i nomi brevi usati nei menù settimanali
 * e i corrispondenti titoli canonici presenti nel ricettario ufficiale Vivenda.
 */
export const VIVENDA_DIETETIC_ALIASES: Record<string, string> = {
  'arrosto di vitellone alle verdure': 'arrosto di bovino alle verdure',
  'brasato di spalla al vino': 'brasato di bovino',
  'chili di manzo': 'chili di carne',
  cicoria: 'cicoria al vapore',
  'cicoria a vapore': 'cicoria al vapore',
  'crema di carote con crostini': 'vellutata di carote con crostini',
  'fettine di maiale ai ferri': 'fettina di maiale ai ferri',
  'filetti di merluzzo in crosta di patate': 'merluzzo in crosta di patate',
  'fuselli di pollo al forno': 'cosce di pollo al forno',
  'gnocchetti al ragu': 'gnocchetti sardi al ragu',
  'hamburger di carote': 'burger di carote',
  'hamburger di ceci': 'burger di ceci',
  'hamburger di legumi': 'burger di legumi',
  'hamburger di verdure': 'burger di verdure',
  'insalata verde': 'insalata di lattuga',
  'mozzarella alla pizzaiola': 'medaglioni di mozzarella alla pizzaiola',
  'pasta ai quattro formaggi': 'gnocchetti sardi ai quattro formaggi',
  'pasta al pesto': 'gnocchetti sardi al pesto',
  'pasta al pesto genovese': 'gnocchetti sardi al pesto',
  'pasta al pomodoro e basilico': 'pasta pomodoro e basilico',
  'pasta aurora': 'gnocchetti sardi in salsa aurora',
  'pasta in salsa aurora': 'gnocchetti sardi in salsa aurora',
  'pasta cacio e pepe': 'tonnarelli cacio e pepe',
  'pasta con melanzane': 'pasta e melanzane',
  'pasta e broccoli': 'pasta con broccoli',
  'pasta e patate': 'pasta con patate',
  'pasta in crema di peperoni': 'pasta con peperoni',
  'pasta o riso al pomodoro': 'pasta al pomodoro',
  patate: 'patate al forno',
  'patate arrosto': 'patate al forno',
  'patate sabbiate': 'patate sabbiate agli aromi',
  'penne alla vodka': 'pasta alla vodka',
  'piselli brasati': 'piselli brasati con cipolla',
  'pollo al forno': 'cosce di pollo al forno',
  'polpettine di pesce': 'polpette di pesce',
  pure: 'purea di patate',
  'riso in bianco o pomodoro': 'riso in bianco',
  'salsicce in umido con polenta': 'salsicce in umido',
  'scamorza ai ferri': 'scamorza alla piastra',
  'spaghetti con vongole': 'pasta con le vongole',
  'spaghetti cozze e pecorino': 'pasta cozze e pecorino',
  'spaghetti tonno e olive': 'pasta al tonno e olive',
  "spezzatino di manzo all'arancia": "spezzatino all'arancia",
  spinaci: 'spinaci ripassati',
  'straccetti di manzo': 'straccetti di bovino',
  'straccetti di vitello': 'straccetti di bovino',
  'torta rustica': 'torta rustica con verdure',
  'torta rustica di verdure': 'torta rustica con verdure',
  'torta rustica vegetariana': 'torta rustica con verdure',
  'vellutata di carote': 'vellutata di carote con crostini',
  'wurstel e patatine fritte': 'wurstel e patatine',
};

/** Costruisce una mappa di ricerca rapida `normalizedKey -> DieteticSheet`. */
export function buildDieteticsIndex(
  dataset: DieteticDataset | null | undefined,
): Map<string, DieteticSheet> {
  const index = new Map<string, DieteticSheet>();
  if (!dataset) return index;

  for (const sheet of dataset.recipes) {
    index.set(sheet.normalizedKey, sheet);
  }
  return index;
}

/** Cerca la scheda dietetica ufficiale corrispondente al nome o chiave del piatto. */
export function findDieteticSheet(
  dishNameOrKey: string,
  index: Map<string, DieteticSheet>,
): DieteticSheet | null {
  if (!dishNameOrKey || index.size === 0) return null;

  const normalized = normalizeDishKey(dishNameOrKey);
  if (!normalized) return null;

  const direct = index.get(normalized);
  if (direct) return direct;

  const aliasTarget = VIVENDA_DIETETIC_ALIASES[normalized];
  if (aliasTarget) {
    return index.get(aliasTarget) ?? null;
  }

  return null;
}
