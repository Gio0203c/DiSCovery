/**
 * Intestazione pulita e proporzionata per smartphone (stile iOS):
 * brand DiSCovery (blu), badge offline opzionale e controlli comodi (Liquid Glass / Refresh / Tema).
 */

import { Compass, Moon, RefreshCw, Sparkles, Sun, WifiOff } from 'lucide-react';
import { formatRelativeSyncTime } from '../lib/time';

export type ThemePreference = 'system' | 'light' | 'dark';

interface HeaderProps {
  generatedAt?: string;
  isOffline: boolean;
  loading: boolean;
  theme: ThemePreference;
  resolvedDark: boolean;
  isLiquidGlass: boolean;
  onToggleTheme: () => void;
  onToggleVisualStyle: () => void;
  onRefresh: () => void;
}

/** Barra superiore con safe-area per dispositivi iOS con Dynamic Island / notch. */
export function Header({
  generatedAt,
  isOffline,
  loading,
  resolvedDark,
  isLiquidGlass,
  onToggleTheme,
  onToggleVisualStyle,
  onRefresh,
}: HeaderProps) {
  return (
    <header className="glass-header sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0F172A]/95 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2.5 px-4 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="glass-active-blue flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-xs shadow-blue-600/20">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h1 className="text-lg font-extrabold leading-none tracking-tight text-slate-900 dark:text-slate-50">
                DiSCovery
              </h1>
              <span className="rounded-full bg-blue-100/90 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-700 dark:bg-blue-950/80 dark:text-blue-300">
                Roma
              </span>
              {generatedAt && (
                <span className="hidden text-xs font-medium text-slate-400 sm:inline">
                  · Agg. {formatRelativeSyncTime(generatedAt)}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] leading-tight text-slate-500 dark:text-slate-400">
              <span className="italic">&ldquo;Hey, kids! What&apos;s for dinner?&rdquo;</span>{' '}
              <span className="not-italic font-medium text-slate-400 dark:text-slate-500">
                — Irving B., Severance
              </span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isOffline && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
              title="Modalità offline: visualizzi i dati salvati sul dispositivo"
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}

          <button
            type="button"
            onClick={onToggleVisualStyle}
            aria-label={
              isLiquidGlass
                ? 'Passa a stile Classico'
                : 'Passa a stile Liquid Glass'
            }
            title={
              isLiquidGlass
                ? 'Stile Liquid Glass attivo (clicca per Classico)'
                : 'Stile Classico attivo (clicca per Liquid Glass)'
            }
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition active:scale-95 ${
              isLiquidGlass
                ? 'glass-active-blue border-blue-500 bg-blue-600 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Aggiorna dalla cache"
            title={
              generatedAt
                ? `Aggiorna dalla cache (sincronizzata ogni 3 ore · ultimo agg. ${formatRelativeSyncTime(generatedAt)})`
                : 'Aggiorna dalla cache (sincronizzata ogni 3 ore)'
            }
            className="glass-control flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 active:scale-95 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={resolvedDark ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            title={resolvedDark ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            className="glass-control flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {resolvedDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-blue-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
