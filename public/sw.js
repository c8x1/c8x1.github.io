const CACHE_NAME = 'daily-folio-shell-v5';
const CORE_PATHS = [
  './',
  './edition/',
  './read/',
  './paper/',
  './oss/',
  './editions/',
  './research/',
  './saved/',
  './archive/',
  './archive/read/',
  './folio-client.js',
  './folio-sync.js',
  './folio-app.js',
  './favicon.svg',
  './manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_PATHS).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache PocketBase API responses in Service Worker
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_/')) return;

  // Network-first for HTML & shell JS so UI updates arrive promptly
  const isFreshResource =
    req.headers.get('accept')?.includes('text/html') ||
    url.pathname.endsWith('/folio-app.js') ||
    url.pathname.endsWith('/folio-sync.js') ||
    url.pathname.endsWith('/folio-client.js');

  if (isFreshResource) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('./')))
    );
    return;
  }

  // Cache-first for static assets
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
