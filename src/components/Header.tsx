/**
 * Intestazione persistente dell'app: mostra il brand DiSCovery, l'orario dell'ultimo
 * aggiornamento dati, il badge offline quando manca la connessione e i pulsanti di refresh/tema.
 */

import { Compass, Moon, RefreshCw, Sun, WifiOff } from 'lucide-react';
import { formatRelativeSyncTime } from '../lib/time';

export type ThemePreference = 'system' | 'light' | 'dark';

interface HeaderProps {
  generatedAt?: string;
  isOffline: boolean;
  loading: boolean;
  theme: ThemePreference;
  resolvedDark: boolean;
  onToggleTheme: () => void;
  onRefresh: () => void;
}

/** Barra superiore sticky con gestione safe-area per dispositivi con notch (iOS). */
export function Header({
  generatedAt,
  isOffline,
  loading,
  resolvedDark,
  onToggleTheme,
  onRefresh,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF8F5]/90 backdrop-blur-md dark:border-stone-800/80 dark:bg-[#121110]/90 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E55B34] to-[#BA3918] text-white shadow-sm shadow-[#D94E28]/25">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-stone-900 dark:text-stone-50 leading-none">
                DiSCovery
              </h1>
              <span className="rounded-full bg-[#D94E28]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C23E1B] dark:bg-[#D94E28]/20 dark:text-[#FF8A65]">
                Roma
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
              {generatedAt ? `Aggiornato ${formatRelativeSyncTime(generatedAt)}` : 'Mense DiSCo Lazio'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isOffline && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
              title="Modalità offline: visualizzi i dati salvati sul dispositivo"
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Offline</span>
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Ricarica menù"
            title="Ricarica menù"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-100 active:scale-95 disabled:opacity-50 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={resolvedDark ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            title={resolvedDark ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-100 active:scale-95 dark:border-stone-800 dark:bg-[#1C1A18] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {resolvedDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
