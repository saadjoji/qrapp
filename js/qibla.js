/* Qibla compass for Noor Quran — isolated from the Mushaf code. */
(() => {
    'use strict';
    const KAABA = { lat: 21.422487, lon: 39.826206 };
    const $ = (id) => document.getElementById(id);
    let bearing = null;
    let heading = null;
    let watchId = null;
    let started = false;

    function normalize(deg) { return ((deg % 360) + 360) % 360; }

    function calculateBearing(lat, lon) {
        const toRad = (v) => v * Math.PI / 180;
        const p1 = toRad(lat), p2 = toRad(KAABA.lat);
        const dl = toRad(KAABA.lon - lon);
        const y = Math.sin(dl) * Math.cos(p2);
        const x = Math.cos(p1) * Math.sin(p2) -
            Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
        return normalize(Math.atan2(y, x) * 180 / Math.PI);
    }

    function updateCompass() {
        if (bearing === null) return;
        $('qiblaBearing').textContent = Math.round(bearing) + '°';
        if (heading !== null) {
            $('qiblaNeedle').style.transform = 'translate(-50%,-50%) rotate(' + (bearing - heading) + 'deg)';
            $('qiblaStatus').textContent = 'البوصلة تعمل — وجّه السهم نحو القبلة.';
        } else {
            $('qiblaNeedle').style.transform = 'translate(-50%,-50%) rotate(' + bearing + 'deg)';
            $('qiblaStatus').textContent = 'تم حساب اتجاه القبلة. حرّك الهاتف لمعايرة البوصلة أو فعّل مستشعر الاتجاه.';
        }
    }

    function onOrientation(event) {
        let value = null;
        if (typeof event.webkitCompassHeading === 'number') {
            value = event.webkitCompassHeading;
        } else if (typeof event.alpha === 'number') {
            const angle = screen.orientation && typeof screen.orientation.angle === 'number'
                ? screen.orientation.angle : (window.orientation || 0);
            value = 360 - event.alpha + angle;
        }
        if (value !== null && Number.isFinite(value)) {
            heading = normalize(value);
            updateCompass();
        }
    }

    function startOrientation() {
        if (!('DeviceOrientationEvent' in window)) {
            $('qiblaStatus').textContent = 'البوصلة غير مدعومة في هذا الجهاز. يظهر لك اتجاه القبلة بالدرجات.';
            return;
        }
        window.addEventListener('deviceorientationabsolute', onOrientation, true);
        window.addEventListener('deviceorientation', onOrientation, true);
    }

    async function requestCompassPermission() {
        if (typeof DeviceOrientationEvent !== 'undefined' &&
            typeof DeviceOrientationEvent.requestPermission === 'function') {
            try {
                const permission = await DeviceOrientationEvent.requestPermission();
                if (permission !== 'granted') {
                    $('qiblaStatus').textContent = 'لم يتم السماح باستعمال البوصلة. يمكنك السماح بها من إعدادات المتصفح.';
                    return false;
                }
            } catch (error) {
                $('qiblaStatus').textContent = 'تعذر تفعيل البوصلة: ' + error.message;
                return false;
            }
        }
        startOrientation();
        return true;
    }

    function locate() {
        if (!navigator.geolocation) {
            $('qiblaStatus').textContent = 'تحديد الموقع غير مدعوم في هذا المتصفح.';
            return;
        }
        $('qiblaStatus').textContent = 'جارٍ تحديد موقعك...';
        navigator.geolocation.getCurrentPosition(async (position) => {
            const { latitude, longitude } = position.coords;
            bearing = calculateBearing(latitude, longitude);
            $('qiblaLocation').textContent = 'موقعك: ' + latitude.toFixed(4) + ', ' + longitude.toFixed(4);
            updateCompass();
            const permissionGranted = await requestCompassPermission();
            if (permissionGranted && heading === null) {
                $('qiblaStatus').textContent = 'تم تحديد القبلة. في انتظار قراءة البوصلة؛ تأكد من دعم مستشعر الاتجاه.';
            }
            if (watchId === null) {
                watchId = navigator.geolocation.watchPosition((next) => {
                    const moved = calculateBearing(next.coords.latitude, next.coords.longitude);
                    bearing = moved;
                    $('qiblaLocation').textContent = 'تم تحديث موقعك تلقائياً';
                    updateCompass();
                }, () => {}, { enableHighAccuracy: true, maximumAge: 60000, timeout: 15000 });
            }
        }, (error) => {
            const messages = {
                1: 'يرجى السماح للتطبيق بالوصول إلى الموقع.',
                2: 'تعذر تحديد موقعك حالياً. تحقق من GPS.',
                3: 'انتهت مهلة تحديد الموقع. حاول مرة أخرى.'
            };
            $('qiblaStatus').textContent = messages[error.code] || 'حدث خطأ أثناء تحديد الموقع.';
        }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
    }

    document.addEventListener('DOMContentLoaded', () => {
        const button = $('btnStartQibla');
        if (!button) return;
        button.addEventListener('click', () => {
            if (!window.isSecureContext) {
                $('qiblaStatus').textContent = 'يلزم فتح التطبيق عبر اتصال آمن HTTPS لتحديد الموقع وتشغيل البوصلة.';
                return;
            }
            locate();
        });
    });
})();
