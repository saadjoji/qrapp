/* Noor Quran V2 — resilient offline shell.
 * Inspired by proven PWA caching patterns; no external Quran text is cached
 * unless it is explicitly requested by the app.
 */
const CACHE_PREFIX = 'noor-quran-v2-';
const SHELL_CACHE = CACHE_PREFIX + 'shell-40';
const SHELL_FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // A single missing optional resource must not prevent installation.
    await Promise.all(SHELL_FILES.map(async file => {
      try {
        const response = await fetch(file, { cache: 'reload' });
        if (response.ok) await cache.put(file, response);
      } catch (error) {
        console.warn('[Noor Quran] Pre-cache skipped:', file, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== SHELL_CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      await cache.put('./index.html', response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true });
    return cached || cache.match('./index.html');
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    // Refresh the cached copy in the background for the next visit.
    fetch(request).then(response => {
      if (response && response.ok) return cache.put(request, response);
    }).catch(() => {});
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response && response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    return Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  // Always prefer the latest app code and styles after a deployment.
  // Keep cached copies as an offline fallback instead of serving stale JS first.
  if (/\\.(?:js|css|html)$/.test(url.pathname) || url.pathname.endsWith('/')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Other same-origin assets can use cache-first for fast repeat visits.
  event.respondWith(cacheFirst(request));
});
