/**
 * Gestione della persistenza locale (`localStorage`) per l'uso offline di DiSCovery:
 * salva sul dispositivo i menù della settimana, il Ricettario (`dishes-db.json`),
 * l'indice settimane e il ciclo Vivenda, così l'app si apre subito anche senza rete.
 */

import type {
  CurrentMenusPayload,
  DieteticDataset,
  DishDatabase,
  VivendaCyclePayload,
  WeekSnapshot,
  WeeksIndex,
} from './types';

export const BUNDLE_STORAGE_KEY = 'discovery:offline-bundle:v1';
export const WEEKS_STORAGE_KEY = 'discovery:offline-weeks:v1';
export const MAX_CACHED_WEEKS = 4;

/** Interfaccia minima compatibile con `localStorage` per facilitare anche i test unitari. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Pacchetto completo salvato sul dispositivo dopo ogni caricamento riuscito. */
export interface OfflineDataBundle {
  version: 1;
  savedAt: string;
  currentMenus: CurrentMenusPayload;
  dishesDb: DishDatabase;
  weeksIndex: WeeksIndex;
  vivendaCycle: VivendaCyclePayload;
  dietetics?: DieteticDataset | null;
}

interface CachedWeekEntry {
  weekId: string;
  snapshot: WeekSnapshot;
}

/** Risolve in sicurezza lo storage del browser evitando eccezioni in SSR o modalità ristrette. */
function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/** Legge l'ultimo pacchetto di menù salvato localmente, validandone versione e campi essenziali. */
export function readOfflineBundle(storage?: StorageLike): OfflineDataBundle | null {
  const store = resolveStorage(storage);
  if (!store) return null;

  try {
    const raw = store.getItem(BUNDLE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineDataBundle> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.version !== 1 || typeof parsed.savedAt !== 'string') return null;

    const valid = Boolean(
      parsed.currentMenus?.weekId &&
        parsed.dishesDb?.dishes &&
        parsed.weeksIndex?.weeks &&
        parsed.vivendaCycle?.dataset,
    );
    if (!valid) return null;

    return parsed as OfflineDataBundle;
  } catch {
    return null;
  }
}

/**
 * Salva in `localStorage` il pacchetto completo dei menù e restituisce il timestamp ISO salvato,
 * oppure `null` se la scrittura fallisce (es. quota disco esaurita o navigazione privata).
 */
export function writeOfflineBundle(
  data: Omit<OfflineDataBundle, 'version' | 'savedAt'>,
  storage?: StorageLike,
): string | null {
  const store = resolveStorage(storage);
  if (!store) return null;

  const savedAt = new Date().toISOString();
  const payload: OfflineDataBundle = {
    version: 1,
    savedAt,
    ...data,
  };

  try {
    store.setItem(BUNDLE_STORAGE_KEY, JSON.stringify(payload));
    return savedAt;
  } catch {
    return null;
  }
}

/** Legge l'elenco ordinato degli snapshot settimanali già memorizzati sul dispositivo. */
function readCachedWeekEntries(store: StorageLike): CachedWeekEntry[] {
  try {
    const raw = store.getItem(WEEKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is CachedWeekEntry =>
        Boolean(entry && typeof entry.weekId === 'string' && entry.snapshot?.weekId),
    );
  } catch {
    return [];
  }
}

/** Recupera una settimana passata già aperta in precedenza per renderla disponibile anche offline. */
export function readCachedWeekSnapshot(
  weekId: string,
  storage?: StorageLike,
): WeekSnapshot | null {
  const store = resolveStorage(storage);
  if (!store) return null;

  const entry = readCachedWeekEntries(store).find((item) => item.weekId === weekId);
  return entry?.snapshot ?? null;
}

/**
 * Memorizza lo snapshot di una settimana passata mantenendo al massimo le ultime
 * `MAX_CACHED_WEEKS` settimane consultate per non occupare spazio superfluo sul telefono.
 */
export function writeCachedWeekSnapshot(
  snapshot: WeekSnapshot,
  storage?: StorageLike,
): void {
  const store = resolveStorage(storage);
  if (!store) return;

  const existing = readCachedWeekEntries(store).filter(
    (entry) => entry.weekId !== snapshot.weekId,
  );
  const next = [{ weekId: snapshot.weekId, snapshot }, ...existing].slice(
    0,
    MAX_CACHED_WEEKS,
  );

  try {
    store.setItem(WEEKS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignora eventuali errori di quota piena: il pacchetto corrente resta comunque intatto
  }
}
