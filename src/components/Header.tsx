/**
 * Intestazione ultra-compatta su 1 riga: brand DiSCovery (blu), badge offline opzionale
 * e pulsanti compatti di aggiornamento e tema chiaro/scuro.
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

/** Barra superiore compatta (~42px) con safe-area per iOS. */
export function Header({
  generatedAt,
  isOffline,
  loading,
  resolvedDark,
  onToggleTheme,
  onRefresh,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0F172A]/95 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-xs shadow-blue-600/20">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <h1 className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
              DiSCovery
            </h1>
            <span className="rounded-full bg-blue-100 px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider text-blue-700 dark:bg-blue-950/80 dark:text-blue-300">
              Roma
            </span>
            {generatedAt && (
              <span className="hidden text-[10px] font-medium text-slate-400 sm:inline">
                · Agg. {formatRelativeSyncTime(generatedAt)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {isOffline && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
              title="Modalità offline: visualizzi i dati salvati sul dispositivo"
            >
              <WifiOff className="h-3 w-3" aria-hidden="true" />
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Ricarica menù"
            title={
              generatedAt
                ? `Ricarica menù (ultimo agg. ${formatRelativeSyncTime(generatedAt)})`
                : 'Ricarica menù'
            }
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 active:scale-95 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={resolvedDark ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            title={resolvedDark ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {resolvedDark ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-blue-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
