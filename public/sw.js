// Minimal Service Worker for Linux-Monitor PWA installability.
// Never caches /api/* calls to guarantee live telemetry and fresh auth state.
const CACHE_NAME = 'linux-monitor-shell-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(['/manifest.webmanifest', '/pwa-192.png', '/pwa-512.png', '/favicon.png']).catch(() => {})
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/index.html').then((res) => res || Response.error()))
    );
    return;
  }

  event.respondWith(
    fetch(req).catch(() => caches.match(req).then((res) => res || Response.error()))
  );
});
