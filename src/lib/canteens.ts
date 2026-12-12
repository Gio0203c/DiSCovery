/**
 * Anagrafica delle 8 mense di Roma coperte dall'app (6 principali DiSCo Lazio + 2 sedi CIMAS aggiuntive)
 * e legenda ufficiale dei 14 allergeni UE.
 * Per le mense CIMAS gli orari di default fungono da fallback se la pagina sorgente non è raggiungibile.
 */

import type { CanteenId, CanteenMetadata, CourseCategory } from './types';

/** Elenco ordinato delle mense esposto nell'interfaccia utente. */
export const CANTEENS: CanteenMetadata[] = [
  {
    id: 'de-lollis',
    name: 'De Lollis',
    shortName: 'De Lollis',
    subtitle: 'Sapienza · Città Universitaria',
    address: 'Via Cesare De Lollis 24/b, Roma',
    area: 'San Lorenzo / Sapienza',
    provider: 'cimas',
    sourceUrl: 'https://www.cimasristorazione.com/menu-mense/universita-roma-1/',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Mensa+Universitaria+Via+Cesare+De+Lollis+24b+Roma',
    coords: { lat: 41.9009, lng: 12.5154 },
    defaultHoursSummary: 'Lun–Ven 11:45–15:00 · 18:45–21:00 · Sab 11:45–15:00',
    defaultSchedule: {
      1: { pranzo: { open: '11:45', close: '15:00' }, cena: { open: '18:45', close: '21:00' } },
      2: { pranzo: { open: '11:45', close: '15:00' }, cena: { open: '18:45', close: '21:00' } },
      3: { pranzo: { open: '11:45', close: '15:00' }, cena: { open: '18:45', close: '21:00' } },
      4: { pranzo: { open: '11:45', close: '15:00' }, cena: { open: '18:45', close: '21:00' } },
      5: { pranzo: { open: '11:45', close: '15:00' }, cena: { open: '18:45', close: '21:00' } },
      6: { pranzo: { open: '11:45', close: '15:00' } },
    },
    defaultNotes: 'Possibilità di servizio take away erogato nel rispetto dei due turni.',
  },
  {
    id: 'casal-bertone',
    name: 'Casal Bertone',
    shortName: 'Casal Bertone',
    subtitle: 'Residenza Universitaria · DiSCo',
    address: 'Via Cesare Ricotti 26, Roma',
    area: 'Casal Bertone',
    provider: 'cimas',
    sourceUrl: 'https://www.cimasristorazione.com/menu-mense/casal-bertone/',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Residenza+Universitaria+Casal+Bertone+Via+Cesare+Ricotti+26+Roma',
    coords: { lat: 41.8984, lng: 12.5353 },
    defaultHoursSummary: 'Lun–Ven 12:00–15:00 · 19:00–21:00 · Sab 12:00–15:00',
    defaultSchedule: {
      1: { pranzo: { open: '12:00', close: '15:00' }, cena: { open: '19:00', close: '21:00' } },
      2: { pranzo: { open: '12:00', close: '15:00' }, cena: { open: '19:00', close: '21:00' } },
      3: { pranzo: { open: '12:00', close: '15:00' }, cena: { open: '19:00', close: '21:00' } },
      4: { pranzo: { open: '12:00', close: '15:00' }, cena: { open: '19:00', close: '21:00' } },
      5: { pranzo: { open: '12:00', close: '15:00' }, cena: { open: '19:00', close: '21:00' } },
      6: { pranzo: { open: '12:00', close: '15:00' } },
    },
    defaultNotes:
      'Disponibile tutti i giorni vegetariano e mozzarella in sostituzione del primo, pasto gluten free solo su prenotazione.',
  },
  {
    id: 'castro-laurenziano',
    name: 'Castro Laurenziano',
    shortName: 'Castro Laur.',
    subtitle: 'Sapienza · Economia / Via del Castro Laurenziano',
    address: 'Via del Castro Laurenziano 9, Roma',
    area: 'Policlinico / Sapienza',
    provider: 'vivenda',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Mensa+Universitaria+Via+del+Castro+Laurenziano+9+Roma',
    coords: { lat: 41.9054, lng: 12.5184 },
    defaultHoursSummary: 'Lun–Ven 11:45–15:00 (solo pranzo)',
    defaultSchedule: {
      1: { pranzo: { open: '11:45', close: '15:00' } },
      2: { pranzo: { open: '11:45', close: '15:00' } },
      3: { pranzo: { open: '11:45', close: '15:00' } },
      4: { pranzo: { open: '11:45', close: '15:00' } },
      5: { pranzo: { open: '11:45', close: '15:00' } },
    },
    defaultNotes:
      'Menù ciclico Vivenda su 4 settimane. Legenda primi: C=Condito, V=Vegetariano, M=Minestra/Legumi, NML=Normale/In bianco. *Può contenere prodotti surgelati.',
  },
  {
    id: 'roma-tre',
    name: 'Roma Tre',
    shortName: 'Roma Tre',
    subtitle: 'Vasca Navale · Ingegneria / Marconi',
    address: 'Via della Vasca Navale 79, Roma',
    area: 'Marconi / San Paolo',
    provider: 'vivenda',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Mensa+Universitaria+Via+della+Vasca+Navale+79+Roma',
    coords: { lat: 41.8559, lng: 12.4699 },
    defaultHoursSummary: 'Lun–Ven 12:00–15:00 (solo pranzo)',
    defaultSchedule: {
      1: { pranzo: { open: '12:00', close: '15:00' } },
      2: { pranzo: { open: '12:00', close: '15:00' } },
      3: { pranzo: { open: '12:00', close: '15:00' } },
      4: { pranzo: { open: '12:00', close: '15:00' } },
      5: { pranzo: { open: '12:00', close: '15:00' } },
    },
    defaultNotes:
      'Menù ciclico Vivenda su 4 settimane. Legenda primi: C=Condito, V=Vegetariano, M=Minestra/Legumi, NML=Normale/In bianco. *Può contenere prodotti surgelati.',
  },
  {
    id: 'sette-sale',
    name: 'Sette Sale',
    shortName: 'Sette Sale',
    subtitle: 'Sapienza · San Pietro in Vincoli / Ingegneria',
    address: 'Via delle Sette Sale 29, Roma',
    area: 'Colle Oppio / Monti',
    provider: 'cimas',
    sourceUrl: 'https://www.cimasristorazione.com/menu-mense/sette-sale/',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Mensa+Universitaria+Via+delle+Sette+Sale+29+Roma',
    coords: { lat: 41.8931, lng: 12.4952 },
    defaultHoursSummary: 'Lun–Ven 12:00–15:00 (solo pranzo)',
    defaultSchedule: {
      1: { pranzo: { open: '12:00', close: '15:00' } },
      2: { pranzo: { open: '12:00', close: '15:00' } },
      3: { pranzo: { open: '12:00', close: '15:00' } },
      4: { pranzo: { open: '12:00', close: '15:00' } },
      5: { pranzo: { open: '12:00', close: '15:00' } },
    },
  },
  {
    id: 'foro-italico',
    name: 'Foro Italico',
    shortName: 'Foro Italico',
    subtitle: 'Università degli Studi di Roma "Foro Italico"',
    address: 'Piazza Lauro de Bosis 6, Roma',
    area: 'Foro Italico / Flaminio',
    provider: 'cimas',
    sourceUrl: 'https://www.cimasristorazione.com/menu-mense/foro-italico-roma/',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Mensa+Foro+Italico+Piazza+Lauro+de+Bosis+6+Roma',
    coords: { lat: 41.9301, lng: 12.4584 },
    defaultHoursSummary: 'Lun–Ven 12:00–15:00 (solo pranzo)',
    defaultSchedule: {
      1: { pranzo: { open: '12:00', close: '15:00' } },
      2: { pranzo: { open: '12:00', close: '15:00' } },
      3: { pranzo: { open: '12:00', close: '15:00' } },
      4: { pranzo: { open: '12:00', close: '15:00' } },
      5: { pranzo: { open: '12:00', close: '15:00' } },
    },
  },
  {
    id: 'citta-metropolitana',
    name: 'Città Metropolitana',
    shortName: 'Città Metro',
    subtitle: 'Roma Capitale · Punto Ristoro EUR',
    address: 'Via Giorgio Ribotta 41/43, Roma',
    area: 'EUR / Torrino',
    provider: 'cimas',
    secondary: true,
    sourceUrl: 'https://www.cimasristorazione.com/menu-mense/citta-metropolitana-roma/',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Via+Giorgio+Ribotta+41+Roma',
    coords: { lat: 41.8171, lng: 12.4569 },
    defaultHoursSummary: 'Lun–Gio 12:30–15:30 (solo pranzo)',
    defaultSchedule: {
      1: { pranzo: { open: '12:30', close: '15:30' } },
      2: { pranzo: { open: '12:30', close: '15:30' } },
      3: { pranzo: { open: '12:30', close: '15:30' } },
      4: { pranzo: { open: '12:30', close: '15:30' } },
    },
    defaultNotes:
      'Disponibili ogni giorno pasta/riso in bianco o al pomodoro, piatti freddi, verdure di stagione e menù alternativi (Grill, Insalatona, Hamburger, Piadina, Pizza).',
  },
  {
    id: 'coni',
    name: 'CONI · Acqua Acetosa',
    shortName: 'CONI',
    subtitle: 'Centro Preparazione Olimpica · Acqua Acetosa',
    address: 'Largo Giulio Onesti 1, Roma',
    area: 'Acqua Acetosa / Parioli',
    provider: 'cimas',
    secondary: true,
    sourceUrl: 'https://www.cimasristorazione.com/menu-mense/coni/',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Centro+Preparazione+Olimpica+Giulio+Onesti+Largo+Giulio+Onesti+1+Roma',
    coords: { lat: 41.9376, lng: 12.4925 },
    defaultHoursSummary:
      'Lun–Dom Pranzo e Cena (orari indicativi 12:00–14:30 · 19:00–21:00)',
    defaultSchedule: {
      1: { pranzo: { open: '12:00', close: '14:30' }, cena: { open: '19:00', close: '21:00' } },
      2: { pranzo: { open: '12:00', close: '14:30' }, cena: { open: '19:00', close: '21:00' } },
      3: { pranzo: { open: '12:00', close: '14:30' }, cena: { open: '19:00', close: '21:00' } },
      4: { pranzo: { open: '12:00', close: '14:30' }, cena: { open: '19:00', close: '21:00' } },
      5: { pranzo: { open: '12:00', close: '14:30' }, cena: { open: '19:00', close: '21:00' } },
      6: { pranzo: { open: '12:00', close: '14:30' }, cena: { open: '19:00', close: '21:00' } },
      7: { pranzo: { open: '12:00', close: '14:30' }, cena: { open: '19:00', close: '21:00' } },
    },
    defaultNotes:
      'Mensa interna del Centro di Preparazione Olimpica "Giulio Onesti": accesso regolamentato per atleti, tecnici, ospiti e personale autorizzato; gli orari seguono i raduni federali.',
  },
];

/** Accesso rapido ai metadati di una mensa dato il suo `CanteenId`. */
export const CANTEEN_BY_ID: Record<CanteenId, CanteenMetadata> = CANTEENS.reduce(
  (acc, canteen) => {
    acc[canteen.id] = canteen;
    return acc;
  },
  {} as Record<CanteenId, CanteenMetadata>,
);

/** Sottoinsieme delle mense gestite da CIMAS (menù scaricati live). */
export const CIMAS_CANTEENS = CANTEENS.filter((c) => c.provider === 'cimas');

/** Sottoinsieme delle mense gestite da Vivenda (rotazione ciclica 4 settimane). */
export const VIVENDA_CANTEENS = CANTEENS.filter((c) => c.provider === 'vivenda');

/** Descrizione di un singolo allergene secondo il Regolamento UE 1169/2011. */
export interface AllergenInfo {
  code: number;
  short: string;
  name: string;
  description: string;
}

/** Tabella completa dei 14 allergeni numerati usati nei menù CIMAS. */
export const ALLERGENS: Record<number, AllergenInfo> = {
  1: {
    code: 1,
    short: 'Glutine',
    name: 'Cereali contenenti glutine',
    description: 'Grano, segale, orzo, avena, farro, kamut e derivati',
  },
  2: {
    code: 2,
    short: 'Crostacei',
    name: 'Crostacei',
    description: 'Crostacei e prodotti a base di crostacei',
  },
  3: {
    code: 3,
    short: 'Uova',
    name: 'Uova',
    description: 'Uova e prodotti a base di uova',
  },
  4: {
    code: 4,
    short: 'Pesce',
    name: 'Pesce',
    description: 'Pesce e prodotti a base di pesce',
  },
  5: {
    code: 5,
    short: 'Arachidi',
    name: 'Arachidi',
    description: 'Arachidi e prodotti a base di arachidi',
  },
  6: {
    code: 6,
    short: 'Soia',
    name: 'Soia',
    description: 'Soia e prodotti a base di soia',
  },
  7: {
    code: 7,
    short: 'Latte',
    name: 'Latte e lattosio',
    description: 'Latte e prodotti a base di latte (incluso lattosio)',
  },
  8: {
    code: 8,
    short: 'Frutta a guscio',
    name: 'Frutta a guscio',
    description: 'Mandorle, nocciole, noci, anacardi, pecan, pistacchi, macadamia',
  },
  9: {
    code: 9,
    short: 'Sedano',
    name: 'Sedano',
    description: 'Sedano e prodotti a base di sedano',
  },
  10: {
    code: 10,
    short: 'Senape',
    name: 'Senape',
    description: 'Senape e prodotti a base di senape',
  },
  11: {
    code: 11,
    short: 'Sesamo',
    name: 'Semi di sesamo',
    description: 'Semi di sesamo e prodotti a base di semi di sesamo',
  },
  12: {
    code: 12,
    short: 'Solfiti',
    name: 'Anidride solforosa e solfiti',
    description: 'Anidride solforosa e solfiti in concentrazioni > 10 mg/kg o mg/l',
  },
  13: {
    code: 13,
    short: 'Lupini',
    name: 'Lupini',
    description: 'Lupini e prodotti a base di lupini',
  },
  14: {
    code: 14,
    short: 'Molluschi',
    name: 'Molluschi',
    description: 'Molluschi e prodotti a base di molluschi',
  },
};

/** Etichette leggibili per ciascuna categoria di portata. */
export const COURSE_LABELS: Record<CourseCategory, string> = {
  primi: 'Primi',
  secondi: 'Secondi',
  contorni: 'Contorni',
  pizza: 'Pizza',
  extra: 'Extra',
  a_scelta: 'A scelta',
};

/** Ordine canonico di visualizzazione delle portate nelle card. */
export const COURSE_ORDER: CourseCategory[] = [
  'primi',
  'secondi',
  'contorni',
  'pizza',
  'extra',
  'a_scelta',
];
