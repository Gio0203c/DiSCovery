/**
 * Barra di navigazione principale adattiva (palette blu, capsula scorrevole in Liquid Glass):
 * - su desktop/tablet appare come tab orizzontale sotto l'header;
 * - su smartphone diventa una dock galleggiante con capsula in vetro liquido che scorre
 *   fluidamente da una sezione all'altra trascinando col dito/mouse o con scroll orizzontale.
 */

import { useRef, useState } from 'react';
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
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pointerStateRef = useRef<{
    pointerId: number;
    startX: number;
    startIndex: number;
    fromActiveSlot: boolean;
    dragging: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const wheelCooldownRef = useRef(0);

  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const activeIndex = Math.max(
    0,
    ITEMS.findIndex((item) => item.id === activeTab),
  );
  const displayPosition = dragProgress ?? activeIndex;

  const computeProgress = (clientX: number): number => {
    const track = trackRef.current;
    const state = pointerStateRef.current;
    if (!track || !state) return activeIndex;

    const rect = track.getBoundingClientRect();
    const innerLeft = rect.left + 6;
    const innerWidth = Math.max(1, rect.width - 12);
    const slotWidth = innerWidth / ITEMS.length;

    const raw = state.fromActiveSlot
      ? state.startIndex + (clientX - state.startX) / slotWidth
      : (clientX - innerLeft) / slotWidth - 0.5;

    return Math.max(0, Math.min(ITEMS.length - 1, raw));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;

    const rect = track.getBoundingClientRect();
    const innerLeft = rect.left + 6;
    const slotWidth = Math.max(1, (rect.width - 12) / ITEMS.length);
    const touchedSlot = Math.floor((e.clientX - innerLeft) / slotWidth);

    pointerStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startIndex: activeIndex,
      fromActiveSlot: touchedSlot === activeIndex,
      dragging: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const deltaX = Math.abs(e.clientX - state.startX);
    if (!state.dragging) {
      if (deltaX < 6) return;
      state.dragging = true;
      suppressClickRef.current = true;
      setIsDragging(true);
      try {
        trackRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Alcuni browser o ambienti sintetici potrebbero non supportare setPointerCapture
      }
    }

    const progress = computeProgress(e.clientX);
    setDragProgress(progress);

    const targetIndex = Math.max(0, Math.min(ITEMS.length - 1, Math.round(progress)));
    const nextTab = ITEMS[targetIndex]?.id;
    if (nextTab && nextTab !== activeTab) {
      onChangeTab(nextTab);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const wasDragging = state.dragging;
    pointerStateRef.current = null;
    setIsDragging(false);
    setDragProgress(null);

    if (wasDragging) {
      try {
        if (trackRef.current?.hasPointerCapture(e.pointerId)) {
          trackRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignora
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLElement>) => {
    const absX = Math.abs(e.deltaX);
    const absY = Math.abs(e.deltaY);
    if (absX <= 12 && absY <= 16) return;

    const now = Date.now();
    if (now - wheelCooldownRef.current < 260) return;

    const delta = absX >= absY ? e.deltaX : e.deltaY;
    const step = delta > 0 ? 1 : -1;
    const nextIndex = Math.max(0, Math.min(ITEMS.length - 1, activeIndex + step));
    if (nextIndex !== activeIndex) {
      wheelCooldownRef.current = now;
      onChangeTab(ITEMS[nextIndex].id);
    }
  };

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

      {/* Dock inferiore interattiva su smartphone: tap, trascinamento col dito o scroll orizzontale */}
      <nav
        aria-label="Navigazione mobile"
        onWheel={handleWheel}
        className="glass-dock fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0F172A]/95 md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className="relative grid touch-pan-y select-none grid-cols-4 p-1.5"
        >
          {/* Lente scorrevole in vetro liquido che segue tap e trascinamento */}
          <div
            aria-hidden="true"
            style={{
              width: 'calc((100% - 12px) / 4)',
              top: '6px',
              bottom: '6px',
              left: '6px',
              transform: `translateX(${displayPosition * 100}%) scale(${isDragging ? 1.06 : 1})`,
              transition: isDragging
                ? 'box-shadow 150ms ease, background 150ms ease'
                : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease',
            }}
            className={`glass-dock-thumb pointer-events-none absolute ${
              isDragging ? 'glass-dock-thumb-dragging' : ''
            }`}
          />

          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (suppressClickRef.current) return;
                  onChangeTab(item.id);
                }}
                className={`relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold transition-colors active:scale-95 ${
                  active
                    ? 'text-blue-700 dark:text-blue-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
