/**
 * Barra di navigazione principale adattiva (palette blu):
 * - su desktop/tablet appare come tab orizzontale sotto l'header;
 * - su smartphone resta ancorata in basso in formato compatto con supporto `safe-area-inset-bottom`.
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
        className="hidden border-b border-slate-200/90 bg-white/80 backdrop-blur-sm dark:border-slate-800/90 dark:bg-[#0F172A]/80 md:block"
      >
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-1.5">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs shadow-blue-600/25'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Barra inferiore compatta per smartphone */}
      <nav
        aria-label="Navigazione mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0F172A]/95 md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 px-1 py-1">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition active:scale-95 ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span
                  className={`flex h-6 w-10 items-center justify-center rounded-full transition ${
                    active ? 'bg-blue-100 dark:bg-blue-950/70' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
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
