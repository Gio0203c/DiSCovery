/**
 * Tipi condivisi dell'applicazione DiSCovery.
 * Definiscono il modello unificato per le mense CIMAS (live) e Vivenda (ciclo 4 settimane),
 * lo stato di apertura, gli snapshot settimanali archiviati e il database storico dei piatti.
 */

/** Identificativi univoci delle 8 mense a Roma coperte dall'app (6 principali DiSCo + 2 sedi CIMAS secondarie). */
export type CanteenId =
  | 'de-lollis'
  | 'casal-bertone'
  | 'sette-sale'
  | 'foro-italico'
  | 'roma-tre'
  | 'castro-laurenziano'
  | 'citta-metropolitana'
  | 'coni';

/** Gestore della mensa: CIMAS pubblica i menù settimanali online; Vivenda usa un ciclo PDF di 4 settimane. */
export type Provider = 'cimas' | 'vivenda';

/** Turno del pasto giornaliero. */
export type MealType = 'pranzo' | 'cena';

/** Categorie di portata normalizzate tra tutti i gestori. */
export type CourseCategory =
  | 'primi'
  | 'secondi'
  | 'contorni'
  | 'pizza'
  | 'extra'
  | 'a_scelta';

/** Etichette dietetiche o informative associate al singolo piatto. */
export type DishTag =
  | 'vegano'
  | 'vegetariano'
  | 'regionale'
  | 'bio'
  | 'surgelato';

/** Codici dei primi usati nei menù PDF Vivenda (C=Condito, V=Vegetariano, M=Minestra, NML=Normale). */
export type VivendaDishCode = 'C' | 'V' | 'M' | 'NML';

/** Singola pietanza servita in un turno di mensa. */
export interface Dish {
  name: string;
  /** Chiave normalizzata senza accenti né suffix "BIO" per aggregare piatti identici nel DB storico. */
  normalizedKey: string;
  tags: DishTag[];
  /** Codici numerici allergeni UE (1..14). */
  allergens: number[];
  kcal?: number;
  vivendaCode?: VivendaDishCode;
  /** True per voci generiche non utili nelle classifiche (es. "Piatto dello chef", "Pizza del giorno"). */
  isGeneric?: boolean;
  raw?: string;
}

/** Gruppo di piatti appartenenti alla stessa portata (es. Primi, Secondi). */
export interface CourseGroup {
  category: CourseCategory;
  label: string;
  dishes: Dish[];
}

/** Stato e portate di un singolo turno (Pranzo o Cena) in una data giornata. */
export interface MealMenu {
  available: boolean;
  closedReason?: string;
  courses: CourseGroup[];
}

/** Menù completo di una singola giornata in una mensa. */
export interface DayMenu {
  date: string; // YYYY-MM-DD
  dayOfWeek: number; // 1 = Lunedì .. 6 = Sabato
  dayName: string; // Lunedì .. Sabato
  vegetarianDay?: boolean;
  meals: {
    pranzo?: MealMenu;
    cena?: MealMenu;
  };
}

/** Finestra oraria di apertura (formato HH:MM 24h). */
export interface TimeWindow {
  open: string; // HH:MM
  close: string; // HH:MM
}

/** Orari previsti per una singola giornata. */
export interface DaySchedule {
  pranzo?: TimeWindow;
  cena?: TimeWindow;
}

/** Mappa oraria settimanale indicizzata per giorno ISO (1=Lunedì .. 7=Domenica). */
export type WeekSchedule = Record<number, DaySchedule>; // 1..7 (1=Mon .. 7=Sun)

/** Metadati statici di anagrafica, indirizzi e orari di fallback di una mensa. */
export interface CanteenMetadata {
  id: CanteenId;
  name: string;
  shortName: string;
  subtitle: string;
  address: string;
  area: string;
  provider: Provider;
  /** True per sedi romane meno usate rispetto alle 6 mense universitarie principali (ordinate in fondo di default). */
  secondary?: boolean;
  sourceUrl?: string;
  mapsUrl: string;
  /** Coordinate geografiche per mappa interattiva e calcolo della distanza. */
  coords: {
    lat: number;
    lng: number;
  };
  defaultHoursSummary: string;
  defaultSchedule: WeekSchedule;
  defaultNotes?: string;
}

/** Eventuale avviso di chiusura prolungata (es. festività natalizie) con date di chiusura e riapertura. */
export interface CanteenClosureNotice {
  startDate: string; // YYYY-MM-DD (incluso)
  endDate: string; // YYYY-MM-DD (incluso)
  reopenDate: string; // YYYY-MM-DD (giorno dopo endDate)
  message: string;
}

/** Menù settimanale completo estratto o generato per una singola mensa. */
export interface CanteenWeekMenu {
  canteenId: CanteenId;
  provider: Provider;
  weekLabel: string;
  hoursText: string;
  schedule: WeekSchedule;
  notes?: string;
  vivendaWeekNumber?: 1 | 2 | 3 | 4;
  days: DayMenu[];
  /** Indica se i dati arrivano dal sito live, da cache di fallback, dal ciclo statico Vivenda o se non sono ancora pubblicati. */
  sourceStatus: 'live' | 'cached_fallback' | 'static_cycle' | 'unpublished';
  warning?: string;
  closure?: CanteenClosureNotice;
}

/** Snapshot settimanale salvato nell'archivio storico (`data/archive/YYYY-Www.json`). */
export interface WeekSnapshot {
  weekId: string; // es. 2026-W50
  mondayDate: string; // YYYY-MM-DD
  sundayDate: string; // YYYY-MM-DD
  vivendaWeekNumber: 1 | 2 | 3 | 4;
  scrapedAt: string; // ISO UTC
  /** Hash SHA-256 deterministico del contenuto per evitare commit Git superflui se nulla è cambiato. */
  contentHash: string; // SHA-256
  canteens: Partial<Record<CanteenId, CanteenWeekMenu>>;
}

/** Singola apparizione storica di un piatto registrata nel database. */
export interface DishOccurrence {
  date: string;
  canteenId: CanteenId;
  meal: MealType;
  course: CourseCategory;
}

/** Record aggregato di un piatto unico nel catalogo storico (`data/dishes-db.json`). */
export interface DishRecord {
  id: string;
  name: string;
  variants: string[];
  courses: CourseCategory[];
  canteens: CanteenId[];
  totalCount: number;
  countByCanteen: Partial<Record<CanteenId, number>>;
  firstSeen: string; // YYYY-MM-DD oppure 'ciclo-vivenda'
  lastSeen: string;
  recentDates: DishOccurrence[]; // fino alle 20 uscite più recenti
  kcalRange?: { min: number; max: number };
  allergens: number[];
  tags: DishTag[];
  isGeneric: boolean;
}

/** Struttura completa del database storico dei piatti esportato verso il frontend. */
export interface DishDatabase {
  version: number;
  generatedAt: string;
  stats: {
    uniqueDishes: number;
    totalAppearances: number;
    archivedWeeks: number;
    dbSizeBytes?: number;
  };
  dishes: DishRecord[];
}

export interface VivendaHoliday {
  date: string; // YYYY-MM-DD
  name: string;
}

export interface VivendaConfig {
  season: string;
  anchorMonday: string; // YYYY-MM-DD
  anchorWeekNumber: 1 | 2 | 3 | 4;
  cycleLength: 4;
  holidays: VivendaHoliday[];
  closures?: CanteenClosureNotice[];
}

export interface VivendaDishSeed {
  name: string;
  code?: VivendaDishCode;
  frozen?: boolean;
  tags?: DishTag[];
}

export interface VivendaDaySeed {
  dayOfWeek: 1 | 2 | 3 | 4 | 5;
  dayName: string;
  vegetarianDay: boolean;
  primi: VivendaDishSeed[];
  secondi: VivendaDishSeed[];
  contorni: VivendaDishSeed[];
}

export interface VivendaWeek {
  weekNumber: 1 | 2 | 3 | 4;
  label: string;
  days: VivendaDaySeed[];
}

export interface VivendaDataset {
  season: string;
  note: string;
  weeks: VivendaWeek[];
}

export interface VivendaCyclePayload {
  config: VivendaConfig;
  dataset: VivendaDataset;
}

export interface CurrentMenusPayload {
  generatedAt: string;
  weekId: string;
  mondayDate: string;
  sundayDate: string;
  vivendaWeekNumber: 1 | 2 | 3 | 4;
  warnings: Partial<Record<CanteenId, string>>;
  canteens: Record<CanteenId, CanteenWeekMenu>;
}

export interface WeekIndexEntry {
  weekId: string;
  mondayDate: string;
  sundayDate: string;
  vivendaWeekNumber: 1 | 2 | 3 | 4;
  scrapedAt: string;
  canteenCount: number;
}

export interface WeeksIndex {
  generatedAt: string;
  weeks: WeekIndexEntry[];
}

/** Ingrediente singolo presente nella tabella dietetica ufficiale con grammatura netta. */
export interface DieteticIngredient {
  name: string;
  grams: number;
}

/** Valori nutrizionali completi estratti dalla scheda dietetica ufficiale (per porzione a cotto). */
export interface DieteticNutrition {
  kcal: number;
  proteinG: number;
  fatG: number;
  saturatedFatG: number;
  carbsG: number;
  starchG: number;
  sugarsG: number;
  fiberG: number;
  cholesterolMg: number;
  sodiumMg: number;
  potassiumMg: number;
  calciumMg: number;
  ironMg: number;
  proteinPct: number;
  fatPct: number;
  carbsPct: number;
}

/** Scheda dietetica ufficiale di un piatto servito a Castro Laurenziano (Economia Sapienza). */
export interface DieteticSheet {
  code: string;
  name: string;
  normalizedKey: string;
  cookedWeightG: number;
  ingredients: DieteticIngredient[];
  nutrition: DieteticNutrition;
  allergens: number[];
}

/** Dataset completo estratto dal PDF delle tabelle dietetiche Vivenda. */
export interface DieteticDataset {
  source: string;
  updatedLabel: string;
  canteenId: CanteenId;
  recipes: DieteticSheet[];
}
