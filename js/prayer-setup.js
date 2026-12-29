(() => {
  'use strict';
  const SETUP_KEY = 'noor-prayer-first-setup-v1';
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let busy = false;

  function status(message) {
    const el = $('noorPrayerSetupStatus');
    if (el) el.textContent = message;
  }
  async function waitUntil(test, timeoutMs, intervalMs = 350) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      try { if (test()) return true; } catch (_) {}
      await wait(intervalMs);
    }
    return false;
  }
  function populateVoices() {
    const source = $('adhanVoiceSelect');
    const target = $('noorSetupAdhanVoice');
    if (!source || !target || !source.options.length) return;
    const selected = localStorage.getItem('noor-adhan-voice-v1') || source.value || 'beautiful_cc0';
    target.replaceChildren(...Array.from(source.options).map(option => {
      const copy = document.createElement('option');
      copy.value = option.value;
      copy.textContent = option.textContent;
      return copy;
    }));
    target.value = selected;
  }
  function showGate() {
    const gate = $('noorPrayerSetupGate');
    if (!gate) return;
    populateVoices();
    const autoToggle = $('noorSetupAutoAdhan');
    if (autoToggle) autoToggle.checked = localStorage.getItem('noor-adhan-auto-v1') !== '0';
    let savedPrayers = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    try {
      const parsed = JSON.parse(localStorage.getItem('noor-adhan-prayers-v1') || 'null');
      if (Array.isArray(parsed)) savedPrayers = parsed;
    } catch (_) {}
    document.querySelectorAll('[data-setup-prayer]').forEach(el => { el.checked = savedPrayers.includes(el.dataset.setupPrayer); });
    gate.hidden = localStorage.getItem(SETUP_KEY) === '1';
  }
  function openPrayerView() {
    const nav = document.querySelector('.nav-btn[data-target="view-prayer"]') ||
                document.querySelector('[data-target="view-prayer"]');
    if (nav) nav.click();
  }
  function startBrowserPermissionPrompt() {
    if (window.NoorAndroid && typeof window.NoorAndroid.requestNotificationPermission === 'function') {
      const button = $('btnEnableAdhanNotifications');
      if (button) button.click();
      return null;
    }
    if (!('Notification' in window)) throw new Error('هذا المتصفح لا يدعم الإشعارات. افتح التطبيق من متصفح يدعمها.');
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    if (Notification.permission === 'denied') throw new Error('إشعارات التطبيق محظورة من إعدادات المتصفح. فعّلها ثم أعد المحاولة.');
    // Ask immediately during the user's tap, before any asynchronous work.
    return Notification.requestPermission();
  }
  async function runSetup() {
    if (busy) return;
    busy = true;
    const button = $('noorPrayerSetupStart');
    if (button) { button.disabled = true; button.textContent = 'جارٍ التفعيل…'; }
    try {
      const chosenPrayers = Array.from(document.querySelectorAll('[data-setup-prayer]:checked')).map(el => el.dataset.setupPrayer);
      if (!chosenPrayers.length) throw new Error('اختر صلاة واحدة على الأقل للتنبيه.');
      localStorage.setItem('noor-adhan-prayers-v1', JSON.stringify(chosenPrayers));
      document.querySelectorAll('[data-adhan-prayer]').forEach(el => {
        el.checked = chosenPrayers.includes(el.dataset.adhanPrayer);
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
      const autoChoice = $('noorSetupAutoAdhan')?.checked === true;
      const mainAutoToggle = $('adhanAutoToggle');
      if (mainAutoToggle && mainAutoToggle.checked !== autoChoice) {
        mainAutoToggle.checked = autoChoice;
        mainAutoToggle.dispatchEvent(new Event('change', { bubbles: true }));
      }

      let permissionPromise;
      try { permissionPromise = startBrowserPermissionPrompt(); }
      catch (error) { throw error; }

      status('نطلب إذن الموقع ونحمّل مواقيت الصلاة حسب موقعك…');
      openPrayerView();
      const prayerReady = await waitUntil(() => {
        const grid = $('prayerGrid');
        const latRaw = localStorage.getItem('prayer_lat');
        const lonRaw = localStorage.getItem('prayer_lon');
        const lat = latRaw === null || latRaw === '' ? NaN : Number(latRaw);
        const lon = lonRaw === null || lonRaw === '' ? NaN : Number(lonRaw);
        return !!(grid && grid.dataset.timezone && Number.isFinite(lat) && Number.isFinite(lon));
      }, 40000);
      if (!prayerReady) {
        throw new Error('لم نتمكن من تثبيت موقعك ومواقيت الصلاة. تأكد من تشغيل GPS والسماح للموقع، ثم أعد المحاولة.');
      }

      // Android alarms need future-day timings too, not only today's prayer cards.
      const calendarReady = await waitUntil(() =>
        Array.isArray(window.noorPrayerCalendarData) && window.noorPrayerCalendarData.length > 0, 50000, 500);
      if (!calendarReady) {
        throw new Error('تم تحميل مواقيت اليوم، لكن تقويم الأيام القادمة غير محفوظ بعد. اتصل بالإنترنت مرة واحدة لإكمال إعداد الأذان دون اتصال.');
      }

      if (permissionPromise) {
        const permission = await permissionPromise;
        if (permission !== 'granted') throw new Error('لم تمنح إذن الإشعارات. اسمح بها ثم اضغط زر التفعيل مرة أخرى.');
      }

      const voice = $('noorSetupAdhanVoice')?.value || 'mansour';
      const voiceSelect = $('adhanVoiceSelect');
      if (!voiceSelect) throw new Error('تعذر العثور على إعداد صوت الأذان.');
      voiceSelect.value = voice;
      voiceSelect.dispatchEvent(new Event('change', { bubbles: true }));

      status('جارٍ تحميل صوت الأذان وحفظه على هذا الجهاز…');
      const downloadButton = $('btnDownloadAdhan');
      if (!downloadButton) throw new Error('زر تحميل الأذان غير موجود في الصفحة.');
      downloadButton.click();
      const audioReady = await waitUntil(() => {
        const message = $('adhanAudioStatus')?.textContent || '';
        const nativeCached = window.NoorAndroid?.isAdhanAudioCached?.(voice) === true;
        return nativeCached || (!downloadButton.disabled && /تم تحميل|محفوظ ويعمل دون إنترنت|تم حفظ أذان/.test(message));
      }, 100000, 500);
      if (!audioReady) {
        const message = $('adhanAudioStatus')?.textContent || '';
        throw new Error(message || 'تعذر حفظ صوت الأذان. تحقق من الإنترنت ثم أعد المحاولة.');
      }

      if (!(window.NoorAndroid && typeof window.NoorAndroid.requestNotificationPermission === 'function')) {
        if (window.noorOneSignalReady) {
          try { await window.noorOneSignalReady; }
          catch (_) { throw new Error('تعذر الاتصال بخدمة الإشعارات. تحقق من الإنترنت ثم أعد المحاولة.'); }
        }
        const notificationButton = $('btnEnableAdhanNotifications');
        if (!notificationButton) throw new Error('زر تفعيل الإشعارات غير موجود في الصفحة.');
        notificationButton.click();
      }

      status('نتحقق من تفعيل الإشعارات وربط هذا الجهاز بمواقيت الصلاة…');
      const notificationsReady = await waitUntil(() =>
        localStorage.getItem('noor-adhan-notify-v1') === '1' &&
        !!$('adhanNotifyCard')?.classList.contains('is-enabled'), 35000, 400);
      if (!notificationsReady) {
        throw new Error('لم يكتمل تفعيل الإشعارات. افتح إعدادات التطبيق واسمح بالإشعارات ثم أعد المحاولة.');
      }

      localStorage.setItem(SETUP_KEY, '1');
      const gate = $('noorPrayerSetupGate');
      if (gate) gate.hidden = true;
      status('اكتمل الإعداد.');
    } catch (error) {
      console.error('[نور القرآن] تعذر إكمال الإعداد الأول:', error);
      status(error?.message || 'تعذر إكمال الإعداد. تحقق من الأذونات والاتصال ثم أعد المحاولة.');
    } finally {
      busy = false;
      if (button) { button.disabled = false; button.textContent = 'إعادة المحاولة / الدخول'; }
    }
  }

  function init() {
    // The first-run screen is made of independent permission/action cards.
    // Do not abort initialization when the optional legacy "start" button is absent.
    populateVoices();
    const button = $('noorPrayerSetupStart');
    if (button) button.addEventListener('click', runSetup);
    const offlineButton = $('noorPrayerSetupOffline');
    if (offlineButton) offlineButton.addEventListener('click', () => {
      status('دخلت إلى التطبيق دون إكمال إعداد الأذان. المواقيت والصوت والتنبيهات التي سبق حفظها تبقى متاحة؛ أكمل الإعداد عند توفر الإنترنت.');
      const gate = $('noorPrayerSetupGate');
      if (gate) gate.hidden = true;
    });
    showGate();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();