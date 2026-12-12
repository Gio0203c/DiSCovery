export type CanteenId =
  | 'de-lollis'
  | 'casal-bertone'
  | 'sette-sale'
  | 'foro-italico'
  | 'roma-tre'
  | 'castro-laurenziano';

export type Provider = 'cimas' | 'vivenda';

export type MealType = 'pranzo' | 'cena';

export type CourseCategory =
  | 'primi'
  | 'secondi'
  | 'contorni'
  | 'pizza'
  | 'extra'
  | 'a_scelta';

export type DishTag =
  | 'vegano'
  | 'vegetariano'
  | 'regionale'
  | 'bio'
  | 'surgelato';

export type VivendaDishCode = 'C' | 'V' | 'M' | 'NML';

export interface Dish {
  name: string;
  normalizedKey: string;
  tags: DishTag[];
  allergens: number[];
  kcal?: number;
  vivendaCode?: VivendaDishCode;
  isGeneric?: boolean;
  raw?: string;
}

export interface CourseGroup {
  category: CourseCategory;
  label: string;
  dishes: Dish[];
}

export interface MealMenu {
  available: boolean;
  closedReason?: string;
  courses: CourseGroup[];
}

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

export interface TimeWindow {
  open: string; // HH:MM
  close: string; // HH:MM
}

export interface DaySchedule {
  pranzo?: TimeWindow;
  cena?: TimeWindow;
}

export type WeekSchedule = Record<number, DaySchedule>; // 1..7 (1=Mon .. 7=Sun)

export interface CanteenMetadata {
  id: CanteenId;
  name: string;
  shortName: string;
  subtitle: string;
  address: string;
  area: string;
  provider: Provider;
  sourceUrl?: string;
  mapsUrl: string;
  defaultHoursSummary: string;
  defaultSchedule: WeekSchedule;
  defaultNotes?: string;
}

export interface CanteenWeekMenu {
  canteenId: CanteenId;
  provider: Provider;
  weekLabel: string;
  hoursText: string;
  schedule: WeekSchedule;
  notes?: string;
  vivendaWeekNumber?: 1 | 2 | 3 | 4;
  days: DayMenu[];
  sourceStatus: 'live' | 'cached_fallback' | 'static_cycle';
  warning?: string;
}

export interface WeekSnapshot {
  weekId: string; // e.g. 2026-W50
  mondayDate: string; // YYYY-MM-DD
  sundayDate: string; // YYYY-MM-DD
  vivendaWeekNumber: 1 | 2 | 3 | 4;
  scrapedAt: string; // ISO UTC
  contentHash: string; // SHA-256
  canteens: Partial<Record<CanteenId, CanteenWeekMenu>>;
}

export interface DishOccurrence {
  date: string;
  canteenId: CanteenId;
  meal: MealType;
  course: CourseCategory;
}

export interface DishRecord {
  id: string;
  name: string;
  variants: string[];
  courses: CourseCategory[];
  canteens: CanteenId[];
  totalCount: number;
  countByCanteen: Partial<Record<CanteenId, number>>;
  firstSeen: string; // YYYY-MM-DD or 'vivenda-cycle'
  lastSeen: string;
  recentDates: DishOccurrence[]; // max 20 most recent
  kcalRange?: { min: number; max: number };
  allergens: number[];
  tags: DishTag[];
  isGeneric: boolean;
}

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
