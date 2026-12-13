/**
 * Service Worker della PWA DiSCovery.
 * Rende l'app installabile su iOS/Android e consultabile offline fin dalla prima visita:
 * - Precarica shell app, asset JS/CSS con hash estratti da index.html e file JSON settimanali.
 * - Strategia network-first con timeout rapido (4s) su navigazione e JSON dei menù.
 * - Strategia cache-first sui bundle immutabili `/assets/` e `/icons/`.
 */

const CACHE_NAME = 'discovery-v14';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './data/menus-current.json',
  './data/dishes-db.json',
  './data/weeks-index.json',
  './data/vivenda-cycle.json',
  './data/castro-dietetics.json',
];

/** Esegue un fetch con timeout breve per evitare lunghe attese su connessioni mobili instabili. */
async function fetchWithTimeout(input, timeoutMs = 4000, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRECACHE_URLS).catch(() => {});

      try {
        const res = await fetch('./index.html', { cache: 'no-cache' });
        if (res.ok) {
          await cache.put('./index.html', res.clone());
          await cache.put('./', res.clone());
          const html = await res.text();
          const assetUrls = new Set();
          const patterns = [
            /<script[^>]+src="([^"]+)"/gi,
            /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/gi,
            /<link[^>]+href="([^"]+)"[^>]+rel="stylesheet"/gi,
          ];
          for (const regex of patterns) {
            let match;
            while ((match = regex.exec(html)) !== null) {
              try {
                const resolved = new URL(match[1], self.registration.scope);
                if (resolved.origin === self.location.origin) {
                  assetUrls.add(resolved.href);
                }
              } catch {
                // Ignora eventuali URL malformati
              }
            }
          }
          if (assetUrls.size > 0) {
            await cache.addAll([...assetUrls]).catch(() => {});
          }
        }
      } catch {
        // L'app resta comunque coperta dai dati in localStorage e dalla app shell base
      }
    })(),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. Navigazione HTML: rete senza cache HTTP disco e fallback alla shell offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(request.url, 4000, { cache: 'no-cache' })
        .then((response) => {
          // Safari rifiuta una Response con redirected=true nelle navigazioni intercettate dal SW
          const safeResponse = response.redirected
            ? new Response(response.body, {
                status: response.status,
                statusText: response.statusText,
                headers: response.headers,
              })
            : response;
          if (safeResponse.ok) {
            const copyIndex = safeResponse.clone();
            const copyRoot = safeResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('./index.html', copyIndex);
              cache.put('./', copyRoot);
            });
          }
          return safeResponse;
        })
        .catch(async () => {
          return (
            (await caches.match(request)) ||
            (await caches.match('./index.html')) ||
            (await caches.match('./'))
          );
        }),
    );
    return;
  }

  // 2. Dati JSON dei menù: rete con timeout rapido e validazione ETag, fallback alla cache locale se offline
  if (url.pathname.includes('/data/') || url.pathname.endsWith('.json')) {
    event.respondWith(
      fetchWithTimeout(request, 4000, { cache: 'no-cache' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(request, { ignoreSearch: true })) ||
            new Response('{"error":"offline"}', {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            })
          );
        }),
    );
    return;
  }

  // 3. Asset immutabili Vite (/assets/) e icone PWA: cache-first istantaneo
  if (url.pathname.includes('/assets/') || url.pathname.includes('/icons/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
    return;
  }

  // 4. Altri asset statici locali: stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    }),
  );
});
