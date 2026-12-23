const CACHE_NAME = 'noor-quran-pwa-v13';
const MUSHAF_CACHE = 'mushaf-pages-v1';
const API_CACHE = 'noor-quran-api-cache-v13';
const MAX_MUSHAF_PAGES = 604;
const CORE_ASSETS = [
    './',
    './index.html',
    './mushaf-warsh.json',
    './UthmanicWarsh-v-3.0.woff2',
    './css/styles.css',
    './js/app.js',
    './js/data.js',
    './js/mushaf.js',
    './js/sync-engine.js',
    './manifest.json',
    './icons/icon.svg',
    'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cairo:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;500;600;700&display=swap'
];

// ─── Install: cache core assets ────────────────────────────────────
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(CORE_ASSETS);
        })
    );
    self.skipWaiting();
});

// ─── Activate: clean old caches ────────────────────────────────────
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    // Keep mushaf cache and new caches, delete old ones
                    if (cache !== CACHE_NAME && cache !== MUSHAF_CACHE && cache !== API_CACHE) {
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// ─── LRU Mushaf Cache Limiter ──────────────────────────────────────
async function enforceMushafCacheLimit() {
    const cache = await caches.open(MUSHAF_CACHE);
    const keys = await cache.keys();
    if (keys.length > MAX_MUSHAF_PAGES) {
        // Delete oldest entries (FIFO approximation — oldest = first added)
        const toDelete = keys.slice(0, keys.length - MAX_MUSHAF_PAGES);
        await Promise.all(toDelete.map(k => cache.delete(k)));
    }
}

// ─── Fetch Handler ─────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);

    // ── Mushaf page images (GitHub raw CDN) ──────────────────────
    if (url.hostname === 'raw.githubusercontent.com' && url.pathname.includes('/nawafalqari/ayah/')) {
        event.respondWith(mushafCacheStrategy(event.request));
        return;
    }

    // ── Quran/Prayer API calls (Stale-while-revalidate) ──────────
    if (
        url.hostname.includes('api.alquran.cloud') ||
        url.hostname.includes('mp3quran.net') ||
        url.hostname.includes('aladhan.com') ||
        url.hostname.includes('hadith.inapi.ru')
    ) {
        event.respondWith(staleWhileRevalidate(event.request, API_CACHE));
        return;
    }

    // ── Skip audio/radio streams (too large, streaming preferred) ──
    if (url.pathname.endsWith('.mp3')) return;
    if (url.hostname.includes('qurango.net')) return;
    if (url.hostname.includes('radiojar.com')) return;

    // ── Skip time-sync APIs (must always hit network for fresh time) ──
    if (url.hostname.includes('timeapi.io')) return;
    if (url.hostname.includes('worldtimeapi.org')) return;

    // ── Core assets (Cache-first) ─────────────────────────────────
    event.respondWith(
        caches.match(event.request).then((cached) => {
            return cached || fetch(event.request).then((fetchRes) => {
                if (!fetchRes || fetchRes.status !== 200 || fetchRes.type !== 'basic') {
                    return fetchRes;
                }
                const clone = fetchRes.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                return fetchRes;
            });
        })
    );
});

// ─── Mushaf Cache Strategy: Cache → Network → Cache ───────────────

async function mushafCacheStrategy(request) {
    const cache = await caches.open(MUSHAF_CACHE);

    // Check cache first
    const cached = await cache.match(request);
    if (cached) return cached;

    // Retry network request up to 3 times
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const networkRes = await fetch(request);

            if (networkRes.ok) {
                const responseToReturn = networkRes.clone();

                try {
                    await cache.put(request, networkRes.clone());
                    await enforceMushafCacheLimit();
                } catch (cacheError) {
                    console.warn('Mushaf cache error:', cacheError);
                }

                return responseToReturn;
            }
        } catch (err) {
            console.warn('Mushaf image retry:', attempt, err);
        }

        if (attempt < 3) {
            await new Promise(resolve =>
                setTimeout(resolve, 800 * attempt)
            );
        }
    }

    // Final fallback: check cache again
    const fallback = await cache.match(request);
    if (fallback) return fallback;

    return new Response(
        'تعذر تحميل الصفحة. تحقق من اتصال الإنترنت واضغط إعادة المحاولة.',
        {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        }
    );
}


// ─── Stale-While-Revalidate Strategy ──────────────────────────────
async function staleWhileRevalidate(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cachedResponse = await cache.match(request);

    const fetchPromise = fetch(request).then((networkResponse) => {
        if (networkResponse.ok) cache.put(request, networkResponse.clone());
        return networkResponse;
    }).catch(() => cachedResponse);

    return cachedResponse || fetchPromise;
}
