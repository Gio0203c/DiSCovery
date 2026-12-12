/**
 * Bottom sheet / modale per consultare la legenda dei 14 allergeni UE e configurare
 * l'evidenziazione o l'esclusione automatica dei piatti incompatibili nei menù CIMAS.
 */

import { useEffect } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { ALLERGENS } from '../lib/canteens';

interface AllergenSheetProps {
  open: boolean;
  onClose: () => void;
  excludedAllergens: number[];
  onToggleAllergen: (code: number) => void;
  onClearAllergens: () => void;
  hideIncompatible: boolean;
  onToggleHideIncompatible: () => void;
  highlightedCode?: number | null;
}

export function AllergenSheet({
  open,
  onClose,
  excludedAllergens,
  onToggleAllergen,
  onClearAllergens,
  hideIncompatible,
  onToggleHideIncompatible,
  highlightedCode,
}: AllergenSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const list = Object.values(ALLERGENS).sort((a, b) => a.code - b.code);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] md:items-center md:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="allergen-sheet-title"
    >
      <div
        className="glass-sheet flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl bg-[#F8FAFC] shadow-2xl dark:bg-[#0F172A] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2
              id="allergen-sheet-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              Legenda e Filtro Allergeni (UE 1–14)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Seleziona gli allergeni da segnalare o nascondere nei menù CIMAS
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200/80 text-slate-600 hover:bg-slate-300/80 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-200/70 bg-white/60 px-4 py-2.5 dark:border-slate-800/70 dark:bg-[#111827]/60">
          <div className="flex items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={hideIncompatible}
                onChange={onToggleHideIncompatible}
                className="h-4 w-4 rounded border-slate-300 accent-red-600"
              />
              <span>Nascondi i piatti che contengono gli allergeni selezionati</span>
            </label>
            {excludedAllergens.length > 0 && (
              <button
                type="button"
                onClick={onClearAllergens}
                className="shrink-0 text-xs font-bold text-red-600 hover:underline dark:text-red-400"
              >
                Azzera ({excludedAllergens.length})
              </button>
            )}
          </div>
          <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300/90">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              I PDF Vivenda (Roma Tre e Castro Laurenziano) non riportano i codici allergeni per singolo piatto: chiedi sempre conferma in mensa.
            </span>
          </p>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto px-5 py-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {list.map((item) => {
            const selected = excludedAllergens.includes(item.code);
            const highlighted = highlightedCode === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onToggleAllergen(item.code)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${
                  selected
                    ? 'border-red-500 bg-red-50/90 dark:border-red-600 dark:bg-red-950/35'
                    : highlighted
                      ? 'border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/40'
                      : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-[#111827]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                    selected
                      ? 'bg-red-600 text-white'
                      : 'bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-300'
                  }`}
                >
                  {item.code}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.name}
                    </span>
                    {selected && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700 dark:bg-red-950/70 dark:text-red-300">
                        <Check className="h-3 w-3" /> Escluso
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
