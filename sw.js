const CACHE_NAME = 'noor-quran-pwa-v49';
const MUSHAF_CACHE = 'mushaf-pages-v1';
const API_CACHE = 'noor-quran-api-cache-v20';
const API_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const API_CACHE_TIME_HEADER = 'X-Noor-Quran-Cached-At';
const MAX_MUSHAF_PAGES = 604;
const CORE_ASSETS = [
    './',
    './index.html',
    './mushaf-warsh.json',
    './UthmanicWarsh-v-3.0.woff2',
    './UthmanicWarsh-v-3.0.ttf',
    './css/styles.css',
    './js/app.js',
    './js/qibla.js',
    './js/nearby-mosque.js',
    './js/adhan.js',
    './js/prayer-setup.js',
    './js/data.js',
    './js/offline-store.js',
    './js/offline-manager.js',
    './js/mushaf.js',
    './js/sync-engine.js',
    './assets/wallpapers/wallpaper-atlas.jpg',
    './manifest.json',
    './icons/icon.svg'
];

// ─── Install: cache core assets safely ────────────────────────────
self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        // Cache assets independently: one unavailable file cannot block the update.
        await Promise.allSettled(CORE_ASSETS.map(async (asset) => {
            try {
                const response = await fetch(new Request(asset, { cache: 'reload' }));
                if (response && response.ok) await cache.put(asset, response.clone());
            } catch (error) {
                console.warn('تعذر تخزين ملف التطبيق:', asset, error);
            }
        }));
        await self.skipWaiting();
    })());
});

// ─── Activate: clean old caches ────────────────────────────────────
self.addEventListener('activate', (event) => {
    event.waitUntil(Promise.all([
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    // Keep the current app cache, Mushaf pages, and current API cache.
                    if (
                        cache !== CACHE_NAME &&
                        cache !== MUSHAF_CACHE &&
                        cache !== API_CACHE &&
                        (cache.startsWith('noor-quran-pwa-') || cache.startsWith('noor-quran-api-cache-'))
                    ) {
                        return caches.delete(cache);
                    }
                })
            );
        }),
        pruneExpiredApiCache()
    ]));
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

    // Live JSON data must prefer the network; stale cached API payloads can be incomplete.
    const liveDataRequest =
        url.hostname === 'api.alquran.cloud' ||
        (url.hostname === 'www.mp3quran.net' && /\/api\/v3\/(radios|reciters|meta)/.test(url.pathname)) ||
        (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/hadith-api@'));
    if (liveDataRequest) {
        event.respondWith(networkFirst(event.request, API_CACHE));
        return;
    }

    // ── HTML navigation: network first, cached fallback ───────────
    if (event.request.mode === 'navigate') {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            try {
                const response = await fetch(new Request(event.request, { cache: 'no-cache' }));
                if (response && response.ok) await cache.put('./index.html', response.clone());
                return response;
            } catch (error) {
                return (await cache.match('./index.html')) ||
                       (await cache.match('./')) ||
                       new Response('تعذر فتح التطبيق دون اتصال بالإنترنت.', {
                           status: 503,
                           headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                       });
            }
        })());
        return;
    }

    // ── Downloaded Quran recitations: serve saved audio before network ──
    if (event.request.destination === 'audio' || url.pathname.toLowerCase().endsWith('.mp3')) {
        event.respondWith((async () => {
            const media = await caches.open('noor-quran-offline-media-v1');
            const saved = await media.match(event.request);
            if (saved) return saved;
            return fetch(event.request);
        })());
        return;
    }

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

    // ── Other external GET data/assets: serve cached copy first, refresh when online ──
    // This covers Hadith, Nominatim, Quran metadata, fonts and other API responses.
    // Large audio/video streams and live time APIs were excluded above.
    if (url.origin !== self.location.origin) {
        event.respondWith(staleWhileRevalidate(event.request, API_CACHE));
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
            const response = await fetch(new Request(event.request, { cache: 'no-cache' }));
            if (response && response.ok && response.type !== 'opaque') {
                await cache.put(event.request, response.clone());
            }
            return response;
        } catch (error) {
            const cached = await cache.match(event.request, { ignoreSearch: true });
            if (cached) return cached;

            if (event.request.destination === 'document') {
                return (await cache.match('./index.html')) ||
                       new Response('تعذر تحميل التطبيق. تحقق من اتصال الإنترنت.', {
                           status: 503,
                           headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                       });
            }
            return new Response('', { status: 503, statusText: 'Offline' });
        }
    })());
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


// ─── Network-first strategy for live Quran, Hadith and Radio data ───────────
async function networkFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
        const response = await fetch(request, {
            signal: controller.signal,
            cache: 'no-store'
        });
        if (!response || !response.ok || response.type === 'opaque') {
            throw new Error('Live API returned an unsuccessful response');
        }
        if (response && response.ok && response.type !== 'opaque') {
            try {
                const headers = new Headers(response.headers);
                headers.set(API_CACHE_TIME_HEADER, String(Date.now()));
                const cachedResponse = new Response(response.clone().body, {
                    status: response.status,
                    statusText: response.statusText,
                    headers
                });
                await cache.put(request, cachedResponse);
            } catch (cacheError) {
                console.warn('تعذر حفظ بيانات القرآن أو الأحاديث أو الإذاعات:', cacheError);
            }
        }
        return response;
    } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        return new Response('تعذر جلب البيانات. تحقق من اتصال الإنترنت ثم أعد المحاولة.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
    } finally {
        clearTimeout(timeoutId);
    }
}

// ─── Stale-While-Revalidate Strategy (30-day retention) ───────────
async function pruneExpiredApiCache() {
    try {
        const cache = await caches.open(API_CACHE);
        const requests = await cache.keys();
        await Promise.all(requests.map(async request => {
            const response = await cache.match(request);
            const savedAt = Number(response?.headers?.get(API_CACHE_TIME_HEADER));
            if (!Number.isFinite(savedAt) || Date.now() - savedAt > API_CACHE_TTL_MS || savedAt > Date.now() + 60000) {
                await cache.delete(request);
            }
        }));
    } catch (error) {
        console.warn('تعذر تنظيف التخزين المؤقت القديم:', error);
    }
}

async function staleWhileRevalidate(request, cacheName) {
    const cache = await caches.open(cacheName);
    let cachedResponse = await cache.match(request);

    if (cachedResponse) {
        const savedAt = Number(cachedResponse.headers.get(API_CACHE_TIME_HEADER));
        if (!Number.isFinite(savedAt) || Date.now() - savedAt > API_CACHE_TTL_MS || savedAt > Date.now() + 60000) {
            await cache.delete(request);
            cachedResponse = null;
        }
    }

    const fetchPromise = fetch(request).then(async (networkResponse) => {
        if (networkResponse && networkResponse.ok && networkResponse.type !== 'opaque') {
            try {
                const headers = new Headers(networkResponse.headers);
                headers.set(API_CACHE_TIME_HEADER, String(Date.now()));
                const cacheableResponse = new Response(networkResponse.clone().body, {
                    status: networkResponse.status,
                    statusText: networkResponse.statusText,
                    headers
                });
                await cache.put(request, cacheableResponse);
            } catch (cacheError) {
                console.warn('تعذر حفظ نسخة دون اتصال:', cacheError);
            }
        }
        return networkResponse;
    }).catch(() => cachedResponse);

    return cachedResponse || fetchPromise;
}
