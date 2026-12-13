/**
 * Hook centrale per il caricamento dei file statici JSON generati in `public/data/`
 * con persistenza automatica in `localStorage` (`offline-cache.ts`) per avviare
 * subito l'app e consultare i menù della settimana anche senza connessione internet.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  readCachedWeekSnapshot,
  readOfflineBundle,
  writeCachedWeekSnapshot,
  writeOfflineBundle,
  type OfflineDataBundle,
} from '../lib/offline-cache';
import { buildFutureWeekPayload, getMondayFromIsoWeekId } from '../lib/weeks';
import type {
  CurrentMenusPayload,
  DieteticDataset,
  DishDatabase,
  VivendaCyclePayload,
  WeekSnapshot,
  WeeksIndex,
} from '../lib/types';

export interface MenusDataState {
  currentMenus: CurrentMenusPayload | null;
  activeWeekMenu: CurrentMenusPayload | null;
  dishesDb: DishDatabase | null;
  weeksIndex: WeeksIndex | null;
  vivendaCycle: VivendaCyclePayload | null;
  dietetics: DieteticDataset | null;
  selectedWeekId: string | null;
  loading: boolean;
  weekLoading: boolean;
  error: string | null;
  isOffline: boolean;
  cachedSavedAt: string | null;
  usingCachedFallback: boolean;
  selectWeek: (weekId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const REFRESH_COOLDOWN_MS = 10_000;
const FOREGROUND_SYNC_INTERVAL_MS = 60_000;

/**
 * Aggiorna la settimana selezionata quando viene pubblicata una nuova settimana corrente,
 * preservando invece un'eventuale settimana archiviata scelta manualmente dall'utente.
 */
export function resolveNextSelectedWeekId(
  prevSelectedWeekId: string | null,
  prevCurrentWeekId: string | null,
  nextCurrentWeekId: string,
): string {
  if (!prevSelectedWeekId || prevSelectedWeekId === prevCurrentWeekId) {
    return nextCurrentWeekId;
  }
  return prevSelectedWeekId;
}

/**
 * Esegue il fetch di un file JSON statico dalla cache locale/CDN.
 * Con `revalidate=true` usa `no-cache` (validazione ETag/304) senza mai contattare CIMAS/DiSCo.
 */
async function fetchJson<T>(url: string, revalidate = false): Promise<T> {
  const response = await fetch(url, {
    cache: revalidate ? 'no-cache' : 'default',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} caricando ${url}`);
  }
  return (await response.json()) as T;
}

/** Gestisce avvio istantaneo da cache locale, sync online, stato offline e cambio settimana. */
export function useMenusData(): MenusDataState {
  const [initialBundle] = useState<OfflineDataBundle | null>(() => readOfflineBundle());

  const [currentMenus, setCurrentMenus] = useState<CurrentMenusPayload | null>(
    () => initialBundle?.currentMenus ?? null,
  );
  const [dishesDb, setDishesDb] = useState<DishDatabase | null>(
    () => initialBundle?.dishesDb ?? null,
  );
  const [weeksIndex, setWeeksIndex] = useState<WeeksIndex | null>(
    () => initialBundle?.weeksIndex ?? null,
  );
  const [vivendaCycle, setVivendaCycle] = useState<VivendaCyclePayload | null>(
    () => initialBundle?.vivendaCycle ?? null,
  );
  const [dietetics, setDietetics] = useState<DieteticDataset | null>(
    () => initialBundle?.dietetics ?? null,
  );
  const [weekSnapshots, setWeekSnapshots] = useState<Record<string, WeekSnapshot>>({});
  const [selectedWeekId, setSelectedWeekId] = useState<string | null>(
    () => initialBundle?.currentMenus.weekId ?? null,
  );
  const [cachedSavedAt, setCachedSavedAt] = useState<string | null>(
    () => initialBundle?.savedAt ?? null,
  );
  const [usingCachedFallback, setUsingCachedFallback] = useState(false);
  const [loading, setLoading] = useState(() => !initialBundle);
  const [weekLoading, setWeekLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  const hasDataRef = useRef<boolean>(Boolean(initialBundle));
  const currentWeekIdRef = useRef<string | null>(
    initialBundle?.currentMenus.weekId ?? null,
  );
  const lastSyncAtRef = useRef<number>(0);

  const loadAll = useCallback(async (cacheBust = false) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine && hasDataRef.current) {
      setUsingCachedFallback(true);
      setError(null);
      setLoading(false);
      return;
    }

    lastSyncAtRef.current = Date.now();
    setLoading(true);
    setError(null);
    try {
      const [menus, db, index, vivenda, dieteticsData] = await Promise.all([
        fetchJson<CurrentMenusPayload>('./data/menus-current.json', true),
        fetchJson<DishDatabase>('./data/dishes-db.json', true),
        fetchJson<WeeksIndex>('./data/weeks-index.json', true),
        fetchJson<VivendaCyclePayload>('./data/vivenda-cycle.json', cacheBust),
        fetchJson<DieteticDataset>('./data/castro-dietetics.json', cacheBust).catch(() => null),
      ]);

      const prevCurrentWeekId = currentWeekIdRef.current;
      currentWeekIdRef.current = menus.weekId;

      setCurrentMenus(menus);
      setDishesDb(db);
      setWeeksIndex(index);
      setVivendaCycle(vivenda);
      if (dieteticsData) {
        setDietetics(dieteticsData);
      }
      setSelectedWeekId((prev) =>
        resolveNextSelectedWeekId(prev, prevCurrentWeekId, menus.weekId),
      );
      hasDataRef.current = true;
      setUsingCachedFallback(false);

      const savedAt = writeOfflineBundle({
        currentMenus: menus,
        dishesDb: db,
        weeksIndex: index,
        vivendaCycle: vivenda,
        dietetics: dieteticsData ?? initialBundle?.dietetics ?? null,
      });
      if (savedAt) {
        setCachedSavedAt(savedAt);
      }
    } catch (err) {
      if (hasDataRef.current) {
        // Mantiene visibili i dati salvati sul dispositivo senza mostrare errori rossi offline
        setUsingCachedFallback(true);
        setError(null);
      } else {
        setError(err instanceof Error ? err.message : 'Errore nel caricamento dei dati');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false);
      void loadAll(true);
    };
    const onOffline = () => setIsOffline(true);
    const onVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastSyncAtRef.current >= FOREGROUND_SYNC_INTERVAL_MS
      ) {
        void loadAll(false);
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [loadAll]);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  /** Carica lo snapshot di una settimana passata o prepara la vista di una settimana futura. */
  const selectWeek = useCallback(
    async (weekId: string) => {
      setSelectedWeekId(weekId);
      setError(null);
      if (currentMenus && weekId === currentMenus.weekId) return;

      const isKnownArchived = Boolean(weeksIndex?.weeks.some((w) => w.weekId === weekId));
      const targetMonday = getMondayFromIsoWeekId(weekId);
      if (
        !isKnownArchived &&
        currentMenus &&
        targetMonday &&
        targetMonday > currentMenus.mondayDate
      ) {
        return;
      }

      if (weekSnapshots[weekId]) return;

      const cachedSnap = readCachedWeekSnapshot(weekId);
      if (cachedSnap) {
        setWeekSnapshots((prev) => ({ ...prev, [weekId]: cachedSnap }));
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          return;
        }
      }

      setWeekLoading(!cachedSnap);
      try {
        const snapshot = await fetchJson<WeekSnapshot>(`./data/weeks/${weekId}.json`);
        setWeekSnapshots((prev) => ({ ...prev, [weekId]: snapshot }));
        writeCachedWeekSnapshot(snapshot);
      } catch (err) {
        if (!cachedSnap) {
          setError(
            err instanceof Error ? err.message : `Impossibile caricare la settimana ${weekId}`,
          );
        }
      } finally {
        setWeekLoading(false);
      }
    },
    [currentMenus, weeksIndex, weekSnapshots],
  );

  const activeWeekMenu: CurrentMenusPayload | null = useMemo(() => {
    if (!currentMenus) return null;
    if (!selectedWeekId || selectedWeekId === currentMenus.weekId) return currentMenus;

    const snap = weekSnapshots[selectedWeekId];
    if (snap) {
      return {
        generatedAt: snap.scrapedAt,
        weekId: snap.weekId,
        mondayDate: snap.mondayDate,
        sundayDate: snap.sundayDate,
        vivendaWeekNumber: snap.vivendaWeekNumber,
        warnings: {},
        canteens: snap.canteens as CurrentMenusPayload['canteens'],
      };
    }

    const targetMonday = getMondayFromIsoWeekId(selectedWeekId);
    if (targetMonday && targetMonday > currentMenus.mondayDate) {
      return (
        buildFutureWeekPayload(selectedWeekId, currentMenus, vivendaCycle, dietetics) ??
        currentMenus
      );
    }

    return currentMenus;
  }, [currentMenus, selectedWeekId, weekSnapshots, vivendaCycle, dietetics]);

  const lastRefreshAtRef = useRef<number>(0);

  /** Aggiorna i JSON dalla cache statica con cooldown anti-spam di 10 secondi. */
  const refresh = useCallback(async () => {
    const now = Date.now();
    if (now - lastRefreshAtRef.current < REFRESH_COOLDOWN_MS) {
      return;
    }
    lastRefreshAtRef.current = now;
    await loadAll(true);
  }, [loadAll]);

  return {
    currentMenus,
    activeWeekMenu,
    dishesDb,
    weeksIndex,
    vivendaCycle,
    dietetics,
    selectedWeekId,
    loading,
    weekLoading,
    error,
    isOffline,
    cachedSavedAt,
    usingCachedFallback,
    selectWeek,
    refresh,
  };
}
