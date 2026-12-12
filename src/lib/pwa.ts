/**
 * Gestione registrazione e aggiornamento automatico del Service Worker PWA.
 * Risolve la persistenza di versioni vecchie su iOS Safari / "Aggiungi alla schermata Home":
 * - registra `./sw.js` con `updateViaCache: 'none'` per bypassare la cache HTTP su `/sw.js`;
 * - attiva subito un nuovo Service Worker con `SKIP_WAITING` e ricarica una sola volta su `controllerchange`;
 * - controlla gli aggiornamenti al ritorno in primo piano (`visibilitychange` / `pageshow`) e sul refresh manuale.
 */

const UPDATE_CHECK_MIN_INTERVAL_MS = 15_000;

let swRegistration: ServiceWorkerRegistration | null = null;
let hasController = false;
let isReloading = false;
let initialized = false;
let lastUpdateCheckAt = 0;

/** Invia `SKIP_WAITING` a un worker in attesa affinché assuma subito il controllo dell'app. */
function activateWaitingWorker(worker: ServiceWorker | null | undefined): void {
  if (!worker) return;
  worker.postMessage({ type: 'SKIP_WAITING' });
}

/**
 * Controlla se è disponibile una nuova versione del Service Worker su rete.
 * Con `force=true` (es. tap manuale su Aggiorna o `pageshow` da bfcache) ignora il throttle di 15 secondi.
 */
export async function checkForAppUpdate(force = false): Promise<boolean> {
  if (
    !import.meta.env.PROD ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return false;
  }

  if (!navigator.onLine) {
    return false;
  }

  const now = Date.now();
  if (!force && now - lastUpdateCheckAt < UPDATE_CHECK_MIN_INTERVAL_MS) {
    return false;
  }
  lastUpdateCheckAt = now;

  try {
    const reg =
      swRegistration ?? (await navigator.serviceWorker.getRegistration()) ?? null;
    if (!reg) return false;
    swRegistration = reg;

    if (reg.waiting) {
      activateWaitingWorker(reg.waiting);
      return true;
    }

    await reg.update();

    if (reg.waiting) {
      activateWaitingWorker(reg.waiting);
      return true;
    }

    return Boolean(reg.installing);
  } catch {
    return false;
  }
}

/** Registra il Service Worker di produzione e ascolta gli aggiornamenti automatici. */
export function registerServiceWorker(): void {
  if (
    initialized ||
    !import.meta.env.PROD ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }
  initialized = true;
  hasController = Boolean(navigator.serviceWorker.controller);

  // Ricarica l'app una sola volta quando un nuovo Service Worker sostituisce quello precedente
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hasController) {
      hasController = true;
      return;
    }
    if (isReloading) return;
    isReloading = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        swRegistration = reg;

        if (reg.waiting) {
          activateWaitingWorker(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (
              installing.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              activateWaitingWorker(installing);
            }
          });
        });

        lastUpdateCheckAt = Date.now();
        void reg.update().catch(() => {});
      })
      .catch(() => {
        // Registrazione opzionale: l'app funziona regolarmente anche senza SW
      });
  });

  // Quando la PWA iOS/Android torna visibile dal multitasking verifica eventuali nuove build
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForAppUpdate(false);
    }
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      void checkForAppUpdate(true);
    }
  });
}
