/**
 * Hook centrale per il caricamento dei file statici JSON generati in `public/data/`:
 * - menù della settimana corrente (`menus-current.json`)
 * - catalogo storico dei piatti (`dishes-db.json`)
 * - indice e snapshot lazy delle settimane archiviate (`weeks-index.json`, `weeks/*.json`)
 * - ciclo completo a 4 settimane Vivenda (`vivenda-cycle.json`)
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CurrentMenusPayload,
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
  selectedWeekId: string | null;
  loading: boolean;
  weekLoading: boolean;
  error: string | null;
  isOffline: boolean;
  selectWeek: (weekId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const REFRESH_COOLDOWN_MS = 10_000;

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

/** Gestisce caricamento iniziale, stato offline/online e cambio settimana dall'archivio. */
export function useMenusData(): MenusDataState {
  const [currentMenus, setCurrentMenus] = useState<CurrentMenusPayload | null>(null);
  const [dishesDb, setDishesDb] = useState<DishDatabase | null>(null);
  const [weeksIndex, setWeeksIndex] = useState<WeeksIndex | null>(null);
  const [vivendaCycle, setVivendaCycle] = useState<VivendaCyclePayload | null>(null);
  const [weekSnapshots, setWeekSnapshots] = useState<Record<string, WeekSnapshot>>({});
  const [selectedWeekId, setSelectedWeekId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [weekLoading, setWeekLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadAll = useCallback(async (cacheBust = false) => {
    setLoading(true);
    setError(null);
    try {
      const [menus, db, index, vivenda] = await Promise.all([
        fetchJson<CurrentMenusPayload>('./data/menus-current.json', cacheBust),
        fetchJson<DishDatabase>('./data/dishes-db.json', cacheBust),
        fetchJson<WeeksIndex>('./data/weeks-index.json', cacheBust),
        fetchJson<VivendaCyclePayload>('./data/vivenda-cycle.json', cacheBust),
      ]);

      setCurrentMenus(menus);
      setDishesDb(db);
      setWeeksIndex(index);
      setVivendaCycle(vivenda);
      setSelectedWeekId((prev) => prev ?? menus.weekId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento dei dati');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  /** Carica su richiesta lo snapshot di una settimana passata solo la prima volta che viene scelta. */
  const selectWeek = useCallback(
    async (weekId: string) => {
      setSelectedWeekId(weekId);
      if (currentMenus && weekId === currentMenus.weekId) return;
      if (weekSnapshots[weekId]) return;

      setWeekLoading(true);
      try {
        const snapshot = await fetchJson<WeekSnapshot>(`./data/weeks/${weekId}.json`);
        setWeekSnapshots((prev) => ({ ...prev, [weekId]: snapshot }));
      } catch (err) {
        setError(err instanceof Error ? err.message : `Impossibile caricare la settimana ${weekId}`);
      } finally {
        setWeekLoading(false);
      }
    },
    [currentMenus, weekSnapshots],
  );

  const activeWeekMenu: CurrentMenusPayload | null = (() => {
    if (!currentMenus) return null;
    if (!selectedWeekId || selectedWeekId === currentMenus.weekId) return currentMenus;
    const snap = weekSnapshots[selectedWeekId];
    if (!snap) return currentMenus;
    return {
      generatedAt: snap.scrapedAt,
      weekId: snap.weekId,
      mondayDate: snap.mondayDate,
      sundayDate: snap.sundayDate,
      vivendaWeekNumber: snap.vivendaWeekNumber,
      warnings: {},
      canteens: snap.canteens as CurrentMenusPayload['canteens'],
    };
  })();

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
    selectedWeekId,
    loading,
    weekLoading,
    error,
    isOffline,
    selectWeek,
    refresh,
  };
}
