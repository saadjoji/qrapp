/* Reliable Qibla bearing + device compass. Isolated from Mushaf code. */
(() => {
    'use strict';

    const KAABA = Object.freeze({ lat: 21.422487, lon: 39.826206 });
    const $ = (id) => document.getElementById(id);
    let bearing = null;
    let heading = null;
    let watchId = null;
    let orientationHandler = null;
    let usingAbsoluteSensor = false;
    let bestAccuracy = null;
    let gpsAccuracy = null;
    let motionHandler = null;
    let lastMotionNotice = 0;\n    let alignmentWasActive = false;

    const normalize = (degrees) => ((degrees % 360) + 360) % 360;
    const radians = (degrees) => degrees * Math.PI / 180;

    // Initial great-circle bearing from the user's coordinates to Al-Masjid Al-Haram.
    function calculateQiblaBearing(latitude, longitude) {
        const phi1 = radians(latitude);
        const phi2 = radians(KAABA.lat);
        const deltaLambda = radians(KAABA.lon - longitude);
        const y = Math.sin(deltaLambda) * Math.cos(phi2);
        const x = Math.cos(phi1) * Math.sin(phi2) -
            Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
        return normalize(Math.atan2(y, x) * 180 / Math.PI);
    }

    function setStatus(message, state) {
        const node = $('qiblaStatus');
        if (!node) return;
        node.textContent = message;
        node.dataset.state = state || 'info';
    }

    function renderCompass() {
        if (bearing === null) return;
        $('qiblaBearing').textContent = Math.round(bearing) + '°';
        const ring = $('qiblaCompassRing');
        const orbit = $('qiblaTargetOrbit');
        if (ring) ring.style.transform = 'rotate(' + (heading === null ? 0 : -heading) + 'deg)';
        if (orbit) orbit.style.transform = 'rotate(' + bearing + 'deg)';
        const relativeBearing = heading === null ? bearing : normalize(bearing - heading);
        updateAlignmentStatus(relativeBearing);
    }

    function updateAlignmentStatus(relativeBearing) {
        if (gpsAccuracy !== null && gpsAccuracy > 100) {
            setStatus('إشارة GPS ضعيفة. انتظر تحسّن الموقع قبل التأكد من اتجاه القبلة.', 'warning');
            return;
        }
        if (bestAccuracy !== null && bestAccuracy >= 0 && bestAccuracy > 25) {
            setStatus('قراءة البوصلة غير دقيقة حالياً. أبعد الهاتف عن المعادن وعاير المستشعر بحركة رقم 8.', 'warning');
            return;
        }
        const error = Math.min(relativeBearing, 360 - relativeBearing);
        const preciselyAligned = heading !== null && error <= 2;
        const kaabaCue = $('qiblaAlignmentKaaba');
        if (kaabaCue) kaabaCue.classList.toggle('is-aligned', preciselyAligned);

        if (preciselyAligned && !alignmentWasActive) {
            if (typeof navigator.vibrate === 'function') navigator.vibrate([90, 45, 90]);
        }
        alignmentWasActive = preciselyAligned;

        if (preciselyAligned) {
            setStatus('ما شاء الله! اتجاه الهاتف مطابق للقبلة بدقة.', 'success');
        } else if (error <= 5) {
            setStatus('ممتاز! أنت قريب جداً من اتجاه القبلة. حرّك الهاتف قليلاً للوصول للتطابق الدقيق.', 'success');
        } else if (error <= 12) {
            setStatus('قريب جداً من القبلة. حرّك الهاتف قليلاً حتى يتطابق السهم مع علامة القبلة.', 'info');
        } else {
            setStatus('حرّك الهاتف حتى يتجه رأس السهم إلى علامة القبلة داخل البوصلة.', 'info');
        }
    }

    function onAbsoluteOrientation(event) {
        if (typeof event.webkitCompassHeading === 'number' &&
            Number.isFinite(event.webkitCompassHeading)) {
            heading = normalize(event.webkitCompassHeading);
            bestAccuracy = typeof event.webkitCompassAccuracy === 'number'
                ? event.webkitCompassAccuracy : null;
        } else if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
            const screenAngle = screen.orientation &&
                typeof screen.orientation.angle === 'number'
                ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
            heading = normalize(360 - event.alpha + screenAngle);
        } else {
            return;
        }
        renderCompass();
    }

    function onRelativeOrientation(event) {
        // Relative alpha is not a trustworthy compass north reference. Never
        // present it as a confirmed Qibla direction.
        if (event && event.absolute === true) {
            onAbsoluteOrientation(event);
            return;
        }
        if (heading === null) {
            setStatus('تم حساب اتجاه القبلة بالدرجات، لكن مستشعر هاتفك لا يوفّر الشمال الحقيقي. لا تعتمد على السهم وحده.', 'warning');
        }
    }

    function startMotionCalibrationGuide() {
        if (motionHandler) window.removeEventListener('devicemotion', motionHandler, true);
        motionHandler = (event) => {
            const a = event.accelerationIncludingGravity;
            if (!a || heading !== null) return;
            const magnitude = Math.sqrt(
                (Number(a.x) || 0) ** 2 +
                (Number(a.y) || 0) ** 2 +
                (Number(a.z) || 0) ** 2
            );
            const now = Date.now();
            if (magnitude > 11.5 && now - lastMotionNotice > 5000) {
                lastMotionNotice = now;
                setStatus('تم رصد حركة الهاتف. حرّكه بهدوء على شكل رقم 8 عدة مرات لمساعدة مستشعر البوصلة على المعايرة.', 'info');
            }
        };
        window.addEventListener('devicemotion', motionHandler, true);
    }

    async function enableCompassFromUserGesture() {
        if (!('DeviceOrientationEvent' in window)) {
            setStatus('هذا الجهاز لا يدعم مستشعر البوصلة. يمكنك الاستفادة من زاوية القبلة، لكن لا يمكن توجيه السهم تلقائياً.', 'warning');
            return false;
        }

        // iOS requires requestPermission to be called directly from the tap,
        // before awaiting geolocation (otherwise the user activation is lost).
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
            try {
                const permission = await DeviceOrientationEvent.requestPermission();
                if (permission !== 'granted') {
                    setStatus('لم تسمح بتشغيل البوصلة. اسمح بحركة واتجاه الجهاز من إعدادات المتصفح ثم أعد المحاولة.', 'warning');
                    return false;
                }
            } catch (error) {
                setStatus('تعذر أخذ إذن البوصلة: ' + error.message, 'error');
                return false;
            }
        }

        if (orientationHandler) {
            window.removeEventListener('deviceorientationabsolute', orientationHandler, true);
            window.removeEventListener('deviceorientation', orientationHandler, true);
        }

        orientationHandler = onAbsoluteOrientation;
        usingAbsoluteSensor = 'ondeviceorientationabsolute' in window;
        if (usingAbsoluteSensor) {
            window.addEventListener('deviceorientationabsolute', orientationHandler, true);
            // Some browsers expose the same absolute data only on this event.
            window.addEventListener('deviceorientation', onRelativeOrientation, true);
        } else {
            window.addEventListener('deviceorientation', onRelativeOrientation, true);
        }
        startMotionCalibrationGuide();
        setStatus('تم تشغيل مستشعر الاتجاه. حرّك الهاتف ببطء على شكل رقم 8 إذا كانت قراءة البوصلة غير مستقرة.', 'info');
        return true;
    }

    function handlePosition(position, isInitial) {
        const coords = position.coords;
        const lat = coords.latitude;
        const lon = coords.longitude;
        if (!Number.isFinite(lat) || !Number.isFinite(lon) ||
            Math.abs(lat) > 90 || Math.abs(lon) > 180) {
            setStatus('الموقع المستلم غير صالح. أعد محاولة تحديد موقعك.', 'error');
            return;
        }

        bearing = calculateQiblaBearing(lat, lon);
        const accuracy = Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : null;
        gpsAccuracy = accuracy;
        $('qiblaLocation').textContent = accuracy !== null
            ? 'تم تحديد موقعك — دقة GPS التقريبية ' + accuracy + ' متر'
            : 'تم تحديد موقعك';
        renderCompass();

        if (accuracy !== null && accuracy > 100) {
            setStatus('إشارة GPS ضعيفة (دقتها نحو ' + accuracy + ' متر). انتظر تحسّن الموقع قبل الاعتماد على الاتجاه.', 'warning');
        } else if (heading === null) {
            setStatus('تم حساب زاوية القبلة. ننتظر قراءة بوصلة الشمال الحقيقي من الهاتف.', 'info');
        }
    }

    function startLocationWatch() {
        if (!navigator.geolocation) {
            setStatus('المتصفح لا يدعم تحديد الموقع.', 'error');
            return;
        }
        setStatus('جارٍ تحديد موقعك بدقة...', 'info');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                handlePosition(position, true);
                if (watchId === null) {
                    watchId = navigator.geolocation.watchPosition(
                        (nextPosition) => handlePosition(nextPosition, false),
                        (error) => {
                            if (error.code === 1) setStatus('أُلغي إذن الموقع. فعّله من إعدادات المتصفح.', 'warning');
                        },
                        { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
                    );
                }
            },
            (error) => {
                const messages = {
                    1: 'يرجى السماح للتطبيق بالوصول إلى الموقع.',
                    2: 'تعذر تحديد موقعك. فعّل GPS وحاول في مكان مفتوح.',
                    3: 'انتهت مهلة GPS. انتظر قليلاً ثم أعد المحاولة.'
                };
                setStatus(messages[error.code] || 'حدث خطأ أثناء تحديد الموقع.', 'error');
            },
            { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 }
        );
    }

    document.addEventListener('DOMContentLoaded', () => {
        const button = $('btnStartQibla');
        if (!button) return;
        button.addEventListener('click', async () => {
            if (!window.isSecureContext) {
                setStatus('يلزم فتح التطبيق عبر HTTPS لتشغيل الموقع والبوصلة.', 'error');
                return;
            }
            button.disabled = true;
            button.textContent = 'جارٍ تشغيل البوصلة...';
            try {
                await enableCompassFromUserGesture();
                startLocationWatch();
            } finally {
                button.disabled = false;
                button.textContent = 'تحديث موقعي ومعايرة البوصلة';
            }
        });
    });
})();
