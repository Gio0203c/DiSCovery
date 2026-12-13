/**
 * Bottom sheet / modale con tutte le informazioni dettagliate di una mensa:
 * indirizzo, gestore, orari completi, note di servizio (take-away, gluten-free,
 * legenda Vivenda), link a Google Maps e sito ufficiale, filtro allergeni e disclaimer.
 */

import { useEffect } from 'react';
import {
  CalendarRange,
  Clock,
  ExternalLink,
  Info,
  MapPin,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { CanteenLiveStatus } from '../lib/time';
import type { CanteenMetadata, CanteenWeekMenu } from '../lib/types';

interface CanteenInfoSheetProps {
  canteen: CanteenMetadata | null;
  weekMenu: CanteenWeekMenu | null;
  liveStatus: CanteenLiveStatus | null;
  onClose: () => void;
  onOpenAllergens: () => void;
  onOpenVivendaCycle: () => void;
}

export function CanteenInfoSheet({
  canteen,
  weekMenu,
  liveStatus,
  onClose,
  onOpenAllergens,
  onOpenVivendaCycle,
}: CanteenInfoSheetProps) {
  useEffect(() => {
    if (!canteen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canteen, onClose]);

  if (!canteen || !weekMenu) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] md:items-center md:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="canteen-info-title"
    >
      <div
        className="glass-sheet flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl bg-[#F8FAFC] shadow-2xl dark:bg-[#0F172A] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {canteen.provider === 'vivenda' ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  Vivenda · Settimana {weekMenu.vivendaWeekNumber ?? '?'} di 4
                </span>
              ) : (
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  {weekMenu.sourceStatus === 'unpublished'
                    ? 'CIMAS · In attesa'
                    : 'CIMAS · Live'}
                </span>
              )}
              {canteen.secondary && (
                <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Altra sede Roma
                </span>
              )}
              {liveStatus && (
                <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {liveStatus.label}
                </span>
              )}
            </div>
            <h2
              id="canteen-info-title"
              className="mt-1.5 text-lg font-extrabold text-slate-900 dark:text-slate-50"
            >
              {canteen.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {canteen.subtitle} · {canteen.address}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi informazioni mensa"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-slate-600 hover:bg-slate-300/80 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {/* Orari e settimana */}
          <div className="glass-card rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 text-blue-600" /> Orari e periodo
            </h3>
            <p className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              {weekMenu.hoursText}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {weekMenu.weekLabel}
            </p>
          </div>

          {/* Note operative */}
          {weekMenu.notes && (
            <div className="glass-card rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
              <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Info className="h-3.5 w-3.5 text-amber-500" /> Note di servizio
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {weekMenu.notes}
              </p>
            </div>
          )}

          {/* Azioni rapide */}
          <div className="grid grid-cols-2 gap-2">
            <a
              href={canteen.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-active-blue inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
            >
              <MapPin className="h-3.5 w-3.5" /> Apri in Maps
            </a>

            {canteen.sourceUrl ? (
              <a
                href={canteen.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-control inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-[#111827] dark:text-slate-200"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Sito CIMAS
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVivendaCycle();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <CalendarRange className="h-3.5 w-3.5" /> Ciclo 4 sett.
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAllergens();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Apri legenda e filtro allergeni (UE 1–14)
          </button>

          {/* Nota legale / open source */}
          <p className="text-center text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
            Progetto studentesco indipendente (GNU AGPLv3), non affiliato a DiSCo Lazio, CIMAS o Vivenda.
          </p>
        </div>
      </div>
    </div>
  );
}
