/* EJ-KOSEN LMS Service Worker — Offline-First App Shell + On-Demand Materials Cache */
const APP_CACHE = 'ejk-shell-v1.0.0';
const CATALOG_CACHE = 'ejk-catalog-v1.0.0';
const MEDIA_CACHE = 'ejk-media-v1.0.0';

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './brand/ej-kosen-logo-sm.png',
  './brand/ej-kosen-logo-dark-sm.png',
  './brand/bekosen-badge.png',
  './brand/bekosen-logo.jpg',
  './brand/ej-mark.png',
  './brand/favicon-64.png',
  './brand/icon-192.png',
  './brand/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const valid = new Set([APP_CACHE, CATALOG_CACHE, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !valid.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Skip non-http(s) schemes and GitHub/Apps Script API writes
  if (!url.protocol.startsWith('http')) return;
  if (url.hostname === 'api.github.com' || url.hostname.includes('script.google.com')) return;

  // Catalog JSON: Network-first with fast offline cache fallback
  if (url.pathname.endsWith('catalog.json') || url.pathname.endsWith('version.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CATALOG_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Materials (PDF/HTML): Cache-first once downloaded/opened (smart bandwidth saving)
  if (url.pathname.includes('/materials/') || url.pathname.endsWith('.pdf')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(MEDIA_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Fonts: Stale-while-revalidate
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(APP_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // Same-origin App Shell: Stale-while-revalidate with index.html navigation fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok && res.type === 'basic') {
              const copy = res.clone();
              caches.open(APP_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => {
            if (req.mode === 'navigate') {
              return caches.match('./index.html');
            }
            return cached;
          });
        return cached || net;
      })
    );
  }
});
