/**
 * Barra di navigazione principale adattiva:
 * - su desktop/tablet appare come tab orizzontale sotto l'header;
 * - su smartphone resta ancorata in basso con supporto alla `safe-area-inset-bottom` iOS/Android.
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
      {/* Desktop / Tablet horizontal navigation */}
      <nav
        aria-label="Navigazione principale"
        className="hidden border-b border-stone-200/80 bg-white/70 backdrop-blur-sm dark:border-stone-800/80 dark:bg-[#171513]/70 md:block"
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
                    ? 'bg-[#D94E28] text-white shadow-sm shadow-[#D94E28]/25'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Navigazione mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200/90 bg-[#FAF8F5]/95 backdrop-blur-md dark:border-stone-800 dark:bg-[#161412]/95 md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 px-1 py-1.5">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                  active
                    ? 'text-[#D94E28] dark:text-[#FF7852]'
                    : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                    active ? 'bg-[#D94E28]/12 dark:bg-[#D94E28]/20' : ''
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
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
