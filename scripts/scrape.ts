/**
 * Script di sincronizzazione e archiviazione eseguito sia in locale (`pnpm scrape`)
 * sia automaticamente da GitHub Actions. Scarica tutte le pagine CIMAS romane in parallelo
 * (o legge le fixture con `--fixtures`), genera i menù Vivenda, aggiorna l'archivio
 * settimanale e rigenera `data/dishes-db.json` + i file compatti in `public/data/`.
 */

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANTEENS, CIMAS_CANTEENS, VIVENDA_CANTEENS } from '../src/lib/canteens';
import { parseCimasHtml } from '../src/lib/cimas-parser';
import { buildDieteticsIndex } from '../src/lib/dietetics';
import { buildDishDatabase } from '../src/lib/dish-db';
import { computeWeekContentHash } from '../src/lib/hash';
import {
  addDaysToIso,
  getIsoWeekId,
  getMondayOfDate,
  getRomeNowParts,
} from '../src/lib/time';
import type {
  CanteenId,
  CanteenMetadata,
  CanteenWeekMenu,
  CurrentMenusPayload,
  DieteticDataset,
  DishDatabase,
  VivendaConfig,
  VivendaCyclePayload,
  VivendaDataset,
  WeekSnapshot,
  WeeksIndex,
} from '../src/lib/types';
import { buildVivendaCanteenWeekMenu, getVivendaWeekNumber } from '../src/lib/vivenda';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const ARCHIVE_DIR = path.join(DATA_DIR, 'archive');
const PUBLIC_DATA_DIR = path.join(ROOT_DIR, 'public', 'data');
const PUBLIC_WEEKS_DIR = path.join(PUBLIC_DATA_DIR, 'weeks');
const FIXTURES_DIR = path.join(ROOT_DIR, 'tests', 'fixtures');

const FIXTURE_FILES: Record<string, string> = {
  'de-lollis': 'universita-roma-1.html',
  'casal-bertone': 'casal-bertone.html',
  'sette-sale': 'sette-sale.html',
  'foro-italico': 'foro-italico-roma.html',
  'citta-metropolitana': 'citta-metropolitana-roma.html',
  coni: 'coni.html',
};

async function readJson<T>(filePath: string): Promise<T> {
  const raw = await readFile(filePath, 'utf8');
  return JSON.parse(raw) as T;
}

async function readJsonIfExists<T>(filePath: string): Promise<T | null> {
  try {
    return await readJson<T>(filePath);
  } catch {
    return null;
  }
}

/** Scrive JSON indentato solo se il contenuto differisce dal file esistente, evitando diff inutili in Git. */
async function writeJsonPrettyIfChanged(filePath: string, data: unknown): Promise<boolean> {
  const next = JSON.stringify(data, null, 2) + '\n';
  try {
    const prev = await readFile(filePath, 'utf8');
    if (prev === next) return false;
  } catch {
    // Il file non esiste ancora
  }
  await writeFile(filePath, next, 'utf8');
  return true;
}

/** Scrive JSON compatto (senza spazi superflui) in `public/data/` per ridurre il peso su mobile. */
async function writeJsonCompactIfChanged(filePath: string, data: unknown): Promise<boolean> {
  const next = JSON.stringify(data);
  try {
    const prev = await readFile(filePath, 'utf8');
    if (prev === next) return false;
  } catch {
    // Il file non esiste ancora
  }
  await writeFile(filePath, next, 'utf8');
  return true;
}

async function loadArchivedSnapshots(): Promise<WeekSnapshot[]> {
  await mkdir(ARCHIVE_DIR, { recursive: true });
  const files = (await readdir(ARCHIVE_DIR)).filter((f) => f.endsWith('.json')).sort();
  const snapshots: WeekSnapshot[] = [];
  for (const file of files) {
    const snap = await readJsonIfExists<WeekSnapshot>(path.join(ARCHIVE_DIR, file));
    if (snap) snapshots.push(snap);
  }
  return snapshots;
}

/** Scarica l'HTML live della mensa CIMAS (o carica la fixture HTML locale se `--fixtures`). */
async function fetchCimasHtml(
  canteen: CanteenMetadata,
  useFixtures: boolean,
): Promise<string> {
  if (useFixtures) {
    const filename = FIXTURE_FILES[canteen.id];
    if (!filename) {
      throw new Error(`Fixture mancante per ${canteen.id}`);
    }
    return readFile(path.join(FIXTURES_DIR, filename), 'utf8');
  }

  if (!canteen.sourceUrl) {
    throw new Error(`URL sorgente mancante per ${canteen.id}`);
  }

  const response = await fetch(canteen.sourceUrl, {
    cache: 'no-store',
    headers: {
      'User-Agent':
        'DiSCovery-MenuBot/1.0 (+https://github.com/Gio0203c/DiSCovery)',
      Accept: 'text/html,application/xhtml+xml',
      'Cache-Control': 'no-cache',
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} su ${canteen.sourceUrl}`);
  }

  return response.text();
}

/**
 * Fallback resiliente: se una pagina CIMAS fallisce o va in timeout, recupera i dati
 * dall'ultimo snapshot archiviato così il sito resta comunque consultabile.
 */
function findFallbackCanteenMenu(
  canteen: CanteenMetadata,
  targetWeekId: string,
  archivedSnapshots: WeekSnapshot[],
  warning: string,
): CanteenWeekMenu {
  const sameWeek = archivedSnapshots.find((s) => s.weekId === targetWeekId);
  const fromSameWeek = sameWeek?.canteens[canteen.id];
  if (fromSameWeek) {
    return {
      ...fromSameWeek,
      sourceStatus: 'cached_fallback',
      warning,
    };
  }

  for (let i = archivedSnapshots.length - 1; i >= 0; i -= 1) {
    const candidate = archivedSnapshots[i].canteens[canteen.id];
    if (candidate) {
      return {
        ...candidate,
        sourceStatus: 'cached_fallback',
        warning,
      };
    }
  }

  return {
    canteenId: canteen.id,
    provider: canteen.provider,
    weekLabel: 'Menù temporaneamente non disponibile',
    hoursText: canteen.defaultHoursSummary,
    schedule: canteen.defaultSchedule,
    ...(canteen.defaultNotes ? { notes: canteen.defaultNotes } : {}),
    days: [],
    sourceStatus: 'cached_fallback',
    warning,
  };
}

async function main(): Promise<void> {
  const useFixtures = process.argv.includes('--fixtures');
  const now = new Date();
  const nowIso = now.toISOString();
  const romeNow = getRomeNowParts(now);

  await mkdir(ARCHIVE_DIR, { recursive: true });
  await mkdir(PUBLIC_DATA_DIR, { recursive: true });
  await mkdir(PUBLIC_WEEKS_DIR, { recursive: true });

  const vivendaConfig = await readJson<VivendaConfig>(
    path.join(DATA_DIR, 'vivenda-config.json'),
  );
  const vivendaDataset = await readJson<VivendaDataset>(
    path.join(DATA_DIR, 'vivenda-winter-2026.json'),
  );
  const dieteticsDataset = await readJsonIfExists<DieteticDataset>(
    path.join(DATA_DIR, 'castro-dietetics.json'),
  );
  const dieteticsIndex = buildDieteticsIndex(dieteticsDataset);

  const archivedSnapshots = await loadArchivedSnapshots();
  const warnings: Partial<Record<CanteenId, string>> = {};
  const cimasResults = new Map<CanteenId, CanteenWeekMenu>();

  await Promise.all(
    CIMAS_CANTEENS.map(async (canteen) => {
      try {
        const html = await fetchCimasHtml(canteen, useFixtures);
        const parsed = parseCimasHtml(html, canteen);
        cimasResults.set(canteen.id, parsed);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        warnings[canteen.id] = `Errore aggiornamento live (${message})`;
        console.warn(`[WARN] ${canteen.id}: ${message}`);
      }
    }),
  );

  // Determina il lunedì della settimana target scegliendo la settimana più recente pubblicata dalle sedi CIMAS
  let mondayDate = getMondayOfDate(romeNow.isoDate);
  let latestCimasMonday: string | null = null;
  for (const canteen of CIMAS_CANTEENS) {
    const menu = cimasResults.get(canteen.id);
    const firstValidDay = menu?.days.find((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date));
    if (firstValidDay) {
      const candidateMonday = getMondayOfDate(firstValidDay.date);
      if (!latestCimasMonday || candidateMonday > latestCimasMonday) {
        latestCimasMonday = candidateMonday;
      }
    }
  }
  if (latestCimasMonday) {
    mondayDate = latestCimasMonday;
  }

  const sundayDate = addDaysToIso(mondayDate, 6);
  const weekId = getIsoWeekId(mondayDate);
  const vivendaWeekNumber = getVivendaWeekNumber(mondayDate, vivendaConfig);

  const canteens = {} as Record<CanteenId, CanteenWeekMenu>;

  for (const canteen of CIMAS_CANTEENS) {
    const live = cimasResults.get(canteen.id);
    if (live) {
      const firstValidDay = live.days.find((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date));
      const canteenMonday = firstValidDay ? getMondayOfDate(firstValidDay.date) : null;
      if (canteenMonday && canteenMonday < mondayDate) {
        const staleMsg = `CIMAS mostra ancora la settimana precedente (${live.weekLabel}): nuovo menù non ancora pubblicato.`;
        warnings[canteen.id] = staleMsg;
        canteens[canteen.id] = {
          ...live,
          warning: staleMsg,
        };
      } else {
        canteens[canteen.id] = live;
      }
    } else {
      const warnMsg = warnings[canteen.id] ?? 'Sorgente non raggiungibile';
      canteens[canteen.id] = findFallbackCanteenMenu(
        canteen,
        weekId,
        archivedSnapshots,
        warnMsg,
      );
    }
  }

  for (const canteen of VIVENDA_CANTEENS) {
    canteens[canteen.id] = buildVivendaCanteenWeekMenu(
      canteen,
      mondayDate,
      vivendaDataset,
      vivendaConfig,
      dieteticsIndex,
    );
  }

  const contentHash = computeWeekContentHash({
    weekId,
    mondayDate,
    sundayDate,
    vivendaWeekNumber,
    canteens,
  });

  const archivePath = path.join(ARCHIVE_DIR, `${weekId}.json`);
  const existingSnapshot = await readJsonIfExists<WeekSnapshot>(archivePath);

  const currentSnapshot: WeekSnapshot =
    existingSnapshot && existingSnapshot.contentHash === contentHash
      ? existingSnapshot
      : {
          weekId,
          mondayDate,
          sundayDate,
          vivendaWeekNumber,
          scrapedAt: nowIso,
          contentHash,
          canteens,
        };

  const archiveChanged = await writeJsonPrettyIfChanged(archivePath, currentSnapshot);

  // Ricarica tutti gli snapshot archiviati così il DB storico include la settimana appena salvata
  const allSnapshots = await loadArchivedSnapshots();
  const prevDb = await readJsonIfExists<DishDatabase>(path.join(DATA_DIR, 'dishes-db.json'));

  const candidateDb = buildDishDatabase(
    allSnapshots,
    vivendaDataset.weeks,
    nowIso,
    dieteticsIndex,
  );
  const dbContentSame =
    prevDb !== null &&
    JSON.stringify({ stats: { ...prevDb.stats, dbSizeBytes: undefined }, dishes: prevDb.dishes }) ===
      JSON.stringify({ stats: { ...candidateDb.stats, dbSizeBytes: undefined }, dishes: candidateDb.dishes });

  const finalDb: DishDatabase = dbContentSame
    ? prevDb
    : {
        ...candidateDb,
        stats: {
          ...candidateDb.stats,
          dbSizeBytes: Buffer.byteLength(JSON.stringify(candidateDb), 'utf8'),
        },
      };

  // Ricalcola la dimensione esatta in byte del JSON compatto includendo il campo `dbSizeBytes`
  if (!dbContentSame) {
    finalDb.stats.dbSizeBytes = Buffer.byteLength(JSON.stringify(finalDb), 'utf8');
  }

  const dbChanged = await writeJsonPrettyIfChanged(
    path.join(DATA_DIR, 'dishes-db.json'),
    finalDb,
  );

  // Esporta i file statici letti dal frontend in `public/data/`
  const currentPayload: CurrentMenusPayload = {
    generatedAt: currentSnapshot.scrapedAt,
    weekId,
    mondayDate,
    sundayDate,
    vivendaWeekNumber,
    warnings,
    canteens,
  };

  await writeJsonPrettyIfChanged(
    path.join(PUBLIC_DATA_DIR, 'menus-current.json'),
    currentPayload,
  );
  await writeJsonCompactIfChanged(path.join(PUBLIC_DATA_DIR, 'dishes-db.json'), finalDb);

  const sortedNewestFirst = [...allSnapshots].sort((a, b) =>
    b.mondayDate.localeCompare(a.mondayDate),
  );

  const weeksIndex: WeeksIndex = {
    generatedAt: currentSnapshot.scrapedAt,
    weeks: sortedNewestFirst.map((s) => ({
      weekId: s.weekId,
      mondayDate: s.mondayDate,
      sundayDate: s.sundayDate,
      vivendaWeekNumber: s.vivendaWeekNumber,
      scrapedAt: s.scrapedAt,
      canteenCount: Object.keys(s.canteens).length,
    })),
  };

  await writeJsonPrettyIfChanged(
    path.join(PUBLIC_DATA_DIR, 'weeks-index.json'),
    weeksIndex,
  );

  for (const snap of allSnapshots) {
    await writeJsonCompactIfChanged(
      path.join(PUBLIC_WEEKS_DIR, `${snap.weekId}.json`),
      snap,
    );
  }

  const vivendaCycle: VivendaCyclePayload = {
    config: vivendaConfig,
    dataset: vivendaDataset,
  };
  await writeJsonPrettyIfChanged(
    path.join(PUBLIC_DATA_DIR, 'vivenda-cycle.json'),
    vivendaCycle,
  );

  if (dieteticsDataset) {
    await writeJsonCompactIfChanged(
      path.join(PUBLIC_DATA_DIR, 'castro-dietetics.json'),
      dieteticsDataset,
    );
  }

  console.log(
    `[OK] Week ${weekId} (${mondayDate}..${sundayDate}) | Vivenda Settimana ${vivendaWeekNumber} | ` +
      `Archive ${archiveChanged ? 'UPDATED' : 'unchanged'} | ` +
      `DishDB ${dbChanged ? 'UPDATED' : 'unchanged'} (${finalDb.stats.uniqueDishes} piatti, ${((finalDb.stats.dbSizeBytes ?? 0) / 1024).toFixed(1)} KB)`,
  );

  for (const c of CANTEENS) {
    const m = canteens[c.id];
    const openDays = m.days.filter(
      (d) => d.meals.pranzo?.available || d.meals.cena?.available,
    ).length;
    console.log(
      `  - ${c.name}: ${m.days.length} giorni (${openDays} aperti) [${m.sourceStatus}]${m.warning ? ` WARN: ${m.warning}` : ''}`,
    );
  }
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
