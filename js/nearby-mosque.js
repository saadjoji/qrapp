/* Nearby mosque finder for the Prayer Times section.
 * Uses the device's current GPS position and OpenStreetMap data.
 */
document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('btnFindNearbyMosque');
    const status = document.getElementById('nearbyMosqueStatus');
    const result = document.getElementById('nearbyMosqueResult');
    const nameEl = document.getElementById('nearbyMosqueName');
    const distanceEl = document.getElementById('nearbyMosqueDistance');
    const directions = document.getElementById('nearbyMosqueDirections');

    if (!button || !status || !result || !nameEl || !distanceEl || !directions) return;

    const MOSQUE_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
    const MOSQUE_CACHE_KEY = 'noor-nearby-mosques-v1';

    const setStatus = (message, state = '') => {
        status.textContent = message;
        status.dataset.state = state;
    };

    const distanceBetween = (lat1, lon1, lat2, lon2) => {
        const rad = value => value * Math.PI / 180;
        const dLat = rad(lat2 - lat1);
        const dLon = rad(lon2 - lon1);
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
        return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const formatDistance = metres => metres < 1000
        ? `${Math.round(metres)} متر`
        : `${(metres / 1000).toFixed(metres < 10000 ? 1 : 0)} كم`;

    async function searchMosque(latitude, longitude, radius) {
        const query = `[out:json][timeout:20];
(
  nwr(around:${radius},${latitude},${longitude})["amenity"="mosque"];
  nwr(around:${radius},${latitude},${longitude})["building"="mosque"];
  nwr(around:${radius},${latitude},${longitude})["amenity"="place_of_worship"]["religion"~"muslim",i];
);
out center tags;`;
        const endpoints = [
            'https://overpass-api.de/api/interpreter',
            'https://overpass.kumi.systems/api/interpreter'
        ];

        let lastError;
        for (const endpoint of endpoints) {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 24000);
            try {
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: 'data=' + encodeURIComponent(query),
                    signal: controller.signal
                });
                if (!response.ok) throw new Error('HTTP ' + response.status);
                const data = await response.json();
                const places = (data.elements || []).map(item => {
                    const lat = Number(item.lat ?? item.center?.lat);
                    const lon = Number(item.lon ?? item.center?.lon);
                    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
                    return {
                        id: item.type + '/' + item.id,
                        lat,
                        lon,
                        name: item.tags?.['name:ar'] || item.tags?.name ||
                            item.tags?.official_name || item.tags?.['name:fr'] || 'مسجد قريب',
                        distance: distanceBetween(latitude, longitude, lat, lon)
                    };
                }).filter(Boolean);
                try {
                    localStorage.setItem(MOSQUE_CACHE_KEY, JSON.stringify({
                        savedAt: Date.now(), latitude, longitude, places
                    }));
                } catch (storageError) {
                    console.warn('[نور القرآن] تعذر حفظ المساجد للاستخدام دون إنترنت:', storageError);
                }
                return places;
            } catch (error) {
                lastError = error;
            } finally {
                clearTimeout(timeout);
            }
        }
        throw lastError || new Error('تعذر الاتصال بخدمة البحث عن المساجد');
    }

    async function findNearest(latitude, longitude) {
        try {
            let places = await searchMosque(latitude, longitude, 5000);
            if (!places.length) places = await searchMosque(latitude, longitude, 15000);
            places.sort((a, b) => a.distance - b.distance);
            return places[0] || null;
        } catch (networkError) {
            // Use the most recently downloaded nearby-mosque list when offline.
            try {
                const saved = JSON.parse(localStorage.getItem(MOSQUE_CACHE_KEY) || 'null');
                const cacheAge = saved?.savedAt ? Date.now() - saved.savedAt : Infinity;
                if (!Number.isFinite(cacheAge) || cacheAge < 0 || cacheAge > MOSQUE_CACHE_TTL) {
                    localStorage.removeItem(MOSQUE_CACHE_KEY);
                    throw new Error('بيانات المساجد المحفوظة انتهت صلاحيتها');
                }
                const places = Array.isArray(saved?.places) ? saved.places : [];
                places.forEach(place => {
                    place.distance = distanceBetween(latitude, longitude, place.lat, place.lon);
                    place.cached = true;
                });
                places.sort((a, b) => a.distance - b.distance);
                const nearest = places.find(place => place.distance <= 20000);
                if (nearest) return nearest;
            } catch (storageError) {
                console.warn('[نور القرآن] تعذر قراءة المساجد المحفوظة:', storageError);
            }
            throw networkError;
        }
    }

    button.addEventListener('click', () => {
        if (!navigator.geolocation) {
            setStatus('المتصفح لا يدعم تحديد الموقع. جرّب فتح التطبيق من هاتفك.', 'error');
            return;
        }

        button.disabled = true;
        button.textContent = 'جارٍ تحديد موقعك...';
        result.hidden = true;
        directions.hidden = true;
        setStatus('اسمح بالوصول إلى الموقع للبحث عن أقرب مسجد...', 'loading');

        navigator.geolocation.getCurrentPosition(async position => {
            try {
                setStatus('تم تحديد موقعك. نبحث عن المساجد القريبة...', 'loading');
                button.textContent = 'جارٍ البحث عن أقرب مسجد...';
                const nearest = await findNearest(position.coords.latitude, position.coords.longitude);

                if (!nearest) {
                    setStatus('لم نعثر على مسجد مسجل في الخرائط ضمن 15 كم من موقعك.', 'empty');
                    return;
                }

                nameEl.textContent = nearest.name;
                distanceEl.textContent = 'يبعد عنك حوالي ' + formatDistance(nearest.distance);
                directions.href = 'https://www.google.com/maps/dir/?api=1&destination=' +
                    encodeURIComponent(nearest.lat + ',' + nearest.lon) + '&travelmode=walking';
                result.hidden = false;
                directions.hidden = false;
                setStatus(nearest.cached ? 'لا يوجد إنترنت؛ نعرض أقرب مسجد من آخر بيانات محفوظة.' : 'تم العثور على أقرب مسجد حسب بيانات الخرائط.', 'success');
            } catch (error) {
                console.warn('[نور القرآن] Nearby mosque search failed:', error);
                setStatus('تعذر تحميل المساجد حالياً. تحقق من الإنترنت وحاول مجدداً.', 'error');
            } finally {
                button.disabled = false;
                button.textContent = 'تحديث أقرب مسجد';
            }
        }, error => {
            const message = error.code === 1
                ? 'لم تسمح بالوصول إلى الموقع. فعّل إذن الموقع ثم أعد المحاولة.'
                : error.code === 2
                    ? 'تعذر تحديد موقعك. تأكد من تشغيل GPS وحاول مجدداً.'
                    : 'استغرق تحديد الموقع وقتاً طويلاً. حاول مرة أخرى.';
            setStatus(message, 'error');
            button.disabled = false;
            button.textContent = 'حاول تحديد أقرب مسجد';
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
});
