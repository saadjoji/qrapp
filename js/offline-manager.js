(() => {
  'use strict';
  const STORE = window.NoorOfflineStore;
  const MEDIA_CACHE = 'noor-quran-offline-media-v1';
  const HADITH_BOOKS = [
    ['ara-bukhari','صحيح البخاري'],['ara-muslim','صحيح مسلم'],
    ['ara-abudawud','سنن أبي داود'],['ara-nasai','سنن النسائي'],
    ['ara-ibnmajah','سنن ابن ماجه'],['ara-malik','موطأ مالك']
  ];
  const TAFSIRS = [
    ['ar.muyassar','التفسير الميسر'],['ar.jalalayn','تفسير الجلالين'],
    ['ar.qurtubi','تفسير القرطبي'],['ar.miqbas','تنوير المقباس'],
    ['ar.baghawi','تفسير البغوي'],['ar.waseet','التفسير الوسيط']
  ];
  const $ = id => document.getElementById(id);
  let cancelled = false;
  let running = false;

  function ui(message, done, total, section) {
    const status = $('offlineDownloadStatus');
    const bar = $('offlineDownloadProgress');
    const count = $('offlineDownloadCount');
    const label = $('offlineDownloadSection');
    if (status) status.textContent = message;
    if (bar) bar.value = total ? Math.round(done / total * 100) : 0;
    if (count) count.textContent = total ? done + ' / ' + total : '';
    if (label) label.textContent = section || '';
  }
  function ensureStore() {
    if (!STORE) throw new Error('قاعدة التخزين المحلي غير جاهزة');
  }
  async function fetchJson(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status + ' — ' + url);
    return response.json();
  }
  async function cached(key) {
    try { return await STORE.get(key); } catch (_) { return null; }
  }
  async function downloadHadith() {
    ensureStore();
    const total = HADITH_BOOKS.length;
    let done = 0, failed = [];
    for (const [code, name] of HADITH_BOOKS) {
      if (cancelled) break;
      const existing = await cached('hadith:' + code);
      if (Array.isArray(existing) && existing.length) { done++; ui('كتاب محفوظ مسبقاً: ' + name, done, total, 'الأحاديث'); continue; }
      try {
        const json = await fetchJson('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/' + encodeURIComponent(code) + '.min.json');
        const list = Array.isArray(json?.hadiths) ? json.hadiths.filter(h => h && typeof h.text === 'string' && h.text.trim()) : [];
        if (!list.length) throw new Error('الكتاب فارغ أو غير صالح');
        await STORE.set('hadith:' + code, list);
      } catch (error) { failed.push(name + ': ' + error.message); }
      done++; ui('تحميل ' + name, done, total, 'الأحاديث');
    }
    return { done, total, failed };
  }
  async function downloadTafsir() {
    ensureStore();
    const surahsResponse = await fetch('./mushaf-warsh.json');
    if (!surahsResponse.ok) throw new Error('تعذر قراءة فهرس السور المحلي');
    const local = await surahsResponse.json();
    const surahs = local?.data?.surahs;
    if (!Array.isArray(surahs) || surahs.length !== 114) throw new Error('فهرس السور المحلي غير مكتمل');
    const quran = await fetchJson('https://api.alquran.cloud/v1/quran/quran-uthmani');
    const quranSurahs = quran?.data?.surahs;
    if (quran?.status !== 'OK' || !Array.isArray(quranSurahs) || quranSurahs.length !== 114) throw new Error('تعذر تحميل نص القرآن المساند للتفسير');
    const editions = TAFSIRS;
    const total = editions.length * 114;
    let done = 0, failed = [];
    for (const [edition, title] of editions) {
      if (cancelled) break;
      let editionData;
      try {
        const existingCount = await countTafsir(edition);
        if (existingCount === 114) {
          done += 114; ui('التفسير محفوظ مسبقاً: ' + title, done, total, 'التفاسير'); continue;
        }
        const response = await fetchJson('https://api.alquran.cloud/v1/quran/' + encodeURIComponent(edition));
        editionData = response?.data?.surahs;
        if (response?.status !== 'OK' || !Array.isArray(editionData) || editionData.length !== 114) throw new Error('مصدر التفسير لا يعيد 114 سورة');
      } catch (error) {
        failed.push(title + ': ' + error.message);
        done += 114; ui('تعذر تحميل ' + title, done, total, 'التفاسير');
        continue;
      }
      for (let i = 0; i < 114; i++) {
        if (cancelled) break;
        const key = 'tafsir:' + edition + ':' + (i + 1);
        try {
          const existing = await cached(key);
          if (!existing) {
            const textAyahs = quranSurahs[i]?.ayahs;
            const tafsirAyahs = editionData[i]?.ayahs;
            if (!Array.isArray(textAyahs) || !Array.isArray(tafsirAyahs) || textAyahs.length !== tafsirAyahs.length) {
              throw new Error('عدد الآيات غير متطابق في سورة ' + (i + 1));
            }
            await STORE.set(key, { status: 'OK', data: [{ ayahs: textAyahs }, { ayahs: tafsirAyahs }] });
          }
        } catch (error) { failed.push(title + ' — سورة ' + (i + 1) + ': ' + error.message); }
        done++; if (done % 6 === 0 || done === total) ui('تحميل ' + title + ' — سورة ' + (i + 1), done, total, 'التفاسير');
      }
    }
    return { done, total, failed };
  }
  async function downloadMushafImages() {
    const cache = await caches.open('mushaf-pages-v1');
    let done = 0, failed = [];
    const total = 604;
    for (let page = 1; page <= total; page++) {
      if (cancelled) break;
      const url = 'https://raw.githubusercontent.com/nawafalqari/ayah/main/src/data/images/' + page + '.jpg';
      try {
        const hit = await cache.match(url);
        if (!hit) {
          const response = await fetch(url);
          if (!response.ok || response.type === 'opaque') throw new Error('HTTP ' + response.status);
          await cache.put(url, response);
        }
      } catch (error) { failed.push('صفحة ' + page + ': ' + error.message); }
      done++; if (done % 4 === 0 || done === total) ui('حفظ صورة صفحة المصحف ' + page, done, total, 'صور المصحف');
    }
    return { done, total, failed };
  }
  async function downloadReciterAudio() {
    const select = $('reciterSelect');
    const server = select?.value;
    const reciterName = select?.options?.[select.selectedIndex]?.text || 'القارئ المحدد';
    if (!server) throw new Error('اختر قارئاً أولاً من قسم الاستماع للقرآن');
    const base = server.endsWith('/') ? server : server + '/';
    const cache = await caches.open(MEDIA_CACHE);
    let done = 0, failed = [];
    const total = 114;
    for (let surah = 1; surah <= total; surah++) {
      if (cancelled) break;
      const url = base + String(surah).padStart(3, '0') + '.mp3';
      try {
        const hit = await cache.match(url);
        if (!hit) {
          const response = await fetch(url);
          if (!response.ok || response.type === 'opaque') throw new Error('HTTP ' + response.status);
          await cache.put(url, response);
        }
      } catch (error) { failed.push('سورة ' + surah + ': ' + error.message); }
      done++; if (done % 2 === 0 || done === total) ui('تحميل ' + reciterName + ' — سورة ' + surah, done, total, 'التلاوات الصوتية');
    }
    return { done, total, failed };
  }
  async function countTafsir(edition) {
    let count = 0;
    for (let i = 1; i <= 114; i++) if (await cached('tafsir:' + edition + ':' + i)) count++;
    return count;
  }
  async function verify() {
    ensureStore();
    const result = [];
    const warsh = await fetch('./mushaf-warsh.json').then(r => r.ok ? r.json() : null).catch(() => null);
    result.push({ name: 'مصحف ورش النصي', ok: Array.isArray(warsh?.data?.surahs) && warsh.data.surahs.length === 114, detail: Array.isArray(warsh?.data?.surahs) ? warsh.data.surahs.length + ' سورة مضمّنة' : 'ملف المصحف غير متاح' });
    const data = await cached('hadith:ara-bukhari');
    for (const [code, title] of HADITH_BOOKS) {
      const book = code === 'ara-bukhari' ? data : await cached('hadith:' + code);
      result.push({ name: title, ok: Array.isArray(book) && book.length > 0, detail: Array.isArray(book) ? book.length + ' حديث محفوظ' : 'لم يُحمّل بعد' });
    }
    const bundledData = {
      azkar: typeof azkarData !== 'undefined' && Array.isArray(azkarData.morning) && Array.isArray(azkarData.evening),
      quotes: typeof quotesData !== 'undefined' && Array.isArray(quotesData) && quotesData.length > 0,
      werd: typeof werdData !== 'undefined' && Array.isArray(werdData) && werdData.length > 0
    };
    result.push({ name: 'الأذكار والورد والمواعظ', ok: bundledData.azkar && bundledData.quotes && bundledData.werd, detail: 'بيانات مضمّنة داخل التطبيق' });
    const atlas = await fetch('./assets/wallpapers/wallpaper-atlas.jpg', { cache: 'force-cache' }).then(r => r.ok && (r.headers.get('content-type') || '').startsWith('image/')).catch(() => false);
    result.push({ name: 'خلفيات الآيات والقوالب', ok: atlas, detail: atlas ? 'ملف الخلفيات المحلي متاح' : 'ملف الخلفيات غير متاح' });
    const prayerSaved = Object.keys(localStorage).some(key => {
      if (!key.startsWith('noor-prayer-times-v1:') && !key.startsWith('noor-prayer-city-v1:')) return false;
      try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        const data = saved && typeof saved === 'object' && Object.prototype.hasOwnProperty.call(saved, 'data') ? saved.data : saved;
        const timestamp = saved && typeof saved === 'object' && Number.isFinite(saved.savedAt) ? saved.savedAt : Date.now();
        return !!data && typeof data === 'object' && Date.now() - timestamp <= 90 * 24 * 60 * 60 * 1000 &&
          (data.data?.timings || data.timings || data.data?.date || data.date);
      } catch (_) { return false; }
    });
    result.push({ name: 'آخر مواقيت الصلاة', ok: prayerSaved, detail: prayerSaved ? 'يوجد توقيت محفوظ على الجهاز' : 'حمّل المواقيت مرة واحدة لحفظها محلياً' });
    for (const [edition, title] of TAFSIRS) {
      const count = await countTafsir(edition);
      result.push({ name: title, ok: count === 114, detail: count + ' / 114 سورة محفوظة' });
    }
    const media = await caches.open(MEDIA_CACHE);
    const audioKeys = await media.keys();
    const selectedServer = $('reciterSelect')?.value;
    const audioCount = selectedServer
      ? audioKeys.filter(request => request.url.startsWith(selectedServer.endsWith('/') ? selectedServer : selectedServer + '/')).length
      : audioKeys.length;
    result.push({ name: 'التلاوات الصوتية', ok: audioCount >= 114, detail: audioCount + ' / 114 ملفاً محفوظاً' });
    const pages = await caches.open('mushaf-pages-v1');
    let pageCount = 0;
    for (let page = 1; page <= 604; page++) {
      const url = 'https://raw.githubusercontent.com/nawafalqari/ayah/main/src/data/images/' + page + '.jpg';
      if (await pages.match(url)) pageCount++;
    }
    result.push({ name: 'صور صفحات المصحف', ok: pageCount === 604, detail: pageCount + ' / 604 صفحة محفوظة' });
    const list = $('offlineVerificationList');
    if (list) {
      list.replaceChildren();
      result.forEach(item => {
        const row = document.createElement('div');
        row.className = 'setting-item';
        const info = document.createElement('div');
        info.className = 'setting-info';
        const title = document.createElement('h3'); title.textContent = item.name;
        const detail = document.createElement('p'); detail.textContent = item.detail;
        info.append(title, detail);
        const badge = document.createElement('span');
        badge.className = 'badge ' + (item.ok ? 'badge-success' : 'badge-warning');
        badge.textContent = item.ok ? 'مكتمل' : 'ناقص';
        row.append(info, badge);
        list.appendChild(row);
      });
    }
    const ok = result.filter(x => x.ok).length;
    ui('نتيجة الفحص: ' + ok + ' من ' + result.length + ' عناصر مكتملة.', ok, result.length, 'فحص المحتوى المحلي');
    return result;
  }
  async function prepareStorage() {
    try {
      if (navigator.storage?.persist) await navigator.storage.persist();
      if (navigator.storage?.estimate) {
        const estimate = await navigator.storage.estimate();
        const free = Math.max(0, (estimate.quota || 0) - (estimate.usage || 0));
        const mb = Math.round(free / 1024 / 1024);
        const status = $('offlineDownloadStatus');
        if (status) status.textContent = 'المساحة المتاحة تقريباً: ' + mb + ' ميغابايت. الملفات المكتملة تُحفظ تدريجياً ويمكن متابعة التحميل لاحقاً.';
      }
    } catch (error) {
      console.warn('[نور القرآن] تعذر فحص مساحة التخزين:', error);
    }
  }
  async function run(task) {
    if (running) return;
    running = true; cancelled = false;
    await prepareStorage();
    ['btnOfflineText','btnOfflineTafsir','btnOfflinePages','btnOfflineAudio','btnOfflineVerify','btnOfflineCancel'].forEach(id => { const b=$(id); if(b)b.disabled=id!=='btnOfflineCancel'; });
    try {
      let result;
      if (task === 'text') {
        const a = await downloadHadith();
        if (!cancelled) {
          const b = await downloadTafsir();
          result = { failed: [...a.failed,...b.failed], done:a.done+b.done, total:a.total+b.total };
        } else result = a;
      } else if (task === 'tafsir') result = await downloadTafsir();
      else if (task === 'hadith') result = await downloadHadith();
      else if (task === 'pages') result = await downloadMushafImages();
      else if (task === 'audio') result = await downloadReciterAudio();
      if (result) {
        const failures = result.failed || [];
        ui(cancelled ? 'توقف التحميل. يمكنك المتابعة لاحقاً؛ الملفات المكتملة محفوظة.' :
          failures.length ? 'اكتمل المرور مع ' + failures.length + ' ملف تعذّر حفظه.' : 'اكتمل التحميل وحُفظ المحتوى محلياً.', result.done, result.total, task);
        if (failures.length) console.warn('[نور القرآن] ملفات لم تُحمّل:', failures.slice(0,30));
      }
    } catch (error) {
      ui('تعذر إكمال العملية: ' + error.message, 0, 0, 'خطأ');
      console.error('[نور القرآن] مدير المحتوى المحلي:', error);
    } finally {
      running = false;
      ['btnOfflineText','btnOfflineTafsir','btnOfflinePages','btnOfflineAudio','btnOfflineVerify','btnOfflineCancel'].forEach(id => { const b=$(id); if(b)b.disabled=false; });
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    $('btnOfflineAll')?.addEventListener('click', async () => {
      if (running) return;
      await run('text');
      if (!cancelled) await run('pages');
      if (!cancelled) await run('audio');
      await verify().catch(() => {});
    });
    $('btnOfflineText')?.addEventListener('click', () => run('text'));
    $('btnOfflineTafsir')?.addEventListener('click', () => run('tafsir'));
    $('btnOfflinePages')?.addEventListener('click', () => run('pages'));
    $('btnOfflineAudio')?.addEventListener('click', () => run('audio'));
    $('btnOfflineVerify')?.addEventListener('click', verify);
    $('btnOfflineCancel')?.addEventListener('click', () => { cancelled = true; ui('جارٍ إيقاف التحميل بعد الملف الحالي...', 0, 0, 'إيقاف'); });
    verify().catch(error => console.warn('[نور القرآن] فحص المحتوى المحلي:', error));
  });
})();