/**
 * Service Worker della PWA DiSCovery.
 * Rende l'app installabile su iOS/Android e consultabile offline fin dalla prima visita:
 * - Precarica shell app, asset JS/CSS con hash estratti da index.html e file JSON settimanali.
 * - Strategia network-first con timeout rapido (4s) su navigazione e JSON dei menù.
 * - Strategia cache-first sui bundle immutabili `/assets/` e `/icons/`.
 */

const CACHE_NAME = 'discovery-v15';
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

/** Costruisce una pagina HTML minima di fallback quando rete e cache sono entrambe non disponibili. */
function buildOfflineHtmlResponse() {
  const html = `<!doctype html>
<html lang="it">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>DiSCovery — Offline</title>
    <style>
      body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#f8fafc;color:#0f172a;padding:24px;text-align:center}
      .card{max-width:340px;background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:24px;box-shadow:0 8px 24px rgba(15,23,42,.06)}
      h1{font-size:18px;margin:0 0 8px}
      p{font-size:14px;color:#475569;margin:0 0 18px;line-height:1.45}
      button{background:#2563eb;color:#fff;border:0;border-radius:12px;padding:10px 18px;font-size:14px;font-weight:700}
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Connessione lenta o assente</h1>
      <p>Non sono riuscito a caricare DiSCovery in questo momento. Riprova tra qualche secondo.</p>
      <button type="button" onclick="location.reload()">Ricarica</button>
    </div>
  </body>
</html>`;
  return new Response(html, {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

/** Esegue un fetch con timeout per evitare lunghe attese su connessioni mobili instabili. */
async function fetchWithTimeout(input, timeoutMs = 6000, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Recupera una risorsa dalla cache del Service Worker evitando match falliti con query string. */
async function matchCached(key, options = { ignoreSearch: true }) {
  try {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(key, options)) || (await caches.match(key, options));
  } catch {
    return undefined;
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
      const indexUrl = new URL('./index.html', self.registration.scope).href;
      const rootUrl = self.registration.scope;

      // Precarica ogni URL singolarmente così un singolo file lento/fallito non svuota l'intera cache
      await Promise.allSettled(
        PRECACHE_URLS.map((url) => cache.add(url).catch(() => {})),
      );

      try {
        const res = await fetch(indexUrl, { cache: 'no-cache' });
        if (res.ok) {
          await cache.put(indexUrl, res.clone()).catch(() => {});
          await cache.put(rootUrl, res.clone()).catch(() => {});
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
            await Promise.allSettled(
              [...assetUrls].map((url) => cache.add(url).catch(() => {})),
            );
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

  // 1. Navigazione HTML: rete senza cache HTTP disco, fallback alla shell offline (mai null/undefined per Safari)
  if (request.mode === 'navigate') {
    const indexUrl = new URL('./index.html', self.registration.scope).href;
    const rootUrl = self.registration.scope;

    event.respondWith(
      fetchWithTimeout(request.url, 6000, { cache: 'no-cache' })
        .then((response) => {
          // Safari rifiuta una Response con redirected=true nelle navigazioni intercettate dal SW
          const safeResponse = response.redirected
            ? new Response(
                response.status === 204 ||
                  response.status === 205 ||
                  response.status === 304
                  ? null
                  : response.body,
                {
                  status: response.status,
                  statusText: response.statusText,
                  headers: response.headers,
                },
              )
            : response;
          if (safeResponse.ok) {
            const copyIndex = safeResponse.clone();
            const copyRoot = safeResponse.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => {
                cache.put(indexUrl, copyIndex).catch(() => {});
                cache.put(rootUrl, copyRoot).catch(() => {});
              })
              .catch(() => {});
          }
          return safeResponse;
        })
        .catch(async () => {
          return (
            (await matchCached(request)) ||
            (await matchCached(indexUrl)) ||
            (await matchCached(rootUrl)) ||
            (await matchCached('./index.html')) ||
            (await matchCached('./')) ||
            buildOfflineHtmlResponse()
          );
        }),
    );
    return;
  }

  // 2. Dati JSON dei menù: rete con timeout rapido e validazione ETag, fallback alla cache locale se offline
  if (url.pathname.includes('/data/') || url.pathname.endsWith('.json')) {
    event.respondWith(
      fetchWithTimeout(request, 6000, { cache: 'no-cache' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy).catch(() => {}))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          return (
            (await matchCached(request)) ||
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

  // 4. Altri asset statici locali: stale-while-revalidate (mai undefined/null)
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy).catch(() => {}))
              .catch(() => {});
          }
          return response;
        })
        .catch(() => cached || Response.error());
      return cached || fetchPromise;
    }),
  );
});
