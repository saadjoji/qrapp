/* Persistent offline content store for Noor Quran.
 * IndexedDB is used instead of CacheStorage/localStorage so downloaded
 * Quran, tafsir and hadith data remains available across app restarts.
 */
(() => {
  'use strict';
  const DB_NAME = 'noor-quran-content';
  const DB_VERSION = 1;
  let opening;
  function openDB() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB is unavailable'));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('content')) db.createObjectStore('content');
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('تعذر فتح التخزين المحلي'));
      request.onblocked = () => reject(new Error('تخزين التطبيق مشغول بتحديث آخر'));
    });
    return opening;
  }
  async function request(storeName, mode, operation) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let req;
      try { req = operation(store); } catch (error) { reject(error); return; }
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('فشل الوصول إلى المحتوى المحلي'));
      tx.onabort = () => reject(tx.error || new Error('توقف حفظ المحتوى المحلي'));
    });
  }
  window.NoorOfflineStore = Object.freeze({
    get: (key) => request('content', 'readonly', store => store.get(String(key))),
    set: (key, value) => request('content', 'readwrite', store => store.put(value, String(key))),
    remove: (key) => request('content', 'readwrite', store => store.delete(String(key))),
    getMeta: (key) => request('meta', 'readonly', store => store.get(String(key))),
    setMeta: (key, value) => request('meta', 'readwrite', store => store.put(value, String(key)))
  });
})();