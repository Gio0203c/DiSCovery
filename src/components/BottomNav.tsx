/**
 * Barra di navigazione principale adattiva (palette blu, capsula flottante in Liquid Glass):
 * - su desktop/tablet appare come tab orizzontale sotto l'header;
 * - su smartphone diventa una dock galleggiante in vetro liquido (o barra fissa in Classico).
 */

import { CalendarRange, Database, Search, UtensilsCrossed } from 'lucide-react';

export type AppTab = 'today' | 'search' | 'history' | 'vivenda';

interface NavItem {
  id: AppTab;
  label: string;
  icon: typeof UtensilsCrossed;
}

const ITEMS: NavItem[] = [
  { id: 'today', label: 'Menù', icon: UtensilsCrossed },
  { id: 'search', label: 'Cerca', icon: Search },
  { id: 'history', label: 'Storico DB', icon: Database },
  { id: 'vivenda', label: 'Vivenda', icon: CalendarRange },
];

interface BottomNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
}

export function BottomNav({ activeTab, onChangeTab }: BottomNavProps) {
  return (
    <>
      {/* Navigazione orizzontale su tablet/desktop */}
      <nav
        aria-label="Navigazione principale"
        className="glass-header hidden border-b border-slate-200/90 bg-white/80 backdrop-blur-sm dark:border-slate-800/90 dark:bg-[#0F172A]/80 md:block"
      >
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'glass-active-blue bg-blue-600 text-white shadow-xs shadow-blue-600/25'
                    : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Dock inferiore su smartphone (flottante in stile Liquid Glass) */}
      <nav
        aria-label="Navigazione mobile"
        className="glass-dock fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0F172A]/95 md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 px-1.5 py-1.5">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1 text-[11px] font-semibold transition active:scale-95 ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                    active
                      ? 'bg-blue-100/90 shadow-2xs dark:bg-blue-500/25'
                      : ''
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
