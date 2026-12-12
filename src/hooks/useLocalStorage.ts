/**
 * Hook React per persistere preferenze utente in `localStorage` (mense preferite,
 * allergeni esclusi, tema scelto), con gestione sicura della modalità privata.
 */

import { useCallback, useEffect, useState } from 'react';

/** Restituisce `[valore, setter]` sincronizzato automaticamente con `window.localStorage`. */
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        return JSON.parse(raw) as T;
      }
    } catch {
      // Ignora errori di accesso allo storage in navigazione privata o contesti ristretti
    }
    return initialValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignora eventuali errori di quota piena
    }
  }, [key, value]);

  const updateValue = useCallback((updater: T | ((prev: T) => T)) => {
    setValue(updater);
  }, []);

  return [value, updateValue] as const;
}
