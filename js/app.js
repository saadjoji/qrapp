/**
 * تطبيق نور القرآن الإسلامي الشامل
 * Advanced Features & Layout Override
 */

document.addEventListener('DOMContentLoaded', () => {

    // ==========================================
    // 0. Utility Functions
    // ==========================================

    // Corrupt or outdated local settings must never stop the whole app from starting.
    function safeJSONParse(raw, fallback) {
        try { return raw == null || raw === '' ? fallback : JSON.parse(raw); }
        catch (error) { console.warn('[نور القرآن] تم تجاهل بيانات محلية غير صالحة:', error); return fallback; }
    }

    /**
     * Arabic text normalization for fuzzy search.
     * Normalizes hamza variants, taa marbuta, alef maqsura,
     * and strips diacritical marks (tashkeel).
     */
    function normalizeArabic(text) {
        if (!text) return '';
        return text
            .replace(/[إأآٱ]/g, 'ا')    // Hamza variants → Alef
            .replace(/ة/g, 'ه')           // Taa Marbuta → Ha
            .replace(/ى/g, 'ي')           // Alef Maqsura → Ya
            .replace(/ؤ/g, 'و')           // Hamza on Waw → Waw
            .replace(/ئ/g, 'ي')           // Hamza on Ya → Ya
            .replace(/[ًٌٍَُِّْٰٓٔ]/g, '')  // Strip tashkeel/diacritics
            .replace(/\s+/g, ' ')          // Collapse whitespace
            .trim()
            .toLowerCase();
    }

    /** Debounce utility */
    function debounce(fn, delay = 300) {
        let timer;
        return function (...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    // Bound remote requests so a stalled API cannot leave a section loading forever.
    async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
            return await fetch(url, { ...options, signal: controller.signal });
        } finally {
            clearTimeout(timeoutId);
        }
    }

    // ==========================================
    // 1. Storage & Preferences Engine
    // ==========================================
    const htmlObj = document.documentElement;
    const bodyObj = document.body;

    // Load Prefs
    const prefs = {
        theme: localStorage.getItem('prefs_theme') || 'light',
        shape: localStorage.getItem('prefs_shape') || 'shape-rounded',
        fontScale: parseFloat(localStorage.getItem('prefs_fontScale')) || 1,
        autoplay: localStorage.getItem('prefs_autoplay') !== 'false',
        haptics: localStorage.getItem('prefs_haptics') !== 'false',
        notifications: localStorage.getItem('prefs_notif') === 'true'
    };

    function applyPreferences() {
        htmlObj.setAttribute('data-theme', prefs.theme);
        bodyObj.className = prefs.shape;
        htmlObj.style.setProperty('--font-scale', prefs.fontScale);

        // Sync UI toggles
        document.querySelector(`.picker-btn[data-theme="${prefs.theme}"]`)?.classList.add('active');
        document.querySelector(`.picker-btn[data-shape="${prefs.shape}"]`)?.classList.add('active');
        document.getElementById('fontSizeSlider').value = prefs.fontScale;
        document.getElementById('autoplayToggle').checked = prefs.autoplay;
        document.getElementById('hapticsToggle').checked = prefs.haptics;
        document.getElementById('notificationToggle').checked = prefs.notifications;
    }
    applyPreferences();

    // Event Listeners for settings
    document.getElementById('themePicker').addEventListener('click', (e) => {
        if (e.target.tagName !== 'BUTTON') return;
        document.querySelectorAll('#themePicker .picker-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        prefs.theme = e.target.dataset.theme;
        htmlObj.setAttribute('data-theme', prefs.theme);
        localStorage.setItem('prefs_theme', prefs.theme);
    });

    document.getElementById('shapePicker').addEventListener('click', (e) => {
        if (e.target.tagName !== 'BUTTON') return;
        document.querySelectorAll('#shapePicker .picker-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        prefs.shape = e.target.dataset.shape;
        bodyObj.className = prefs.shape;
        localStorage.setItem('prefs_shape', prefs.shape);
    });

    document.getElementById('fontSizeSlider').addEventListener('input', (e) => {
        prefs.fontScale = e.target.value;
        htmlObj.style.setProperty('--font-scale', prefs.fontScale);
        localStorage.setItem('prefs_fontScale', prefs.fontScale);
    });

    // Checkboxes
    ['autoplay', 'haptics', 'notifications'].forEach(key => {
        const id = key === 'autoplay' ? 'autoplayToggle' : key === 'haptics' ? 'hapticsToggle' : 'notificationToggle';
        document.getElementById(id).addEventListener('change', (e) => {
            prefs[key] = e.target.checked;
            localStorage.setItem('prefs_' + key, prefs[key] ? 'true' : 'false');
            if (key === 'notifications' && prefs[key]) {
                if (Notification.permission !== 'granted') Notification.requestPermission();
            }
        });
    });


    // ==========================================
    // 2. Navigation (Dual Sync Desktop/Mobile)
    // ==========================================
    const allNavBtns = document.querySelectorAll('.nav-btn');
    const views = document.querySelectorAll('.view-section');

    function switchView(targetId) {
        // Show the persistent audio controls only inside the Quran listening section.
        document.documentElement.setAttribute('data-active-view', targetId);
        // Sync all buttons containing this target
        allNavBtns.forEach(btn => {
            if (btn.dataset.target === targetId) btn.classList.add('active');
            else btn.classList.remove('active');
        });

        views.forEach(view => {
            if (view.id === targetId) {
                view.classList.remove('hidden');
                view.setAttribute('aria-hidden', 'false');
                view.style.display = 'block';
                // trigger re-animation by removing and adding active
                view.classList.remove('active');
                void view.offsetWidth;
                view.classList.add('active');

                // Lazy load features
                if (targetId === 'view-prayer' && !window.prayerLoaded) {
                    Promise.resolve(loadPrayerTimes()).then(() => { window.prayerLoaded = true; })
                        .catch(error => console.warn('[نور القرآن] تعذر تحميل مواقيت الصلاة:', error));
                }
                if (targetId === 'view-hadith' && !window.hadithLoaded) {
                    loadHadith().then(ok => { window.hadithLoaded = ok === true; }).catch(error => {
                        window.hadithLoaded = false;
                        console.error('[نور القرآن] تعذر تهيئة قسم الأحاديث:', error);
                        const list = document.getElementById('hadithList');
                        if (list) list.innerHTML = '<div class="loading-state text-error">تعذر فتح قسم الأحاديث. أعد المحاولة.</div>';
                    });
                }
                if (targetId === 'view-radio' && !window.radioLoaded) {
                    loadRadio().then(ok => { window.radioLoaded = ok === true; }).catch(error => {
                        window.radioLoaded = false;
                        console.error('[نور القرآن] تعذر تهيئة قسم الراديو:', error);
                    });
                }

            } else {
                view.style.display = 'none';
                view.classList.remove('active');
                view.classList.add('hidden');
                view.setAttribute('aria-hidden', 'true');
            }
        });

        // Save current view
        localStorage.setItem('active_view', targetId);

        // if leaving radio mode
        if (targetId !== 'view-radio' && window.isRadioMode) {
            leaveRadioMode();
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    allNavBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.dataset.target) {
                switchView(btn.dataset.target);
                // Close the more drawer if it's open
                closeMoreDrawer();
            }
        });
    });

    // ==========================================
    // 2b. Mobile "More" Drawer
    // ==========================================
    const moreBtn = document.getElementById('btnMoreMenu');
    const moreDrawer = document.getElementById('moreDrawer');
    const moreOverlay = document.getElementById('moreDrawerOverlay');

    function openMoreDrawer() {
        if (!moreDrawer || !moreOverlay) return;
        moreDrawer.classList.add('active');
        moreOverlay.classList.add('active');
    }

    function closeMoreDrawer() {
        if (!moreDrawer || !moreOverlay) return;
        moreDrawer.classList.remove('active');
        moreOverlay.classList.remove('active');
    }

    if (moreBtn) {
        moreBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (moreDrawer.classList.contains('active')) {
                closeMoreDrawer();
            } else {
                openMoreDrawer();
            }
        });
    }

    if (moreOverlay) {
        moreOverlay.addEventListener('click', closeMoreDrawer);
    }

    // Mobile settings shortcut button
    const btnMobileSettings = document.getElementById('btnMobileSettings');
    if (btnMobileSettings) {
        btnMobileSettings.addEventListener('click', () => {
            switchView('view-settings');
        });
    }


    // ==========================================
    // 3. Audio Player (Loop, Speed, Timer)
    // ==========================================
    const audioEl = document.getElementById('audioElement');
    const playPauseBtn = document.getElementById('btnPlayPause');
    const playIcon = playPauseBtn.querySelector('.play-icon');
    const pauseIcons = playPauseBtn.querySelectorAll('.pause-icon');
    const progressBar = document.getElementById('audioProgress');
    const progressFill = document.getElementById('progressFill');
    const timeCurrent = document.getElementById('timeCurrent');
    const timeTotal = document.getElementById('timeTotal');
    const nowPlayingTitle = document.getElementById('nowPlayingTitle');
    const nowPlayingReciter = document.getElementById('nowPlayingReciter');
    const reciterSelect = document.getElementById('reciterSelect');
    const surahsGrid = document.getElementById('surahsGrid');

    // Advanced controls
    const btnSpeed = document.getElementById('btnSpeed');
    const btnLoop = document.getElementById('btnLoop');
    const btnSleepTimer = document.getElementById('btnSleepTimer');
    const sleepModal = document.getElementById('sleepModal');

    // Full Player DOM references
    const fullPlayerOverlay = document.getElementById('fullPlayerOverlay');
    const fpCloseBtn = document.getElementById('fpCloseBtn');
    const fpSurahName = document.getElementById('fpSurahName');
    const fpRevelationType = document.getElementById('fpRevelationType');
    const fpAyahsCount = document.getElementById('fpAyahsCount');
    const fpReciterName = document.getElementById('fpReciterName');
    const fpTimeCurrent = document.getElementById('fpTimeCurrent');
    const fpTimeTotal = document.getElementById('fpTimeTotal');
    const fpProgressBar = document.getElementById('fpProgressBar');
    const fpBtnPlayPause = document.getElementById('fpBtnPlayPause');
    const fpBtnNext = document.getElementById('fpBtnNext');
    const fpBtnPrev = document.getElementById('fpBtnPrev');
    const fpBtnSpeed = document.getElementById('fpBtnSpeed');
    const fpBtnLoop = document.getElementById('fpBtnLoop');
    const fpDownloadBtn = document.getElementById('fpDownloadBtn');
    const fpPlayIcon = document.getElementById('fpPlayIcon');
    const fpPauseIcon = document.getElementById('fpPauseIcon');
    const fpCCContainer = document.getElementById('fpCCContainer');

    const fpSyncBadge = document.getElementById('fpSyncBadge');
    const fpOffsetSlider = document.getElementById('fpOffsetSlider');
    const fpOffsetValue = document.getElementById('fpOffsetValue');
    const fpResetSync = document.getElementById('fpResetSync');

    // Initialize SyncEngine
    const syncEngine = new window.SyncEngine();

    let currentAyahsData = [];
    let currentSurahs = [];
    let currentReciterServer = '';
    let playingIndex = -1;
    let loopState = 0; // 0: off, 1: surah, 2: all
    let playbackSpeed = 1.0;

    let sleepTimerId = null;
    let sleepTimeRemaining = 0;
    let sleepIntervalId = null;

    // Fetch surahs list (metadata)
    async function loadSurahs() {
        surahsGrid.innerHTML = Array(12).fill('<div class="skeleton-card"></div>').join('');
        try {
            // The Warsh Quran index is bundled with the app; do not require an API
            // for the surah list or the wallpaper creator.
            const localResponse = await fetch('./mushaf-warsh.json');
            if (!localResponse.ok) throw new Error('Local Quran data unavailable');
            const localData = await localResponse.json();
            const localSurahs = localData?.data?.surahs;
            if (!Array.isArray(localSurahs) || localSurahs.length !== 114) {
                throw new Error('Invalid local surah index');
            }
            currentSurahs = localSurahs.map(s => ({
                number: Number(s.id),
                name: s.name,
                englishName: ''
            }));
            renderSurahGrid(currentSurahs);
            loadTafsirSurahsDropdown(currentSurahs);

            const savedSurah = localStorage.getItem('continue_reading_surah');
            const preferredSurah = savedSurah && localSurahs.some(s => Number(s.id) === Number(savedSurah))
                ? String(savedSurah) : '1';
            tafsirSurahSelect.value = preferredSurah;
            if (!tafsirSurahSelect.value) tafsirSurahSelect.value = '1';
            await loadTafsir();
        } catch (error) {
            console.error('[نور القرآن] تعذر تحميل فهرس السور المحلي:', error);
            surahsGrid.innerHTML = '<div class="loading-state text-error">تعذر فتح فهرس السور المحلي. أعد تثبيت نسخة التطبيق الكاملة.</div>';
        }
    }
    // Fetch reciters
    async function loadReciters() {
        try {
            let data;
            try {
                const res = await fetchWithTimeout('https://www.mp3quran.net/api/v3/reciters?language=ar', {}, 12000);
                if (!res.ok) throw new Error('Reciters API HTTP ' + res.status);
                data = await res.json();
                if (!Array.isArray(data?.reciters)) throw new Error('Invalid reciters response');
                // Keep only the fields needed by the selector for offline restarts.
                const compactReciters = data.reciters.map(rec => ({
                    name: rec.name,
                    moshaf: Array.isArray(rec.moshaf) ? rec.moshaf.map(m => ({ name: m.name, server: m.server })) : []
                }));
                localStorage.setItem('noor_reciters_cache_v1', JSON.stringify(compactReciters));
                data = { reciters: compactReciters };
            } catch (networkError) {
                const cachedReciters = safeJSONParse(localStorage.getItem('noor_reciters_cache_v1'), null);
                if (!Array.isArray(cachedReciters) || !cachedReciters.length) throw networkError;
                data = { reciters: cachedReciters };
                console.info('[نور القرآن] استخدام قائمة القراء المحفوظة دون اتصال.');
            }
            reciterSelect.innerHTML = '';
            let isFirst = true;

            data.reciters.forEach(rec => {
                if (rec.moshaf && rec.moshaf.length > 0) {
                    rec.moshaf.forEach(moshaf => {
                        const opt = document.createElement('option');
                        opt.value = moshaf.server;
                        opt.textContent = moshaf.name ? `${rec.name} (${moshaf.name})` : rec.name;

                        if (isFirst) {
                            currentReciterServer = moshaf.server;
                            isFirst = false;
                        }
                        reciterSelect.appendChild(opt);
                    });
                }
            });

            // Make Sheikh Abdulrahman Al-Sudais the default reciter.
            const sudaisOption = Array.from(reciterSelect.options).find(opt =>
                normalizeArabic(opt.text).includes(normalizeArabic('السديس'))
            );
            if (sudaisOption) {
                reciterSelect.value = sudaisOption.value;
                currentReciterServer = sudaisOption.value;
            }

            initCustomReciterDropdown();

            reciterSelect.addEventListener('change', (e) => {
                currentReciterServer = e.target.value;
                if (playingIndex !== -1) playSurah(playingIndex);
            });
        } catch (error) {
            reciterSelect.innerHTML = '<option value="">تعذر تحميل القراء</option>';
            document.getElementById('reciterSelectedText').textContent = 'تعذر تحميل القراء';
        }
    }

    function initCustomReciterDropdown() {
        const wrapper = document.getElementById('reciterDropdownWrapper');
        const selectedText = document.getElementById('reciterSelectedText');
        const menu = document.getElementById('reciterMenu');
        const searchInput = document.getElementById('reciterSearchInput');
        const optionsList = document.getElementById('reciterOptions');

        if (!wrapper || !menu) return;

        // Sync initial text
        selectedText.textContent = reciterSelect.options[reciterSelect.selectedIndex]?.text || '';

        const renderOptions = (filter = '') => {
            optionsList.innerHTML = '';
            Array.from(reciterSelect.options).forEach(opt => {
                const text = opt.text;
                if (filter && !normalizeArabic(text).includes(normalizeArabic(filter))) return;

                const item = document.createElement('div');
                item.className = 'prs-option';
                if (reciterSelect.value === opt.value) item.classList.add('selected');
                item.textContent = text;
                item.addEventListener('click', () => {
                    reciterSelect.value = opt.value;
                    reciterSelect.dispatchEvent(new Event('change'));
                    selectedText.textContent = text;
                    menu.classList.remove('show');

                    // Update visual classes
                    optionsList.querySelectorAll('.prs-option').forEach(el => el.classList.remove('selected'));
                    item.classList.add('selected');
                });
                optionsList.appendChild(item);
            });
        };

        renderOptions();

        wrapper.addEventListener('click', (e) => {
            if (e.target.closest('.prs-menu')) return; // Ignore clicks inside menu
            e.stopPropagation();
            menu.classList.toggle('show');
            if (menu.classList.contains('show')) {
                searchInput.value = '';
                renderOptions();
                searchInput.focus();
            }
        });

        searchInput.addEventListener('input', (e) => {
            renderOptions(e.target.value);
        });

        document.addEventListener('click', (e) => {
            if (!wrapper.contains(e.target)) {
                menu.classList.remove('show');
            }
        });
    }

    function renderSurahGrid(surahs) {
        surahsGrid.innerHTML = '';
        surahs.forEach((s, idx) => {
            const card = document.createElement('div');
            card.className = 'surah-card glass-card';
            card.id = `surah-card-${idx}`;
            card.style.setProperty('--card-index', Math.min(idx, 20));
            card.innerHTML = `
                <div class="surah-number">${s.number}</div>
                <div class="surah-titles">
                    <div class="surah-name-ar">${s.name}</div>
                    <div class="surah-name-en">${s.englishName}</div>
                </div>
            `;
            card.addEventListener('click', () => playSurah(idx));
            surahsGrid.appendChild(card);
        });
    }

    function formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }
    const padNumber = (num) => num.toString().padStart(3, '0');

    function playSurah(index) {
        if (index < 0 || index >= currentSurahs.length) return;
        if (playingIndex !== -1) {
            const oldCard = document.getElementById(`surah-card-${playingIndex}`);
            if (oldCard) oldCard.classList.remove('playing');
        }

        playingIndex = index;
        const surah = currentSurahs[index];
        const reciterName = reciterSelect.options[reciterSelect.selectedIndex]?.text || '';

        nowPlayingTitle.textContent = surah.name;
        nowPlayingReciter.textContent = reciterName;

        const newCard = document.getElementById(`surah-card-${index}`);
        if (newCard) newCard.classList.add('playing');

        const audioUrl = currentReciterServer + padNumber(surah.number) + '.mp3';
        audioEl.src = audioUrl;
        audioEl.playbackRate = playbackSpeed;
        audioEl.play().catch(e => console.log('Autoplay blocked'));
        updatePlayBtn(true);

        // Full Player SYNC
        if (fullPlayerOverlay.classList.contains('active')) {
            updateFullPlayerInfo();
            fetchSurahCC(surah.number);
        } else {
            fpCCContainer.dataset.surahId = '';
        }
    }

    function updatePlayBtn(isPlaying) {
        playIcon.style.display = isPlaying ? 'none' : 'block';
        pauseIcons.forEach(i => i.style.display = isPlaying ? 'block' : 'none');
        if (fpPlayIcon && fpPauseIcon) {
            fpPlayIcon.style.display = isPlaying ? 'none' : 'block';
            fpPauseIcon.style.display = isPlaying ? 'block' : 'none';
        }
    }

    playPauseBtn.addEventListener('click', () => {
        if (audioEl.src) {
            if (audioEl.paused) { audioEl.play(); updatePlayBtn(true); }
            else { audioEl.pause(); updatePlayBtn(false); }
        }
    });

    document.getElementById('btnNext').addEventListener('click', () => playSurah(playingIndex + 1));
    document.getElementById('btnPrev').addEventListener('click', () => playSurah(playingIndex - 1));

    // ==========================================
    // Full Screen Advanced Player Logic
    // ==========================================
    const playerBottom = document.querySelector('.global-player');
    playerBottom.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('input') || e.target.closest('.progress-bar-container')) return;
        // Don't open full player in radio mode - it's a live stream with no verse data
        if (window.isRadioMode) return;
        if (audioEl.src && playingIndex >= 0) {
            fullPlayerOverlay.classList.add('active');
            updateFullPlayerInfo();
            if (!fpCCContainer.dataset.surahId || fpCCContainer.dataset.surahId !== currentSurahs[playingIndex].number.toString()) {
                fetchSurahCC(currentSurahs[playingIndex].number);
            }
        }
    });

    fpCloseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fullPlayerOverlay.classList.remove('active');
    });

    function updateFullPlayerInfo() {
        if (playingIndex === -1) return;
        const s = currentSurahs[playingIndex];
        fpSurahName.textContent = s.name;
        fpRevelationType.textContent = s.revelationType === 'Meccan' ? 'مكية' : 'مدنية';
        fpAyahsCount.textContent = `${s.numberOfAyahs} آيات`;
        fpReciterName.textContent = reciterSelect.options[reciterSelect.selectedIndex]?.text || '';
    }

    async function fetchSurahCC(surahId) {
        fpCCContainer.dataset.surahId = surahId;
        fpCCContainer.innerHTML = '<div class="cc-placeholder">يتم تجهيز الآيات من مصحف ورش المحلي...</div>';
        currentAyahsData = [];
        try {
            const response = await fetch('./mushaf-warsh.json');
            if (!response.ok) throw new Error('Local Warsh Quran file unavailable');
            const local = await response.json();
            const surah = local?.data?.surahs?.find(item => Number(item.id) === Number(surahId));
            if (!Array.isArray(surah?.ayahs) || !surah.ayahs.length) throw new Error('Local surah not found');

            fpCCContainer.innerHTML = '';
            surah.ayahs.forEach((ayah, i) => {
                const verseText = String(ayah.text || '').trim();
                const numberInSurah = Number(ayah.number || i + 1);
                const sp = document.createElement('span');
                sp.className = 'fp-cc-verse';
                sp.id = 'fp-verse-' + i;
                sp.appendChild(document.createTextNode(verseText + ' '));
                const wrap = document.createElement('span');
                wrap.className = 'fp-ayah-container';
                const symbol = document.createElement('span');
                symbol.className = 'fp-ayah-symbol';
                symbol.textContent = '۝';
                const number = document.createElement('span');
                number.className = 'fp-ayah-num';
                number.textContent = String(numberInSurah);
                wrap.append(symbol, number);
                sp.appendChild(wrap);

                sp.addEventListener('click', () => {
                    if (!audioEl.src || !audioEl.duration) return;
                    const ripple = document.createElement('div');
                    ripple.className = 'verse-ripple ripple-active';
                    sp.appendChild(ripple);
                    setTimeout(() => ripple.remove(), 600);
                    sp.classList.add('calibrating');
                    setTimeout(() => sp.classList.remove('calibrating'), 500);
                    syncEngine.calibrate(i, audioEl.currentTime);
                    updateSyncEngineUI();
                    updateSmartCC();
                });
                currentAyahsData.push({ element: sp, length: verseText.length, text: verseText });
                fpCCContainer.appendChild(sp);
            });

            if (audioEl.readyState >= 1) await initSyncEngine();
            else audioEl.addEventListener('loadedmetadata', initSyncEngine, { once: true });
        } catch (error) {
            console.error('[نور القرآن] تعذر عرض آيات المصحف المحلي:', error);
            fpCCContainer.innerHTML = '<div class="cc-placeholder text-error">تعذر فتح نص المصحف المحلي. تحقق من ملف المصحف داخل التطبيق.</div>';
        }
    }

    async function initSyncEngine() {
        if (!currentSurahs[playingIndex] || !audioEl.duration) return;
        await syncEngine.init(currentSurahs[playingIndex].number, currentReciterServer, currentAyahsData, audioEl.duration);
        updateSyncEngineUI();
        updateSmartCC();
    }

    function updateSyncEngineUI() {
        const info = syncEngine.getTierInfo();
        if (fpSyncBadge) {
            fpSyncBadge.className = `fp-badge fp-sync-badge sync-${info.tier}`;
            fpSyncBadge.innerHTML = `${info.icon} ${info.labelAr}`;
        }
        if (fpOffsetSlider && fpOffsetValue) {
            fpOffsetSlider.value = syncEngine.getUserOffset();
            fpOffsetValue.textContent = (syncEngine.getUserOffset() > 0 ? '+' : '') + syncEngine.getUserOffset().toFixed(1) + ' ث';
        }
    }

    if (fpOffsetSlider) {
        fpOffsetSlider.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            fpOffsetValue.textContent = (val > 0 ? '+' : '') + val.toFixed(1) + ' ث';
            syncEngine.setUserOffset(val);
            updateSmartCC();
        });
    }

    if (fpResetSync) {
        fpResetSync.addEventListener('click', () => {
            syncEngine.resetCalibration();
            fpOffsetSlider.value = 0;
            fpOffsetValue.textContent = '0.0 ث';
            updateSmartCC();
        });
    }

    // Debounce scroll
    let scrollTimeout = null;

    function updateSmartCC() {
        if (!currentAyahsData.length || !audioEl.duration || syncEngine.activeTier === 'none') {
            // Fallback to naive if sync engine isn't ready
            if (!currentAyahsData.length || !audioEl.duration) return;
            const totalChars = currentAyahsData.reduce((acc, curr) => acc + curr.length, 0);
            const perc = Math.max(0, Math.min(1, audioEl.currentTime / audioEl.duration));
            let targetChar = perc * totalChars;

            let runningTotal = 0;
            let activeIndex = 0;

            for (let i = 0; i < currentAyahsData.length; i++) {
                runningTotal += currentAyahsData[i].length;
                if (runningTotal >= targetChar) {
                    activeIndex = i;
                    break;
                }
            }
            _applyVerseHighlighting(activeIndex, 0);
            return;
        }

        const { index, progress, changed } = syncEngine.getActiveAyah(audioEl.currentTime);

        _applyVerseHighlighting(index, progress, changed);
    }

    function _applyVerseHighlighting(activeIndex, progress, changed = true) {
        currentAyahsData.forEach((item, i) => {
            const el = item.element;

            // Reset state classes
            el.classList.remove('active', 'verse-passed', 'verse-prev', 'verse-next');

            if (i < activeIndex) {
                el.classList.add('verse-passed');
                if (i === activeIndex - 1) el.classList.add('verse-prev');
            } else if (i === activeIndex) {
                el.classList.add('active');

                // Debounced scroll
                if (changed) {
                    clearTimeout(scrollTimeout);
                    scrollTimeout = setTimeout(() => {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 50);
                }
            } else if (i === activeIndex + 1) {
                el.classList.add('verse-next');
            }
        });

        // Update reading line progress
        // Calculate overall read progress based on audio progress
        fpCCContainer.style.setProperty('--read-progress', `${Math.max(0, Math.min(100, (audioEl.currentTime / audioEl.duration) * 100))}%`);
    }

    function updateFpPlayBtn(isPlaying) {
        fpPlayIcon.style.display = isPlaying ? 'none' : 'block';
        fpPauseIcon.style.display = isPlaying ? 'block' : 'none';
        updatePlayBtn(isPlaying);
    }

    fpBtnPlayPause.addEventListener('click', (e) => {
        e.stopPropagation();
        if (audioEl.src) {
            if (audioEl.paused) { audioEl.play(); updateFpPlayBtn(true); }
            else { audioEl.pause(); updateFpPlayBtn(false); }
        }
    });

    fpBtnNext.addEventListener('click', (e) => {
        e.stopPropagation();
        if (playingIndex < currentSurahs.length - 1) {
            playSurah(playingIndex + 1);
            updateFpPlayBtn(true);
        }
    });

    fpBtnPrev.addEventListener('click', (e) => {
        e.stopPropagation();
        if (playingIndex > 0) {
            playSurah(playingIndex - 1);
            updateFpPlayBtn(true);
        }
    });

    fpBtnSpeed.addEventListener('click', (e) => {
        e.stopPropagation();
        playbackSpeed = playbackSpeed >= 2 ? 0.5 : playbackSpeed + 0.5;
        audioEl.playbackRate = playbackSpeed;
        btnSpeed.textContent = playbackSpeed + 'x';
        fpBtnSpeed.textContent = playbackSpeed + 'x';
    });

    fpBtnLoop.addEventListener('click', (e) => {
        e.stopPropagation();
        audioEl.loop = !audioEl.loop;
        fpBtnLoop.style.color = audioEl.loop ? 'var(--primary)' : 'var(--text-main)';
    });

    fpDownloadBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!audioEl.src) return;
        const a = document.createElement('a');
        a.href = audioEl.src;
        a.setAttribute('download', `${fpSurahName.textContent}.mp3`);
        a.setAttribute('target', '_blank');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    });

    fpProgressBar.addEventListener('input', (e) => {
        if (!audioEl.duration) return;
        const perc = parseFloat(e.target.value);
        const seekTime = (perc / 100) * audioEl.duration;
        fpTimeCurrent.textContent = formatTime(seekTime);
        timeCurrent.textContent = formatTime(seekTime);
    });

    fpProgressBar.addEventListener('change', (e) => {
        if (!audioEl.duration) return;
        const perc = parseFloat(e.target.value);
        audioEl.currentTime = (perc / 100) * audioEl.duration;
    });

    // Audio Progress Sync & Error Handling
    let isDraggingProgress = false;

    progressBar.addEventListener('mousedown', () => { isDraggingProgress = true; });
    progressBar.addEventListener('touchstart', () => { isDraggingProgress = true; }, { passive: true });

    // Use document-level events so drag release is always caught
    document.addEventListener('mouseup', () => { isDraggingProgress = false; });
    document.addEventListener('touchend', () => { isDraggingProgress = false; });

    audioEl.addEventListener('error', () => {
        // In radio mode, the playRadioStation retry logic handles errors
        if (window.isRadioMode) return;
        nowPlayingTitle.textContent = 'نعتذر، خطأ في التشغيل';
        nowPlayingReciter.textContent = 'تحقق من اتصال الإنترنت أو حدث الصفحة';
        updatePlayBtn(false);
    });

    audioEl.addEventListener('timeupdate', () => {
        if (!audioEl.duration || isDraggingProgress) return;
        const perc = (audioEl.currentTime / audioEl.duration) * 100;
        progressBar.value = perc;
        progressFill.style.width = `${perc}%`;
        timeCurrent.textContent = formatTime(audioEl.currentTime);
        timeTotal.textContent = formatTime(audioEl.duration);

        // Full Player Sync
        fpProgressBar.value = perc;
        fpTimeCurrent.textContent = formatTime(audioEl.currentTime);
        fpTimeTotal.textContent = formatTime(audioEl.duration);
        updateSmartCC();
    });

    progressBar.addEventListener('input', (e) => {
        if (!audioEl.duration) return;
        const perc = parseFloat(e.target.value);
        progressFill.style.width = `${perc}%`;
        const seekTime = (perc / 100) * audioEl.duration;
        timeCurrent.textContent = formatTime(seekTime);
    });

    progressBar.addEventListener('change', (e) => {
        if (!audioEl.duration) return;
        const perc = parseFloat(e.target.value);
        audioEl.currentTime = (perc / 100) * audioEl.duration;
        isDraggingProgress = false;
    });

    // Loop & End Logic
    audioEl.addEventListener('ended', () => {
        if (loopState === 1) { // loop surah
            playSurah(playingIndex);
        } else if (loopState === 2) { // loop all / autoplay
            playSurah(playingIndex + 1);
        } else if (prefs.autoplay) {
            playSurah(playingIndex + 1);
        } else {
            updatePlayBtn(false);
        }
    });

    btnLoop.addEventListener('click', () => {
        loopState = (loopState + 1) % 3;
        btnLoop.classList.toggle('active', loopState > 0);
        if (loopState === 0) btnLoop.style.opacity = '0.5';
        else if (loopState === 1) { btnLoop.style.opacity = '1'; btnLoop.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 2.1l4 4-4 4"/><path d="M3 12.2v-2a4 4 0 0 1 4-4h12.8M7 21.9l-4-4 4-4"/><path d="M21 11.8v2a4 4 0 0 1-4 4H4.2"/><text x="12" y="16" font-size="6" fill="currentColor">1</text></svg>'; }
        else { btnLoop.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>'; }
    });

    // Speed Control
    btnSpeed.addEventListener('click', () => {
        const speeds = [1.0, 1.25, 1.5, 2.0, 0.5, 0.75];
        let idx = speeds.indexOf(playbackSpeed);
        playbackSpeed = speeds[(idx + 1) % speeds.length];
        audioEl.playbackRate = playbackSpeed;
        btnSpeed.textContent = playbackSpeed + 'x';
    });

    // Sleep Timer
    btnSleepTimer.addEventListener('click', () => sleepModal.classList.add('active'));
    document.getElementById('closeSleepModal').addEventListener('click', () => sleepModal.classList.remove('active'));

    document.getElementById('timerOptions').addEventListener('click', (e) => {
        if (e.target.tagName !== 'BUTTON') return;
        const mins = parseInt(e.target.dataset.time);

        clearTimeout(sleepTimerId);
        clearInterval(sleepIntervalId);

        const statusEl = document.getElementById('activeTimerStatus');
        const remainEl = document.getElementById('timeRemaining');

        if (mins === 0) {
            btnSleepTimer.classList.remove('active');
            statusEl.style.display = 'none';
        } else {
            btnSleepTimer.classList.add('active');
            let secsRemaining = mins * 60;
            statusEl.style.display = 'block';

            const updateUI = () => {
                if (secsRemaining <= 0) {
                    clearInterval(sleepIntervalId);
                    audioEl.pause();
                    updatePlayBtn(false);
                    btnSleepTimer.classList.remove('active');
                    statusEl.style.display = 'none';
                } else {
                    remainEl.textContent = formatTime(secsRemaining);
                    secsRemaining--;
                }
            };

            updateUI();
            sleepIntervalId = setInterval(updateUI, 1000);
            sleepTimerId = setTimeout(() => { }, mins * 60 * 1000); // placeholder, handled by interval
        }
        sleepModal.classList.remove('active');
    });


    // ==========================================
    // 4. Tafsir Segment & Hifz Mode
    // ==========================================
    const tafsirSurahSelect = document.getElementById('tafsirSurahSelect');
    const tafsirSelect = document.getElementById('tafsirSelect');
    const tafsirContent = document.getElementById('tafsirContent');
    const btnHifzMode = document.getElementById('btnHifzMode');
    let isHifzActive = false;

    btnHifzMode.addEventListener('click', () => {
        isHifzActive = !isHifzActive;
        if (isHifzActive) {
            btnHifzMode.style.background = 'var(--accent)';
            tafsirContent.classList.add('hifz-active');
            gamificationEngine.increment('hifz_usage');
            btnHifzMode.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><path d="M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z"></path><line x1="2" y1="2" x2="22" y2="22"></line></svg> إظهار النص`;
        } else {
            btnHifzMode.style.background = '';
            tafsirContent.classList.remove('hifz-active');
            btnHifzMode.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg> وضع التسميع`;
            // Unreveal all
            document.querySelectorAll('.aya-text.revealed').forEach(el => el.classList.remove('revealed'));
        }
    });

    function loadTafsirSurahsDropdown(surahs) {
        tafsirSurahSelect.innerHTML = '<option value="">اختر السورة...</option>';
        surahs.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.number;
            opt.textContent = `${s.number}. ${s.name}`;
            tafsirSurahSelect.appendChild(opt);
        });
    }

    async function loadTafsir() {
        const surahId = tafsirSurahSelect.value;
        const edition = tafsirSelect.value;
        if (!surahId) {
            tafsirContent.innerHTML = '<div class="placeholder-text text-center text-muted">اختر سورة لعرض الآيات والتفسير</div>';
            return;
        }
        localStorage.setItem('continue_reading_surah', surahId);
        usageStats.mostUsedSection = 'tafsir';
        localStorage.setItem('usage', JSON.stringify(usageStats));
        tafsirContent.innerHTML = Array(3).fill('<div class="skeleton-aya"></div>').join('');
        try {
            const response = await fetchWithTimeout(
                'https://api.alquran.cloud/v1/surah/' + encodeURIComponent(surahId) +
                '/editions/quran-uthmani,' + encodeURIComponent(edition),
                { cache: 'no-store' }, 20000
            );
            if (!response.ok) throw new Error('Tafsir API HTTP ' + response.status);
            const payload = await response.json();
            if (payload.status !== 'OK' || !Array.isArray(payload.data) || payload.data.length < 2 ||
                !Array.isArray(payload.data[0]?.ayahs) || !Array.isArray(payload.data[1]?.ayahs)) {
                throw new Error('Tafsir response is incomplete');
            }
            const textAyahs = payload.data[0].ayahs;
            const tafsirAyahs = payload.data[1].ayahs;
            if (textAyahs.length !== tafsirAyahs.length) throw new Error('Tafsir ayah count mismatch');
            tafsirContent.innerHTML = '';
            textAyahs.forEach((ayah, i) => {
                const block = document.createElement('div');
                block.className = 'aya-block';
                const ayaText = document.createElement('div');
                ayaText.className = 'aya-text quran-text';
                ayaText.textContent = ayah.text + ' ';
                const number = document.createElement('span');
                number.className = 'aya-number';
                number.textContent = ayah.numberInSurah;
                ayaText.appendChild(number);
                const tafsir = document.createElement('div');
                tafsir.className = 'tafsir-text';
                tafsir.textContent = tafsirAyahs[i]?.text || 'لا يتوفر نص التفسير لهذه الآية.';
                const actions = document.createElement('div');
                actions.className = 'aya-actions';
                const copy = document.createElement('button');
                copy.className = 'icon-btn copy-btn';
                copy.type = 'button';
                copy.setAttribute('aria-label', 'نسخ');
                copy.textContent = 'نسخ';
                copy.addEventListener('click', async () => {
                    try { await navigator.clipboard.writeText(ayah.text); copy.textContent = '✓'; }
                    catch (_) { copy.textContent = 'تعذر النسخ'; }
                    setTimeout(() => { copy.textContent = 'نسخ'; }, 1500);
                });
                actions.appendChild(copy);
                ayaText.addEventListener('click', () => {
                    if (isHifzActive) ayaText.classList.toggle('revealed');
                });
                block.append(actions, ayaText, tafsir);
                tafsirContent.appendChild(block);
            });
        } catch (error) {
            console.error('[نور القرآن] تعذر تحميل التفسير عبر الإنترنت:', error);
            tafsirContent.innerHTML = '<div class="loading-state text-error text-center">تعذر تحميل التفسير. تحقق من اتصال الإنترنت ثم أعد المحاولة.</div>';
        }
    }
    tafsirSurahSelect.addEventListener('change', loadTafsir);
    tafsirSelect.addEventListener('change', loadTafsir);


    // ==========================================
    // 5. Azkar & Rings Logic
    // ==========================================
    const azkarContainer = document.getElementById('azkarContainer');
    const azkarTabs = document.querySelectorAll('.azkar-tab');
    const btnResetAzkar = document.getElementById('btnResetAzkar');
    const btnCompleteAzkar = document.getElementById('btnCompleteAzkar');

    // Very short beep base64 for audio cue
    const hapticBeep = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');

    function getTodayAzkarKey() {
        // Adjust date to account for timezone to be safe, but local date is usually fine.
        return 'azkar_progress_' + new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    }

    function renderAzkar(category) {
        azkarContainer.innerHTML = '';
        if (!window.azkarData || !window.azkarData[category]) return;

        const list = window.azkarData[category];
        const savedProgress = safeJSONParse(localStorage.getItem(getTodayAzkarKey()), {});
        if (!savedProgress[category]) savedProgress[category] = {};

        list.forEach((zekr, idx) => {
            const card = document.createElement('div');
            card.className = 'zekr-card glass-card';

            const maxCount = zekr.count;
            let currentCount = savedProgress[category][idx] !== undefined ? savedProgress[category][idx] : maxCount;

            // Generate circular SVG
            const radius = 30; const circumference = 2 * Math.PI * radius;

            const referenceHtml = zekr.reference ? `<div class="zekr-reference" style="font-size:0.85rem; color:var(--text-muted); opacity:0.85; margin-top:6px;">${zekr.reference}</div>` : '';

            card.innerHTML = `
                <div class="zekr-text">${zekr.text}</div>
                <div class="zekr-footer">
                    <div style="flex:1;">
                        <div class="zekr-virtue">${zekr.virtue || ''}</div>
                        ${referenceHtml}
                    </div>
                    <div class="counter-wrapper">
                        <svg class="counter-ring">
                            <circle class="bg" cx="35" cy="35" r="${radius}"></circle>
                            <circle class="progress" cx="35" cy="35" r="${radius}" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}"></circle>
                        </svg>
                        <button class="counter-btn" id="btn-count-${category}-${idx}">${currentCount}</button>
                    </div>
                </div>
            `;

            const btn = card.querySelector('.counter-btn');
            const progressCircle = card.querySelector('.progress');

            function updateUI() {
                btn.textContent = currentCount;
                const offset = circumference - ((maxCount - currentCount) / maxCount) * circumference;
                progressCircle.style.strokeDashoffset = offset;
                if (currentCount <= 0) {
                    card.classList.add('completed');
                    btn.innerHTML = '✓';
                } else {
                    card.classList.remove('completed');
                }
            }
            updateUI();

            btn.addEventListener('click', () => {
                if (currentCount > 0) {
                    if (prefs.haptics && navigator.vibrate) navigator.vibrate(50);
                    currentCount--;
                    
                    const p = JSON.parse(localStorage.getItem(getTodayAzkarKey()) || '{}');
                    if (!p[category]) p[category] = {};
                    p[category][idx] = currentCount;
                    localStorage.setItem(getTodayAzkarKey(), JSON.stringify(p));

                    updateUI();

                    if (currentCount === 0) {
                        card.classList.add('completed');
                        if (prefs.haptics && navigator.vibrate) navigator.vibrate([100, 50, 100]);
                        // gamificationEngine is hoisted for execution since this is an event listener
                        if (typeof gamificationEngine !== 'undefined') gamificationEngine.increment('azkar_read');
                    }
                }
            });

            azkarContainer.appendChild(card);
        });
    }

    if (btnResetAzkar) {
        btnResetAzkar.addEventListener('click', () => {
            const activeTab = document.querySelector('.azkar-tab.active');
            if (!activeTab) return;
            const category = activeTab.dataset.category;
            const p = JSON.parse(localStorage.getItem(getTodayAzkarKey()) || '{}');
            if (p[category]) delete p[category];
            localStorage.setItem(getTodayAzkarKey(), JSON.stringify(p));
            renderAzkar(category);
        });
    }

    if (btnCompleteAzkar) {
        btnCompleteAzkar.addEventListener('click', () => {
            const activeTab = document.querySelector('.azkar-tab.active');
            if (!activeTab) return;
            const category = activeTab.dataset.category;
            const list = window.azkarData[category];
            if (!list) return;

            const p = JSON.parse(localStorage.getItem(getTodayAzkarKey()) || '{}');
            if (!p[category]) p[category] = {};
            list.forEach((_, idx) => {
                const prev = p[category][idx];
                // Record achievement only if it wasn't already completed
                if (prev !== 0) {
                    p[category][idx] = 0;
                    if (typeof gamificationEngine !== 'undefined') gamificationEngine.increment('azkar_read');
                }
            });
            localStorage.setItem(getTodayAzkarKey(), JSON.stringify(p));
            renderAzkar(category);
            if (prefs.haptics && navigator.vibrate) navigator.vibrate([100, 50, 100]);
        });
    }

    azkarTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            azkarTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderAzkar(tab.dataset.category);
        });
    });


    // ==========================================
    // 6. Gamification Engine (Streaks & Badges)
    // ==========================================
    const streakCountEl = document.getElementById('streakCount');
    const azkarTodayCountEl = document.getElementById('azkarTodayCount');
    const werdSelect = document.getElementById('werdSelect');
    const btnCompleteWerd = document.getElementById('btnCompleteWerd');
    const achievementsGrid = document.getElementById('achievementsGrid');

    const gamificationEngine = {
        data: safeJSONParse(localStorage.getItem('gami_data'), null) || {
            streak: 0,
            lastDate: null,
            azkarToday: 0,
            azkarTotal: 0,
            hifzUsage: 0,
            unlockedBadges: []
        },

        init() {
            this.checkStreak();
            this.updateStatsUI();
            this.renderWerdOptions();
            this.renderBadges();

            btnCompleteWerd.addEventListener('click', () => {
                if (!werdSelect.value) return alert('اختر هدفاً أولاً');
                if (!this.data.unlockedBadges.includes('first_werd')) {
                    this.unlockBadge('first_werd');
                }
                btnCompleteWerd.textContent = 'تم إنجاز الورد بنجاح ✓';
                btnCompleteWerd.style.background = 'var(--accent)';
                if (prefs.haptics && navigator.vibrate) navigator.vibrate(200);
            });
        },

        checkStreak() {
            const today = new Date().toDateString();
            if (this.data.lastDate !== today) {
                // If it's the very next day, increment
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);

                if (this.data.lastDate === yesterday.toDateString()) {
                    this.data.streak++;
                } else if (this.data.lastDate !== null) {
                    this.data.streak = 1; // Reset if missed a day
                } else {
                    this.data.streak = 1; // First time
                }
                this.data.azkarToday = 0;
                this.data.lastDate = today;
                this.save();
            }

            if (this.data.streak >= 7) this.unlockBadge('streak_7');
            if (this.data.streak >= 30) this.unlockBadge('streak_30');
        },

        increment(type) {
            if (type === 'azkar_read') {
                this.data.azkarToday++;
                this.data.azkarTotal++;
                this.updateStatsUI();
                if (this.data.azkarTotal >= 100) this.unlockBadge('azkar_100');
            }
            if (type === 'hifz_usage') {
                this.data.hifzUsage++;
                if (this.data.hifzUsage >= 10) this.unlockBadge('hifz_master');
            }
            this.save();
        },

        unlockBadge(badgeId) {
            if (!this.data.unlockedBadges.includes(badgeId)) {
                this.data.unlockedBadges.push(badgeId);
                this.save();
                this.renderBadges();
                // simple local notification
                if (prefs.notifications && Notification.permission === 'granted') {
                    new Notification('إنجاز جديد!', { body: 'تم فتح وسام جديد في نور القرآن.', icon: 'icons/icon-192.png' });
                }
            }
        },

        save() {
            localStorage.setItem('gami_data', JSON.stringify(this.data));
        },

        updateStatsUI() {
            streakCountEl.textContent = this.data.streak;
            azkarTodayCountEl.textContent = this.data.azkarToday;
        },

        renderWerdOptions() {
            window.werdData.forEach(w => {
                const opt = document.createElement('option');
                opt.value = w.id;
                opt.textContent = `${w.name} - ${w.description}`;
                werdSelect.appendChild(opt);
            });
        },

        renderBadges() {
            if (!window.achievementsData) return;
            achievementsGrid.innerHTML = '';
            window.achievementsData.forEach(b => {
                const card = document.createElement('div');
                const unlocked = this.data.unlockedBadges.includes(b.id);
                card.className = `badge-card glass-card ${unlocked ? 'unlocked' : ''}`;
                card.innerHTML = `
                    <div class="badge-icon">${b.icon}</div>
                    <div class="badge-title">${b.title}</div>
                    <div class="badge-desc">${b.description}</div>
                `;
                achievementsGrid.appendChild(card);
            });
        }
    };

    gamificationEngine.init();


    // ==========================================
    // 7. Quotes 
    // ==========================================
    const quotesContainer = document.getElementById('quotesContainer');
    function renderQuotes() {
        if (!window.quotesData) return;
        quotesContainer.innerHTML = '';
        window.quotesData.forEach(q => {
            const card = document.createElement('div');
            card.className = 'quote-card glass-card';
            card.innerHTML = `
                <div class="quote-text">${q.quote}</div>
                <div class="quote-author">${q.author}</div>
            `;
            quotesContainer.appendChild(card);
        });
    }

    // ==========================================
    // 8. Prayer Times (Feature 1)
    // ==========================================
    async function loadPrayerTimes() {
        const prayerCityInput = document.getElementById('prayerCity');
        const prayerCountryInput = document.getElementById('prayerCountry');
        // One-time migration: enable GPS auto-detection for existing installs.
        if (localStorage.getItem('prayer_auto_location_v1') !== 'true') {
            localStorage.removeItem('prayer_city_manual');
            localStorage.setItem('prayer_auto_location_v1', 'true');
        }
        const sCity = localStorage.getItem('prayer_city') || 'El Eulma';
        const sCountry = localStorage.getItem('prayer_country') || 'Algeria';
        prayerCityInput.value = sCity;
        prayerCountryInput.value = sCountry;

        // Keep prayer dates and timings for a full year so the calendar remains available offline.
        const PRAYER_CACHE_TTL = 370 * 24 * 60 * 60 * 1000;
        function readPrayerCache(key) {
            try {
                const raw = localStorage.getItem(key);
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && Object.prototype.hasOwnProperty.call(parsed, 'savedAt') && Object.prototype.hasOwnProperty.call(parsed, 'data')) {
                    if (!Number.isFinite(parsed.savedAt) || Date.now() - parsed.savedAt > PRAYER_CACHE_TTL || parsed.savedAt > Date.now() + 60000) {
                        localStorage.removeItem(key);
                        return null;
                    }
                    return parsed.data;
                }
                // Migrate older un-timestamped caches and start their one-year retention window.
                writePrayerCache(key, parsed);
                return parsed;
            } catch (error) {
                localStorage.removeItem(key);
                return null;
            }
        }
        function writePrayerCache(key, data) {
            try { localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data })); }
            catch (cacheError) { console.warn('[نور القرآن] تعذر حفظ البيانات محلياً:', cacheError); }
        }

        // Prevent a stalled network request from leaving the prayer screen loading forever.
        function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
            return fetch(url, { ...options, signal: controller.signal })
                .finally(() => clearTimeout(timeoutId));
        }

        function cityPrayerCacheKey(city, country) {
            return 'noor-prayer-city-v1:' + normalizeArabic(city || '') + ':' + normalizeArabic(country || '');
        }

        // Track the newest location request so a slow fallback cannot overwrite newer GPS timings.
        let prayerRequestSequence = 0;

        function fetchPrayerAPI(url, requestId = ++prayerRequestSequence, cacheAliases = []) {
            document.getElementById('prayerGrid').innerHTML = '<div class="loading-state">جاري تحميل المواقيت...</div>';
            const cacheKey = 'noor-prayer-times-v1:' +
                (localStorage.getItem('prayer_lat') || '') + ':' +
                (localStorage.getItem('prayer_lon') || '');
            const cacheKeys = [cacheKey, ...cacheAliases];
            let usedOfflinePrayerCache = false;
            const networkRequest = url
                ? fetchWithTimeout(url, { cache: 'no-store' }).then(res => {
                    if (!res.ok) throw new Error('Prayer API HTTP ' + res.status);
                    return res.json();
                })
                : Promise.reject(new Error('No network request available'));
            return networkRequest
                .catch(networkError => {
                    let saved = null;
                    for (const key of cacheKeys) {
                        saved = readPrayerCache(key);
                        if (saved) break;
                    }
                    // Last-known-good timings are a final fallback when the city/GPS
                    // endpoint is temporarily unavailable. Only reuse them near the
                    // last saved coordinates, so a manually changed city is not mixed.
                    if (!saved) {
                        const lastGood = readPrayerCache('noor-prayer-last-good-v1');
                        const currentLat = Number(localStorage.getItem('prayer_lat'));
                        const currentLon = Number(localStorage.getItem('prayer_lon'));
                        const savedLat = Number(lastGood?.meta?.latitude);
                        const savedLon = Number(lastGood?.meta?.longitude);
                        if (lastGood && Number.isFinite(currentLat) && Number.isFinite(currentLon) &&
                            Number.isFinite(savedLat) && Number.isFinite(savedLon)) {
                            const toRad = value => value * Math.PI / 180;
                            const dLat = toRad(savedLat - currentLat);
                            const dLon = toRad(savedLon - currentLon);
                            const a = Math.sin(dLat / 2) ** 2 +
                                Math.cos(toRad(currentLat)) * Math.cos(toRad(savedLat)) * Math.sin(dLon / 2) ** 2;
                            const distanceKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                            if (distanceKm <= 30) saved = { code: 200, data: lastGood };
                        }
                    }
                    if (!saved) throw networkError;
                    usedOfflinePrayerCache = true;
                    console.warn('[نور القرآن] لا يوجد اتصال؛ سيتم استخدام آخر مواقيت محفوظة.', networkError);
                    return saved;
                })
                .then(data => {
                    if (requestId !== prayerRequestSequence) return;
                    if (!data || data.code !== 200 || !data.data || !data.data.timings || !data.data.date || !data.data.meta) {
                        throw new Error((data && data.status) || 'Invalid prayer API response');
                    }
                    // Recover coordinates from the cached AlAdhan response as well.
                    // This keeps GPS/city-based prayer setup usable after a restart offline.
                    const cachedLatitude = Number(data.data.meta.latitude);
                    const cachedLongitude = Number(data.data.meta.longitude);
                    const savedLatitude = localStorage.getItem('prayer_lat');
                    const savedLongitude = localStorage.getItem('prayer_lon');
                    if ((savedLatitude === null || savedLatitude === '') && Number.isFinite(cachedLatitude)) {
                        localStorage.setItem('prayer_lat', String(cachedLatitude));
                    }
                    if ((savedLongitude === null || savedLongitude === '') && Number.isFinite(cachedLongitude)) {
                        localStorage.setItem('prayer_lon', String(cachedLongitude));
                    }
                    if (!usedOfflinePrayerCache) {
                        cacheKeys.forEach(key => writePrayerCache(key, data));
                        writePrayerCache('noor-prayer-last-good-v1', data.data);
                    } else if (locationStatus) {
                        locationStatus.textContent = 'تعرض مواقيت آخر تحديث محفوظة؛ قد تحتاج للاتصال لتحديثها.';
                    }
                    const t = data.data.timings;
                    const d = data.data.date;
                    // Hijri date is calculated on-device; the user can apply a local
                    // +/- day correction to match the official moon-sighting calendar.
                    function renderLocalHijriDate() {
                        const offset = Number(localStorage.getItem('noor_hijri_adjustment') || 0);
                        const localDate = new Date();
                        localDate.setDate(localDate.getDate() + (Number.isFinite(offset) ? offset : 0));
                        let value = '';
                        try {
                            value = new Intl.DateTimeFormat('ar-DZ-u-ca-islamic-umalqura', {
                                day: 'numeric', month: 'long', year: 'numeric',
                                timeZone: 'Africa/Algiers'
                            }).format(localDate);
                        } catch (_) {
                            value = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
                                day: 'numeric', month: 'long', year: 'numeric',
                                timeZone: 'Africa/Algiers'
                            }).format(localDate);
                        }
                        const target = document.getElementById('hijriDate');
                        if (target) target.textContent = value;
                    }
                    renderLocalHijriDate();
                    document.getElementById('gregorianDate').textContent = new Intl.DateTimeFormat('ar-DZ', {
                        day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Algiers'
                    }).format(new Date());

                    // Strip timezone suffix like "(EET)" from API times
                    function cleanTime(timeStr) {
                        return timeStr ? timeStr.replace(/\s*\(.*\)\s*$/, '').trim() : '00:00';
                    }

                    // Initialize the city timezone before the agenda uses it.
                    const cityTimezone = data.data.meta.timezone || 'Africa/Algiers';

                    // Load and cache a full year of dated prayer timings; display the next seven days in the compact agenda.
                    // The current city coordinates and timezone are reused so the
                    // agenda always follows the same location as today's timings.
                    async function loadPrayerAgenda() {
                        const agenda = document.getElementById('prayerAgendaList');
                        if (!agenda) return;
                        const latitude = Number(localStorage.getItem('prayer_lat') || data.data.meta.latitude);
                        const longitude = Number(localStorage.getItem('prayer_lon') || data.data.meta.longitude);
                        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
                            agenda.innerHTML = '<div class="prayer-agenda-loading">تعذر تحديد الموقع لتحميل الأجندة.</div>';
                            return;
                        }

                        try {
                            const dateParts = new Intl.DateTimeFormat('en-CA', {
                                timeZone: cityTimezone,
                                year: 'numeric', month: '2-digit', day: '2-digit'
                            }).formatToParts(new Date());
                            const part = (type) => dateParts.find(item => item.type === type)?.value;
                            const baseDate = new Date(Date.UTC(Number(part('year')), Number(part('month')) - 1, Number(part('day'))));
                            const upcomingDates = Array.from({ length: 7 }, (_, index) => {
                                const date = new Date(baseDate);
                                date.setUTCDate(date.getUTCDate() + index + 1);
                                return date;
                            });

                            const prayerNames = [
                                ['Fajr', 'الفجر'],
                                ['Dhuhr', 'الظهر'],
                                ['Asr', 'العصر'],
                                ['Maghrib', 'المغرب'],
                                ['Isha', 'العشاء']
                            ];

                            // Prefer the monthly calendar endpoint; if it is unavailable,
                            // fall back to the same daily timings endpoint used by today.
                            let entries = [];
                            try {
                                // Fetch every month needed for the next 365 days. The monthly responses
                                // are stored locally and reused offline for the whole year.
                                const scheduleDates = Array.from({ length: 365 }, (_, index) => {
                                    const date = new Date(baseDate);
                                    date.setUTCDate(date.getUTCDate() + index);
                                    return date;
                                });
                                const monthKeys = [...new Set(scheduleDates.map(date =>
                                    date.getUTCFullYear() + '-' + (date.getUTCMonth() + 1)
                                ))];
                                const monthResults = await Promise.all(monthKeys.map(async key => {
                                    const [year, month] = key.split('-');
                                    const monthCacheKey = 'noor-prayer-calendar-v1:' +
                                        latitude + ':' + longitude + ':' + year + '-' + month;
                                    const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&method=19`;
                                    try {
                                        const response = await fetchWithTimeout(url, { cache: 'no-store' });
                                        if (!response.ok) throw new Error('Calendar endpoint HTTP ' + response.status);
                                        const result = await response.json();
                                        if (!result || result.code !== 200 || !Array.isArray(result.data)) {
                                            throw new Error('Invalid calendar response');
                                        }
                                        writePrayerCache(monthCacheKey, result.data);
                                        return result.data;
                                    } catch (networkError) {
                                        const savedMonth = readPrayerCache(monthCacheKey);
                                        if (!savedMonth) throw networkError;
                                        console.warn('[نور القرآن] استخدام تقويم الشهر المحفوظ دون إنترنت:', year, month);
                                        return savedMonth;
                                    }
                                }));
                                entries = monthResults.flat();
                            } catch (calendarError) {
                                console.warn('[نور القرآن] التقويم الشهري غير متاح، سيتم استخدام مواقيت كل يوم:', calendarError);
                                entries = await Promise.all(upcomingDates.map(async date => {
                                    const day = String(date.getUTCDate()).padStart(2, '0');
                                    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
                                    const year = date.getUTCFullYear();
                                    const dateString = day + '-' + month + '-' + year;
                                    const dayCacheKey = 'noor-prayer-day-v1:' +
                                        latitude + ':' + longitude + ':' + year + '-' + month + '-' + day;
                                    const url = `https://api.aladhan.com/v1/timings/${dateString}?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&method=19`;
                                    try {
                                        const response = await fetchWithTimeout(url, { cache: 'no-store' });
                                        if (!response.ok) throw new Error('Daily timings HTTP ' + response.status);
                                        const result = await response.json();
                                        if (!result || result.code !== 200 || !result.data || !result.data.timings) {
                                            throw new Error('Invalid daily timings response for ' + dateString);
                                        }
                                        writePrayerCache(dayCacheKey, result.data);
                                        return result.data;
                                    } catch (networkError) {
                                        const savedDay = readPrayerCache(dayCacheKey);
                                        if (!savedDay) throw networkError;
                                        console.warn('[نور القرآن] استخدام مواقيت اليوم المحفوظة دون إنترنت:', dateString);
                                        return savedDay;
                                    }
                                }));
                            }

                            // Keep the full fetched month data available to the native alarm scheduler.
                            window.noorPrayerCalendarData = entries;
                            window.noorPrayerCalendarTimezone = cityTimezone;
                            window.dispatchEvent(new Event('noor-prayer-calendar-updated'));

                            const byDate = new Map();
                            entries.forEach(entry => {
                                const g = entry.date?.gregorian;
                                if (!g) return;
                                const key = String(g.day).padStart(2, '0') + '-' +
                                    String(g.month?.number || g.month).padStart(2, '0') + '-' + g.year;
                                byDate.set(key, entry);
                            });

                            const fragment = document.createDocumentFragment();

                            const table = document.createElement('div');
                            table.className = 'prayer-agenda-table';
                            table.setAttribute('role', 'table');
                            table.setAttribute('aria-label', 'مواقيت الصلاة للأيام السبعة القادمة، مع حفظ تقويم سنة كاملة');

                            const headerRow = document.createElement('div');
                            headerRow.className = 'prayer-agenda-row prayer-agenda-header-row';
                            headerRow.setAttribute('role', 'row');
                            const dayHeader = document.createElement('span');
                            dayHeader.className = 'prayer-agenda-day-cell';
                            dayHeader.textContent = 'اليوم';
                            dayHeader.setAttribute('role', 'columnheader');
                            headerRow.appendChild(dayHeader);
                            prayerNames.forEach(([, arabicName]) => {
                                const cell = document.createElement('span');
                                cell.className = 'prayer-agenda-time-cell prayer-agenda-column-head';
                                cell.textContent = arabicName;
                                cell.setAttribute('role', 'columnheader');
                                headerRow.appendChild(cell);
                            });
                            table.appendChild(headerRow);

                            upcomingDates.forEach(date => {
                                const day = String(date.getUTCDate()).padStart(2, '0');
                                const month = String(date.getUTCMonth() + 1).padStart(2, '0');
                                const year = date.getUTCFullYear();
                                const key = day + '-' + month + '-' + year;
                                const entry = byDate.get(key);
                                if (!entry || !entry.timings) return;

                                const row = document.createElement('div');
                                row.className = 'prayer-agenda-row';
                                row.setAttribute('role', 'row');

                                const dateCell = document.createElement('div');
                                dateCell.className = 'prayer-agenda-day-cell';
                                dateCell.setAttribute('role', 'rowheader');
                                const weekday = document.createElement('strong');
                                weekday.textContent = new Intl.DateTimeFormat('ar-DZ', {
                                    weekday: 'short', timeZone: 'UTC'
                                }).format(date);
                                const shortDate = document.createElement('small');
                                shortDate.textContent = new Intl.DateTimeFormat('ar-DZ', {
                                    day: 'numeric', month: 'numeric', timeZone: 'UTC'
                                }).format(date);
                                dateCell.append(weekday, shortDate);
                                row.appendChild(dateCell);

                                prayerNames.forEach(([keyName]) => {
                                    const cell = document.createElement('span');
                                    cell.className = 'prayer-agenda-time-cell';
                                    cell.setAttribute('role', 'cell');
                                    cell.textContent = cleanTime(entry.timings[keyName]);
                                    row.appendChild(cell);
                                });
                                table.appendChild(row);
                            });

                            fragment.appendChild(table);
                            agenda.replaceChildren(fragment);
                            if (!agenda.children.length) {
                                agenda.innerHTML = '<div class="prayer-agenda-loading">لا تتوفر بيانات الأجندة حالياً.</div>';
                            }
                        } catch (error) {
                            console.warn('[نور القرآن] تعذر تحميل أجندة الصلاة:', error);
                            agenda.innerHTML = '<div class="prayer-agenda-loading">تعذر تحميل مواقيت الأيام القادمة. تحقق من الاتصال وحاول مجدداً.</div>';
                        }
                    }
                    loadPrayerAgenda();

                    const prayersList = [
                        { id: 'Fajr', name: 'الفجر', icon: '<path d="M3 18h18M5 14a7 7 0 0 1 14 0M12 2v3M4.9 5l2.1 2.1M19.1 5 17 7.1"/>', time: cleanTime(t.Fajr) },
                        { id: 'Sunrise', name: 'الشروق', icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/>', time: cleanTime(t.Sunrise) },
                        { id: 'Dhuhr', name: 'الظهر', icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2"/>', time: cleanTime(t.Dhuhr) },
                        { id: 'Asr', name: 'العصر', icon: '<path d="M3 18h18M5 14a7 7 0 0 1 14 0M12 2v3M4.9 5l2.1 2.1M19.1 5 17 7.1M12 9v4l3 2"/>', time: cleanTime(t.Asr) },
                        { id: 'Maghrib', name: 'المغرب', icon: '<path d="M3 18h18M5 14a7 7 0 0 1 14 0M12 2v3M4.9 5l2.1 2.1M19.1 5 17 7.1M2 12h2M20 12h2"/>', time: cleanTime(t.Maghrib) },
                        { id: 'Isha', name: 'العشاء', icon: '<path d="M20.9 13A9 9 0 1 1 11 3.1 7 7 0 0 0 20.9 13Z"/><path d="m17 3 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z"/>', time: cleanTime(t.Isha) }
                    ];

                    document.getElementById('prayerGrid').innerHTML = '';

                    // ── Server-anchored monotonic clock ──────────────────
                    // PROBLEM: Old phones have broken DST + users manually
                    // change their clock → new Date() is unreliable.
                    //
                    // SOLUTION: We fetch the REAL time from a server API,
                    // then use performance.now() (monotonic, immune to clock
                    // changes) to track elapsed time. The countdown NEVER
                    // reads the device clock again after syncing.
                    const prayerGridElement = document.getElementById('prayerGrid');
                    if (prayerGridElement) prayerGridElement.dataset.timezone = cityTimezone;

                    // Server sync state
                    let _serverSyncSec = null;  // Server time at sync (seconds since midnight)
                    let _perfAtSync = null;      // performance.now() at sync moment
                    let _synced = false;

                    // Get city time — uses server anchor + performance.now()
                    // Completely independent of device clock after sync
                    function getCityTime() {
                        if (_synced && _serverSyncSec !== null && _perfAtSync !== null) {
                            // Monotonic: server time + elapsed since sync
                            const elapsedSec = (performance.now() - _perfAtSync) / 1000;
                            let totalSec = Math.floor(_serverSyncSec + elapsedSec);
                            // Wrap around midnight
                            totalSec = ((totalSec % 86400) + 86400) % 86400;
                            const hh = Math.floor(totalSec / 3600);
                            const mm = Math.floor((totalSec % 3600) / 60);
                            const ss = totalSec % 60;
                            return { hours: hh, minutes: mm, seconds: ss, totalMinutes: hh * 60 + mm };
                        }
                        // Fallback: Intl.DateTimeFormat (only used before sync completes)
                        try {
                            const formatter = new Intl.DateTimeFormat('en-US', {
                                timeZone: cityTimezone,
                                hour: 'numeric', minute: 'numeric', second: 'numeric',
                                hour12: false
                            });
                            const parts = formatter.formatToParts(new Date());
                            const hh = parseInt(parts.find(p => p.type === 'hour').value);
                            const mm = parseInt(parts.find(p => p.type === 'minute').value);
                            const ss = parseInt(parts.find(p => p.type === 'second').value);
                            return { hours: hh, minutes: mm, seconds: ss, totalMinutes: hh * 60 + mm };
                        } catch (e) {
                            const now = new Date();
                            return { hours: now.getHours(), minutes: now.getMinutes(), seconds: now.getSeconds(), totalMinutes: now.getHours() * 60 + now.getMinutes() };
                        }
                    }

                    // Sync with server time — makes countdown immune to device clock
                    async function syncWithServerTime() {
                        const apis = [
                            {
                                url: `https://timeapi.io/api/time/current/zone?timeZone=${cityTimezone}`,
                                parse: (json) => {
                                    if (json.hour !== undefined) {
                                        return { hours: json.hour, minutes: json.minute, seconds: json.seconds };
                                    }
                                    return null;
                                }
                            },
                            {
                                url: `https://worldtimeapi.org/api/timezone/${cityTimezone}`,
                                parse: (json) => {
                                    const match = json.datetime ? json.datetime.match(/T(\d{2}):(\d{2}):(\d{2})/) : null;
                                    if (match) {
                                        return { hours: parseInt(match[1]), minutes: parseInt(match[2]), seconds: parseInt(match[3]) };
                                    }
                                    return null;
                                }
                            }
                        ];

                        for (const api of apis) {
                            try {
                                const t0 = performance.now();
                                const res = await fetch(api.url, { cache: 'no-store' });
                                if (!res.ok) continue;
                                const json = await res.json();
                                const t1 = performance.now();
                                const serverTime = api.parse(json);
                                if (!serverTime) continue;

                                // Compensate for network latency (half round-trip)
                                const latencySec = (t1 - t0) / 2000;
                                _serverSyncSec = serverTime.hours * 3600 + serverTime.minutes * 60 + serverTime.seconds + latencySec;
                                _perfAtSync = t1; // anchor to when we received the response
                                _synced = true;

                                console.log(`[نور القرآن] ✅ Server time synced: ${serverTime.hours}:${String(serverTime.minutes).padStart(2,'0')}:${String(serverTime.seconds).padStart(2,'0')} (latency: ${Math.round(t1-t0)}ms)`);
                                return true;
                            } catch (e) {
                                console.warn('[نور القرآن] Time API failed:', api.url, e.message);
                                continue;
                            }
                        }
                        console.warn('[نور القرآن] ⚠️ Could not sync with any time server. Using device time as fallback.');
                        return false;
                    }

                    // Helper: find next prayer index from a given time
                    function findNextPrayer(totalMinutes) {
                        for (let i = 0; i < prayersList.length; i++) {
                            const [h, m] = prayersList[i].time.split(':').map(Number);
                            if (h * 60 + m > totalMinutes) return i;
                        }
                        return 0; // All passed → next is Fajr tomorrow
                    }

                    // Helper: update the UI for which prayer is next
                    function updateNextPrayerUI(idx) {
                        nextPrayerIdx = idx;
                        nextPrayerObj = prayersList[nextPrayerIdx];
                        document.getElementById('nextPrayerName').textContent = nextPrayerObj.name;
                        document.querySelectorAll('.prayer-card').forEach((card, i) => {
                            card.classList.toggle('prayer-card--active', i === nextPrayerIdx);
                        });
                    }

                    // Initial detection (may be wrong on broken devices, corrected after sync)
                    const cityNow = getCityTime();
                    let nextPrayerIdx = findNextPrayer(cityNow.totalMinutes);
                    let nextPrayerObj = prayersList[nextPrayerIdx];
                    document.getElementById('nextPrayerName').textContent = nextPrayerObj.name;

                    function format12HourTime(time24) {
                        const [h, m] = time24.split(':').map(Number);
                        const hr12 = h % 12 || 12;
                        const ampm = h >= 12 ? 'م' : 'ص';
                        return hr12.toString().padStart(2, '0') + ':' + m.toString().padStart(2, '0') + ' ' + ampm;
                    }

                    prayersList.forEach((p, idx) => {
                        const card = document.createElement('div');
                        card.className = `prayer-card glass-card ${idx === nextPrayerIdx ? 'prayer-card--active' : ''}`;
                        card.dataset.prayerId = p.id;
                        card.dataset.prayerTime = p.time;
                        card.innerHTML = `
                        <div class="prayer-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p.icon}</svg></div>
                        <div class="prayer-card-name">${p.name}</div>
                        <div class="prayer-card-time">${format12HourTime(p.time)}</div>
                    `;
                        document.getElementById('prayerGrid').appendChild(card);
                        if (idx === prayersList.length - 1) {
                            window.dispatchEvent(new CustomEvent('noor-prayer-times-updated'));
                        }
                    });

                    // Sync with server, then correct UI if needed
                    syncWithServerTime().then((synced) => {
                        if (!synced) return;
                        const corrected = getCityTime();
                        const correctedIdx = findNextPrayer(corrected.totalMinutes);
                        if (correctedIdx !== nextPrayerIdx) {
                            updateNextPrayerUI(correctedIdx);
                        }
                    });

                    // Countdown — uses getCityTime() which is server-anchored after sync
                    if (window.prayerInterval) clearInterval(window.prayerInterval);
                    window.prayerInterval = setInterval(() => {
                        const cityTime = getCityTime();
                        const [nH, nM] = nextPrayerObj.time.split(':').map(Number);

                        const nowTotalSec = cityTime.hours * 3600 + cityTime.minutes * 60 + cityTime.seconds;
                        const targetTotalSec = nH * 3600 + nM * 60;

                        let diffSec = targetTotalSec - nowTotalSec;
                        if (diffSec <= 0) diffSec += 24 * 3600;

                        const hrs = Math.floor(diffSec / 3600);
                        const remainAfterHrs = diffSec % 3600;
                        const mins = Math.floor(remainAfterHrs / 60);
                        const secs = remainAfterHrs % 60;

                        document.getElementById('prayerCountdown').textContent = `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

                        // Live city clock, kept in sync with the prayer-time clock source
                        const clockEl = document.getElementById('prayerCurrentClock');
                        if (clockEl) {
                            clockEl.textContent = `${String(cityTime.hours).padStart(2, '0')}:${String(cityTime.minutes).padStart(2, '0')}:${String(cityTime.seconds).padStart(2, '0')}`;
                            const periodEl = document.getElementById('prayerCurrentPeriod');
                            if (periodEl) periodEl.textContent = cityTime.hours >= 12 ? 'مساءً · بالتوقيت المحلي' : 'صباحاً · بالتوقيت المحلي';
                        }

                        // Auto-refresh when countdown reaches zero
                        if (diffSec <= 1) {
                            clearInterval(window.prayerInterval);
                            window.prayerLoaded = false;
                            loadPrayerTimes();
                        }
                    }, 1000);
                })
                .catch(err => {
                    if (requestId !== prayerRequestSequence) return;
                    console.error('[نور القرآن] تعذر جلب مواقيت الصلاة:', err);
                    document.getElementById('prayerGrid').innerHTML = '<div class="loading-state text-error">تعذر جلب مواقيت الصلاة. تحقق من الاتصال ثم أعد المحاولة.</div>';
                    if (locationStatus) locationStatus.textContent = 'تعذر تحميل المواقيت من الخدمة حالياً.';
                });
        }

        async function fetchPrayerForCity(city, country) {
            const requestId = ++prayerRequestSequence;

            // Render the last saved timings immediately, before attempting online
            // city lookup. This keeps the prayer screen instant when the device is offline.
            fetchPrayerAPI(null, requestId, [cityPrayerCacheKey(city, country)]).catch(() => {});

            // When GPS coordinates are already saved, do not geocode the same city
            // through Nominatim on every visit. Repeated geocoding can be rate-limited
            // and was causing later prayer refreshes to fail despite working internet.
            const savedLat = Number(localStorage.getItem('prayer_lat'));
            const savedLon = Number(localStorage.getItem('prayer_lon'));
            if (!localStorage.getItem('prayer_city_manual') &&
                Number.isFinite(savedLat) && Number.isFinite(savedLon) &&
                Math.abs(savedLat) <= 90 && Math.abs(savedLon) <= 180) {
                const directUrl = `https://api.aladhan.com/v1/timings?latitude=${encodeURIComponent(savedLat)}&longitude=${encodeURIComponent(savedLon)}&method=19`;
                return fetchPrayerAPI(directUrl, requestId, [cityPrayerCacheKey(city, country)]);
            }

            document.getElementById('prayerGrid').innerHTML = '<div class="loading-state">جارٍ تحديد المدينة وجلب المواقيت...</div>';
            try {
                const query = encodeURIComponent([city, country].filter(Boolean).join(', '));
                const geoResponse = await fetchWithTimeout(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${query}&limit=1`, { cache: 'no-store' });
                if (!geoResponse.ok) throw new Error('Geocoding HTTP ' + geoResponse.status);
                const places = await geoResponse.json();
                if (!Array.isArray(places) || !places.length) throw new Error('City not found');
                if (requestId !== prayerRequestSequence) return;
                const place = places[0];
                localStorage.setItem('prayer_lat', place.lat);
                localStorage.setItem('prayer_lon', place.lon);
                return fetchPrayerAPI(`https://api.aladhan.com/v1/timings?latitude=${encodeURIComponent(place.lat)}&longitude=${encodeURIComponent(place.lon)}&method=19`, requestId, [cityPrayerCacheKey(city, country)]);
            } catch (error) {
                if (requestId !== prayerRequestSequence) return;
                console.error('[نور القرآن] تعذر تحديد إحداثيات المدينة:', error);
                return fetchPrayerAPI(null, requestId, [cityPrayerCacheKey(city, country)]).catch(() => {
                    document.getElementById('prayerGrid').innerHTML = '<div class="loading-state text-error">تعذر تحديد المدينة أو تحميل المواقيت المحفوظة. تحقق من الاتصال وحاول مجدداً.</div>';
                    if (locationStatus) locationStatus.textContent = 'لم نتمكن من تحديد إحداثيات المدينة المختارة.';
                });
            }
        }

        const locationStatus = document.getElementById('locationStatus');

        async function updateCityName(latitude, longitude) {
            try {
                const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=ar`;
                const response = await fetchWithTimeout(url, { cache: 'no-store' });
                if (!response.ok) throw new Error('Reverse geocoding failed');
                const result = await response.json();
                const place = result && result.address;
                if (place) {
                    const city = place.city || place.town || place.village || place.municipality || place.county || place.state;
                    const country = place.country || 'الجزائر';
                    if (city) prayerCityInput.value = city;
                    prayerCountryInput.value = country;
                    localStorage.setItem('prayer_city', city || sCity);
                    localStorage.setItem('prayer_country', country);
                    if (locationStatus) locationStatus.textContent = `الموقع الحالي: ${city || 'موقعك الحالي'}، ${country} — يتم تحديث المواقيت تلقائياً`;
                } else if (locationStatus) {
                    locationStatus.textContent = 'تم تحديد موقعك، وتعذر معرفة اسم المدينة.';
                }
            } catch (error) {
                console.warn('[نور القرآن] تعذر تحويل الإحداثيات إلى اسم مدينة:', error);
                if (locationStatus) locationStatus.textContent = 'تم تحديد موقعك، لكن تعذر جلب اسم المدينة. المواقيت حسب موقعك الحالي.';
            }
        }

        if (locationStatus) locationStatus.textContent = 'جارٍ تحديد موقعك وتحديث مواقيت الصلاة...';

        const nativeGpsAvailable = !!(window.NoorAndroid &&
            typeof window.NoorAndroid.isLocationEnabled === 'function');
        const nativeGpsDisabled = nativeGpsAvailable && !window.NoorAndroid.isLocationEnabled();

        if (nativeGpsDisabled && !localStorage.getItem('prayer_city_manual')) {
            if (locationStatus) locationStatus.textContent = 'خدمة الموقع متوقفة. فعّل GPS للحصول على مواقيت منطقتك بدقة.';
            fetchPrayerForCity(sCity, sCountry);
            if (window.confirm('خدمة الموقع في الهاتف متوقفة. فعّل الموقع الآن حتى نحدد مواقيت الصلاة حسب منطقتك؟')) {
                window.NoorAndroid.openLocationSettings();
            }
        } else if (navigator.geolocation && !localStorage.getItem('prayer_city_manual')) {
            // Load the saved city immediately; GPS can refine the result afterwards.
            // This prevents the prayer cards from staying on the loading message while
            // the browser waits for a location permission or a slow GPS fix.
            if (locationStatus) locationStatus.textContent = 'نحمّل مواقيت المدينة المحفوظة ونحدّد موقعك...';
            fetchPrayerForCity(sCity, sCountry);
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const requestId = ++prayerRequestSequence;
                    // Save GPS coordinates and refresh timings without waiting for reverse geocoding.
                    localStorage.setItem('prayer_lat', String(pos.coords.latitude));
                    localStorage.setItem('prayer_lon', String(pos.coords.longitude));
                    updateCityName(pos.coords.latitude, pos.coords.longitude);
                    fetchPrayerAPI(`https://api.aladhan.com/v1/timings?latitude=${pos.coords.latitude}&longitude=${pos.coords.longitude}&method=19`, requestId);
                },
                (err) => {
                    if (locationStatus) locationStatus.textContent = 'تعذر تحديد الموقع تلقائياً. نعرض مواقيت المدينة المحفوظة.';
                },
                { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 }
            );
        } else {
            if (locationStatus && localStorage.getItem('prayer_city_manual')) {
                locationStatus.textContent = 'الموقع مضبوط يدوياً: ' + sCity + '، ' + sCountry;
            }
            fetchPrayerForCity(sCity, sCountry);
        }

        // Recheck GPS after returning from Android Settings; refresh the prayer location automatically.
        if (!window.noorPrayerResumeHandlerInstalled) {
            window.noorPrayerResumeHandlerInstalled = true;
            window.addEventListener('noor-android-resumed', () => {
                if (localStorage.getItem('prayer_city_manual')) return;
                if (window.NoorAndroid && typeof window.NoorAndroid.isLocationEnabled === 'function' &&
                    !window.NoorAndroid.isLocationEnabled()) return;
                window.prayerLoaded = false;
                loadPrayerTimes();
            });
        }

        // Explicit location permission request from the first-run setup screen.
        window.addEventListener('noor-request-location', () => {
            if (!navigator.geolocation) return;
            navigator.geolocation.getCurrentPosition((pos) => {
                const lat = pos.coords.latitude;
                const lon = pos.coords.longitude;
                localStorage.setItem('prayer_lat', String(lat));
                localStorage.setItem('prayer_lon', String(lon));
                localStorage.removeItem('prayer_city_manual');
                const requestId = ++prayerRequestSequence;
                if (locationStatus) locationStatus.textContent = 'تم تحديد موقعك بنجاح؛ جارٍ تحديث مواقيت الصلاة…';
                updateCityName(lat, lon);
                fetchPrayerAPI(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=19`, requestId);
                window.dispatchEvent(new Event('noor-prayer-times-updated'));
                const state = document.getElementById('noorSetupLocationState');
                if (state) state.textContent = 'تم تحديد موقعك وحفظه بنجاح.';
            }, (error) => {
                const state = document.getElementById('noorSetupLocationState');
                if (state) state.textContent = error && error.code === 1
                    ? 'رفضت إذن الموقع. فعّله من إعدادات التطبيق ثم أعد المحاولة.'
                    : 'تعذر تحديد الموقع الآن. تحقق من GPS وحاول مجدداً.';
            }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 });
        });

        // Keep the prayer location in sync if the user travels to another city.
        if (navigator.geolocation && !localStorage.getItem('prayer_city_manual') && !window.prayerLocationWatchId) {
            window.prayerLocationWatchId = navigator.geolocation.watchPosition(async (pos) => {
                const lat = pos.coords.latitude;
                const lon = pos.coords.longitude;
                const previousLat = Number(localStorage.getItem('prayer_lat'));
                const previousLon = Number(localStorage.getItem('prayer_lon'));
                if (Number.isFinite(previousLat) && Number.isFinite(previousLon)) {
                    const toRad = value => value * Math.PI / 180;
                    const dLat = toRad(lat - previousLat);
                    const dLon = toRad(lon - previousLon);
                    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(previousLat)) * Math.cos(toRad(lat)) * Math.sin(dLon / 2) ** 2;
                    const distanceKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                    if (distanceKm < 15) return;
                }
                localStorage.setItem('prayer_lat', String(lat));
                localStorage.setItem('prayer_lon', String(lon));
                await updateCityName(lat, lon);
                fetchPrayerAPI(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=19`);
            }, () => {}, { enableHighAccuracy: false, maximumAge: 600000, timeout: 20000 });
        }

        document.getElementById('btnSaveLocation').addEventListener('click', () => {
            const c = prayerCityInput.value.trim() || 'El Eulma';
            const cnt = prayerCountryInput.value.trim() || 'Algeria';
            localStorage.setItem('prayer_city', c);
            localStorage.setItem('prayer_country', cnt);
            localStorage.setItem('prayer_city_manual', 'true'); // manual location until user chooses automatic location
            // Force a fresh city geocode; old GPS coordinates belong to the previous location.
            localStorage.removeItem('prayer_lat');
            localStorage.removeItem('prayer_lon');
            if (window.prayerLocationWatchId && navigator.geolocation) {
                navigator.geolocation.clearWatch(window.prayerLocationWatchId);
                window.prayerLocationWatchId = null;
            }
            if (locationStatus) locationStatus.textContent = 'الموقع مضبوط يدوياً: ' + c + '، ' + cnt;
            fetchPrayerForCity(c, cnt);
        });
    }

    // Elegant local Hijri date adjustment dialog.
    const hijriAdjustButton = document.getElementById('hijriAdjustBtn');
    if (hijriAdjustButton && !hijriAdjustButton.dataset.bound) {
        hijriAdjustButton.dataset.bound = 'true';
        hijriAdjustButton.addEventListener('click', () => {
            const current = Number(localStorage.getItem('noor_hijri_adjustment') || 0);
            let selected = Number.isInteger(current) && current >= -3 && current <= 3 ? current : 0;
            const overlay = document.createElement('div');
            overlay.className = 'hijri-adjust-overlay';
            overlay.innerHTML = `
                <section class="hijri-adjust-dialog" role="dialog" aria-modal="true" aria-labelledby="hijriAdjustTitle" dir="rtl">
                    <button type="button" class="hijri-adjust-close" aria-label="إغلاق">×</button>
                    <div class="hijri-adjust-emblem" aria-hidden="true">☾</div>
                    <h3 id="hijriAdjustTitle">تعديل التاريخ الهجري</h3>
                    <p class="hijri-adjust-description">قدّم أو أخّر التاريخ حسب رؤية الهلال في بلدك.</p>
                    <div class="hijri-adjust-preview">
                        <span>التعديل الحالي</span>
                        <strong class="hijri-adjust-value"></strong>
                        <small class="hijri-adjust-date"></small>
                    </div>
                    <div class="hijri-adjust-controls">
                        <button type="button" class="hijri-adjust-minus" aria-label="إنقاص يوم">−</button>
                        <div class="hijri-adjust-count"><strong class="hijri-adjust-number"></strong><span>يوم</span></div>
                        <button type="button" class="hijri-adjust-plus" aria-label="زيادة يوم">+</button>
                    </div>
                    <div class="hijri-adjust-limit">يمكن التعديل من ٣ أيام قبل إلى ٣ أيام بعد</div>
                    <div class="hijri-adjust-actions">
                        <button type="button" class="hijri-adjust-reset">إعادة للوضع الأصلي</button>
                        <button type="button" class="hijri-adjust-save">حفظ التعديل</button>
                    </div>
                </section>`;
            document.body.appendChild(overlay);
            const one = selector => overlay.querySelector(selector);
            const dateText = value => {
                const date = new Date();
                date.setDate(date.getDate() + value);
                return new Intl.DateTimeFormat('ar-DZ-u-ca-islamic-umalqura', {
                    day:'numeric', month:'long', year:'numeric', timeZone:'Africa/Algiers'
                }).format(date);
            };
            const render = () => {
                const label = selected === 0 ? 'بدون تعديل' : (selected > 0 ? 'تقديم ' : 'تأخير ') + Math.abs(selected) + ' يوم';
                one('.hijri-adjust-value').textContent = label;
                one('.hijri-adjust-number').textContent = selected > 0 ? '+' + selected : String(selected);
                one('.hijri-adjust-date').textContent = dateText(selected);
                one('.hijri-adjust-minus').disabled = selected <= -3;
                one('.hijri-adjust-plus').disabled = selected >= 3;
            };
            const close = () => overlay.remove();
            one('.hijri-adjust-minus').addEventListener('click', () => { selected = Math.max(-3, selected - 1); render(); });
            one('.hijri-adjust-plus').addEventListener('click', () => { selected = Math.min(3, selected + 1); render(); });
            one('.hijri-adjust-reset').addEventListener('click', () => { selected = 0; render(); });
            one('.hijri-adjust-save').addEventListener('click', () => {
                localStorage.setItem('noor_hijri_adjustment', String(selected));
                const target = document.getElementById('hijriDate');
                if (target) target.textContent = dateText(selected);
                close();
            });
            one('.hijri-adjust-close').addEventListener('click', close);
            overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
            render();
        });
    }

    // ==========================================
    // 9. Hadith (Feature 2)
    // ==========================================
    let hadithDataAll = [];
    let hadithCurrentPage = 1;
    const HADITH_PER_PAGE = 20;

    async function loadHadithCore(bookCode) {
        const list = document.getElementById('hadithList');
        const pagination = document.getElementById('hadithPagination');
        list.innerHTML = '<div class="loading-state">جاري تحميل الأحاديث والتحقق من المصدر...</div>';
        pagination.style.display = 'none';
        hadithDataAll = [];
        let lastError = null;
        // Read a previously downloaded book before attempting any network request.
        try {
            const savedBook = window.NoorOfflineStore ? await NoorOfflineStore.get('hadith:' + bookCode) : null;
            if (Array.isArray(savedBook) && savedBook.length) {
                hadithDataAll = savedBook;
                hadithCurrentPage = 1;
                renderRandomHadith();
                renderHadithPage();
                pagination.style.display = 'flex';
                return true;
            }
        } catch (storageError) {
            console.warn('[نور القرآن] تعذر قراءة كتاب الحديث المحفوظ:', storageError);
        }
        const baseUrl = `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${encodeURIComponent(bookCode)}`;
        const urls = [baseUrl + '.min.json', baseUrl + '.json'];
        let loaded = false;

        for (let attempt = 1; attempt <= 2 && !loaded; attempt++) {
            for (const url of urls) {
                const controller = new AbortController();
                const timeout = setTimeout(() => controller.abort(), 15000);
                try {
                    const res = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
                    if (!res.ok) throw new Error('HTTP ' + res.status + ' — ' + url);
                    const data = await res.json();
                    if (!Array.isArray(data?.hadiths) || !data.hadiths.length) {
                        throw new Error('استجابة الأحاديث فارغة أو غير مكتملة');
                    }
                    const validHadiths = data.hadiths.filter(h => h && typeof h.text === 'string' && h.text.trim());
                    if (!validHadiths.length) throw new Error('لا توجد أحاديث صالحة في الاستجابة');
                    hadithDataAll = validHadiths;
                    if (window.NoorOfflineStore) {
                        try { await NoorOfflineStore.set('hadith:' + bookCode, validHadiths); }
                        catch (storageError) { console.warn('[نور القرآن] تعذر حفظ كتاب الحديث محلياً:', storageError); }
                    }
                    loaded = true;
                    break;
                } catch (error) {
                    lastError = error;
                    console.warn('[نور القرآن] تعذر تحميل صيغة الأحاديث:', url, error);
                } finally {
                    clearTimeout(timeout);
                }
            }
            if (!loaded && attempt < 2) await new Promise(resolve => setTimeout(resolve, 800));
        }

        if (loaded) {
            hadithCurrentPage = 1;
            renderRandomHadith();
            renderHadithPage();
            pagination.style.display = 'flex';
            return true;
        }

        list.innerHTML = '<div class="loading-state text-error">هذا الكتاب غير محفوظ على الهاتف بعد. اتصل بالإنترنت وافتحه مرة واحدة لحفظه، ثم سيعمل دون اتصال.</div><button class="btn btn-primary" id="retryHadithLoad" type="button">إعادة المحاولة</button>';
        document.getElementById('retryHadithLoad')?.addEventListener('click', () => loadHadithCore(bookCode));
        console.error('[نور القرآن] فشل تحميل الأحاديث:', lastError);
        return false;
    }

    function renderRandomHadith() {
        if (hadithDataAll.length === 0) return;
        let item = null;
        for (let i = 0; i < 50; i++) {
            item = hadithDataAll[Math.floor(Math.random() * hadithDataAll.length)];
            if (item && item.text && item.text.length > 15) break;
        }
        if (item) document.getElementById('featuredHadithText').textContent = item.text;
    }

    function renderHadithPage() {
        const listEl = document.getElementById('hadithList');
        listEl.innerHTML = '';
        const start = (hadithCurrentPage - 1) * HADITH_PER_PAGE;
        const end = start + HADITH_PER_PAGE;
        const pageItems = hadithDataAll.slice(start, end);

        pageItems.forEach((h, idx) => {
            const card = document.createElement('div');
            card.className = 'zekr-card glass-card';
            card.innerHTML = `
                <div class="zekr-text">${h.text}</div>
                <div class="zekr-footer" style="padding-top:1rem;">
                    <span class="zekr-virtue">رقم الحديث: ${h.hadithnumber}</span>
                    <button class="icon-btn copy-btn" aria-label="نسخ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg></button>
                </div>
            `;
            card.querySelector('.copy-btn').addEventListener('click', (e) => {
                navigator.clipboard.writeText(h.text);
                const oh = e.currentTarget.innerHTML;
                e.currentTarget.innerHTML = '✓';
                setTimeout(() => e.currentTarget.innerHTML = oh, 1500);
            });
            listEl.appendChild(card);
        });

        const totalPages = Math.ceil(hadithDataAll.length / HADITH_PER_PAGE);
        document.getElementById('hadithPageInfo').textContent = `صفحة ${hadithCurrentPage} من ${totalPages}`;
        document.getElementById('btnHadithPrev').disabled = (hadithCurrentPage === 1);
        document.getElementById('btnHadithNext').disabled = (hadithCurrentPage === totalPages);
    }

    async function loadHadith() {
        const bookSelect = document.getElementById('hadithBookSelect');
        if (!bookSelect.dataset.listenersReady) {
            bookSelect.dataset.listenersReady = 'true';
            bookSelect.addEventListener('change', async () => { window.hadithLoaded = await loadHadithCore(bookSelect.value); });
            document.getElementById('btnRefreshHadith').addEventListener('click', renderRandomHadith);
            document.getElementById('btnHadithPrev').addEventListener('click', () => {
                if (hadithCurrentPage > 1) { hadithCurrentPage--; renderHadithPage(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
            });
            document.getElementById('btnHadithNext').addEventListener('click', () => {
                const totalPages = Math.ceil(hadithDataAll.length / HADITH_PER_PAGE);
                if (hadithCurrentPage < totalPages) { hadithCurrentPage++; renderHadithPage(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
            });
        }
        return await loadHadithCore(bookSelect.value);
    }

    // Normalize radio API records before rendering or playback.
    function categorizeRadio(station) {
        const text = [station?.name, station?.title, station?.category, station?.description]
            .filter(Boolean).join(' ').toLowerCase();
        if (/sunnah|سنة|حديث|حديثية/.test(text)) return 'sunnah';
        if (/special|خاص|دعاء|رقية|فتاوى|أطفال|طفل/.test(text)) return 'special';
        return 'quran';
    }

    // Some radio providers use different property names for the stream URL.
    function getStreamUrls(station) {
        const candidates = [
            station?.url, station?.radio_url, station?.url_radio,
            station?.stream_url, station?.stream, station?.audio_url,
            station?.radioUrl, station?.urlRadio, station?.link
        ];
        const urls = [];
        candidates.forEach(value => {
            (Array.isArray(value) ? value : [value]).forEach(item => {
                if (typeof item === 'string' && /^https?:\/\//i.test(item.trim()) && !urls.includes(item.trim())) {
                    urls.push(item.trim());
                }
            });
        });
        return urls;
    }

    // Optional curated stations are additive; the live API remains the main source.
    const featuredStations = [];

    async function loadRadio() {
        const grid = document.getElementById('radioGrid');
        grid.innerHTML = '<div class="loading-state">جاري تحميل الإذاعات...</div>';
        let loadedStations = [];
        let lastError = null;
        const sources = [
            async () => {
                const res = await fetchWithTimeout('https://www.mp3quran.net/api/v3/radios?language=ar', { cache: 'no-cache' }, 12000);
                if (!res.ok) throw new Error('MP3Quran radios HTTP ' + res.status);
                const data = await res.json();
                if (!Array.isArray(data?.radios) || !data.radios.length) throw new Error('قائمة الإذاعات فارغة');
                return data.radios;
            },
            async () => {
                const res = await fetchWithTimeout('https://data-rosy.vercel.app/radio.json', { cache: 'no-cache' }, 12000);
                if (!res.ok) throw new Error('Radio fallback HTTP ' + res.status);
                const data = await res.json();
                const radios = Array.isArray(data) ? data : data?.radios;
                if (!Array.isArray(radios) || !radios.length) throw new Error('قائمة الإذاعات الاحتياطية فارغة');
                return radios;
            }
        ];
        for (let sourceIndex = 0; sourceIndex < sources.length && !loadedStations.length; sourceIndex++) {
            for (let attempt = 1; attempt <= 2; attempt++) {
                try { loadedStations = await sources[sourceIndex](); break; }
                catch (error) {
                    lastError = error;
                    console.warn(`[نور القرآن] مصدر الإذاعات ${sourceIndex + 1}، محاولة ${attempt}:`, error);
                    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 600));
                }
            }
        }
        if (!loadedStations.length) {
            grid.innerHTML = '<div class="loading-state text-error">تعذر جلب قائمة الإذاعات. تحقق من الإنترنت ثم أعد المحاولة.</div><button class="btn btn-primary" id="retryRadioLoad" type="button">إعادة المحاولة</button>';
            document.getElementById('retryRadioLoad')?.addEventListener('click', async () => { window.radioLoaded = await loadRadio(); });
            console.error('[نور القرآن] فشل تحميل الإذاعات:', lastError);
            return false;
        }
        radioData = loadedStations
            .filter(r => r && typeof r === 'object')
            .map((r, index) => ({
                ...r,
                id: String(r.id ?? r.radio_id ?? `radio-${index}`),
                name: r.name || r.title || 'إذاعة القرآن',
                category: categorizeRadio(r)
            }))
            .filter(r => getStreamUrls(r).length > 0);
        if (!radioData.length) {
            grid.innerHTML = '<div class="loading-state text-error">وصلت قائمة الإذاعات لكن روابط البث غير صالحة. حاول لاحقاً.</div>';
            return false;
        }
        featuredStations.forEach((fs, i) => {
            if (!radioData.some(r => (r.name || '').trim() === fs.name)) radioData.unshift({ ...fs, id: `featured-${i}`, isFeatured: true });
        });
        filteredRadioData = radioData;
        renderRadioGrid(filteredRadioData);
        setupRadioSearch();
        return true;
    }

    function renderRadioGrid(radios) {
        const grid = document.getElementById('radioGrid');
        grid.innerHTML = '';

        if (radios.length === 0) {
            grid.innerHTML = '<div class="loading-state">لا توجد نتائج</div>';
            return;
        }

        radios.forEach((r, idx) => {
            const card = document.createElement('div');
            card.className = `radio-card glass-card ${r.isFeatured ? 'radio-card--featured' : ''}`;
            card.id = `radio-card-${r.id}`;
            card.style.setProperty('--card-index', Math.min(idx, 20));

            const icon = r.isFeatured && r.countryCode ? `<span class="radio-country-badge">${r.countryCode}</span>` : (r.isFeatured ? `<svg class="radio-icon-svg" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>` : '');
            const liveTag = r.isFeatured ? '<span class="radio-live-tag">بث مباشر</span>' : '';

            card.innerHTML = `
                <div class="radio-info">
                    ${icon}
                    <div class="radio-title">${r.name || 'إذاعة القرآن'}</div>
                    ${liveTag}
                </div>
                <button class="radio-btn" aria-label="تشغيل الإذاعة">
                    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                </button>
            `;
            card.querySelector('.radio-btn').addEventListener('click', () => {
                playRadioStation(r.id, r);
            });
            grid.appendChild(card);
        });
    }

    function setupRadioSearch() {
        const searchEl = document.getElementById('radioSearch');
        if (!searchEl || searchEl.dataset.listenersReady === 'true') return;
        searchEl.dataset.listenersReady = 'true';
        let debounceTimer;

        searchEl.addEventListener('input', (e) => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                const val = normalizeArabic(e.target.value.trim());
                const activeTab = document.querySelector('[data-radio-cat].active');
                const cat = activeTab ? activeTab.dataset.radioCat : 'all';

                let filtered = radioData;
                if (cat !== 'all') {
                    filtered = filtered.filter(r => r.category === cat || (cat === 'featured' && r.isFeatured));
                }
                if (val) {
                    filtered = filtered.filter(r => normalizeArabic(r.name || '').includes(val));
                }
                renderRadioGrid(filtered);
            }, 250);
        });
    }

    /**
     * Play a radio station with robust retry logic.
     * Tries multiple stream URLs if the primary one fails.
     */
    function playRadioStation(idx, station) {
        window.isRadioMode = true;

        document.querySelectorAll('.radio-card').forEach(c => c.classList.remove('radio-card--playing'));
        const activeCard = document.getElementById(`radio-card-${idx}`);
        if (activeCard) activeCard.classList.add('radio-card--playing');

        audioEl.pause();
        // remove playing styling from surah
        if (playingIndex !== -1) {
            const oldCard = document.getElementById(`surah-card-${playingIndex}`);
            if (oldCard) oldCard.classList.remove('playing');
        }
        playingIndex = -1;

        // Get all possible stream URLs
        const streamUrls = getStreamUrls(station);
        if (!streamUrls.length) {
            document.getElementById('nowPlayingTitle').textContent = 'رابط البث غير متوفر';
            document.getElementById('nowPlayingReciter').textContent = 'اختر إذاعة أخرى';
            updatePlayBtn(false);
            return;
        }
        let currentUrlIndex = 0;
        let connectionTimeout = null;
        let hasConnected = false;

        // Show connecting state
        document.getElementById('nowPlayingTitle').textContent = station.name || station.title || 'إذاعة القرآن';
        document.getElementById('nowPlayingReciter').innerHTML = '<span class="live-indicator" style="display:inline-block;width:8px;height:8px;margin-left:6px;"></span> جاري الاتصال...';

        const pb = document.getElementById('progressBarContainer');
        if (pb) pb.style.display = 'none';

        const lc = document.querySelector('.extra-controls');
        if (lc) lc.style.opacity = '0';

        const lb = document.getElementById('playerLiveBadge');
        if (lb) lb.style.display = 'flex';

        // Hide expand hint in radio mode
        const eh = document.querySelector('.expand-hint');
        if (eh) eh.style.display = 'none';

        function tryNextUrl() {
            if (currentUrlIndex >= streamUrls.length) {
                // All URLs failed
                document.getElementById('nowPlayingTitle').textContent = 'تعذر تشغيل الإذاعة';
                document.getElementById('nowPlayingReciter').textContent = 'جرب إذاعة أخرى أو تحقق من الإنترنت';
                updatePlayBtn(false);
                return;
            }

            const url = streamUrls[currentUrlIndex];
            console.log(`[Radio] Trying URL ${currentUrlIndex + 1}/${streamUrls.length}: ${url}`);

            // Clear previous timeout
            if (connectionTimeout) clearTimeout(connectionTimeout);

            // Remove previous event listeners
            audioEl.removeEventListener('playing', onPlaying);
            audioEl.removeEventListener('error', onError);
            audioEl.removeEventListener('stalled', onStalled);

            // Set the source and try to play
            audioEl.src = url;
            audioEl.load();

            // Set connection timeout (12 seconds)
            connectionTimeout = setTimeout(() => {
                if (!hasConnected) {
                    console.warn(`[Radio] Connection timeout for: ${url}`);
                    currentUrlIndex++;
                    tryNextUrl();
                }
            }, 12000);

            // Listen for successful connection
            audioEl.addEventListener('playing', onPlaying);
            audioEl.addEventListener('error', onError);
            audioEl.addEventListener('stalled', onStalled);

            audioEl.play().catch(e => {
                console.warn(`[Radio] Play failed for: ${url}`, e.message);
                // On mobile, autoplay might be blocked — don't retry for autoplay policy
                if (e.name === 'NotAllowedError') {
                    clearTimeout(connectionTimeout);
                    hasConnected = true; // Source is valid, just needs user interaction
                    document.getElementById('nowPlayingReciter').innerHTML = '<span class="live-indicator" style="display:inline-block;width:8px;height:8px;margin-left:6px;"></span> اضغط ▶ للتشغيل';
                    updatePlayBtn(false);
                } else {
                    // Network error — try next URL
                    currentUrlIndex++;
                    tryNextUrl();
                }
            });
        }

        function onPlaying() {
            hasConnected = true;
            if (connectionTimeout) clearTimeout(connectionTimeout);
            document.getElementById('nowPlayingReciter').innerHTML = '<span class="live-indicator" style="display:inline-block;width:8px;height:8px;margin-left:6px;"></span> بث مباشر';
            updatePlayBtn(true);
            console.log('[Radio] ✓ Connected successfully');
        }

        function onError(e) {
            if (hasConnected) return; // Ignore errors after successful connection
            console.warn(`[Radio] Error on URL: ${streamUrls[currentUrlIndex]}`, audioEl.error?.message || '');
            if (connectionTimeout) clearTimeout(connectionTimeout);
            currentUrlIndex++;
            tryNextUrl();
        }

        function onStalled() {
            if (hasConnected) return;
            // Stalled usually means the stream is buffering — give it more time
            console.log('[Radio] Stream stalled, waiting...');
        }

        // Start trying URLs
        tryNextUrl();
    }

    function leaveRadioMode() {
        if (!window.isRadioMode) return;
        window.isRadioMode = false;
        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load(); // Reset the audio element
        updatePlayBtn(false);
        document.querySelectorAll('.radio-card').forEach(c => c.classList.remove('radio-card--playing'));

        const pb = document.getElementById('progressBarContainer');
        if (pb) pb.style.display = 'block';

        const lc = document.querySelector('.extra-controls');
        if (lc) lc.style.opacity = '1';

        const lb = document.getElementById('playerLiveBadge');
        if (lb) lb.style.display = 'none';

        document.getElementById('nowPlayingTitle').textContent = 'جاهز للاستماع';
        document.getElementById('nowPlayingReciter').textContent = 'اختر سورة للبدء';

        // Show expand hint again
        const eh = document.querySelector('.expand-hint');
        if (eh) eh.style.display = 'flex';
    }

    // ==========================================
    // Initialization
    // ==========================================

    // Mini Analytics
    const usageStats = safeJSONParse(localStorage.getItem('usage'), null) || {
        totalSessions: 0,
        mostUsedSection: 'home'
    };
    usageStats.totalSessions++;
    localStorage.setItem('usage', JSON.stringify(usageStats));

    // PWA installation: native install prompt where supported.
    let deferredInstallPrompt = null;
    const installButton = document.getElementById('btnInstallApp');
    const installStatus = document.getElementById('installAppStatus');

    function isAppInstalled() {
        return window.matchMedia('(display-mode: standalone)').matches ||
            window.matchMedia('(display-mode: fullscreen)').matches ||
            window.navigator.standalone === true;
    }

    function updateInstallUI(installed) {
        if (!installButton || !installStatus) return;
        if (installed) {
            installButton.disabled = true;
            installButton.textContent = 'التطبيق مثبت بالفعل';
            installStatus.textContent = 'نور القرآن مثبت على جهازك ويمكنك فتحه من الشاشة الرئيسية.';
        } else {
            installButton.disabled = false;
            installButton.textContent = 'تثبيت التطبيق';
        }
    }

    updateInstallUI(isAppInstalled());

    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        deferredInstallPrompt = event;
        if (installStatus && !isAppInstalled()) {
            installStatus.textContent = 'التطبيق جاهز للتثبيت على جهازك.';
        }
    });

    window.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        updateInstallUI(true);
    });

    installButton?.addEventListener('click', async () => {
        if (isAppInstalled()) {
            updateInstallUI(true);
            return;
        }

        if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            if (choice && choice.outcome === 'accepted') {
                if (installStatus) installStatus.textContent = 'تم قبول التثبيت. أكمل الخطوات التي تظهر على جهازك.';
            } else if (installStatus) {
                installStatus.textContent = 'لم يتم التثبيت. يمكنك المحاولة مرة أخرى لاحقاً.';
            }
            return;
        }

        const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        if (installStatus) {
            installStatus.textContent = isIOS
                ? 'على iPhone أو iPad: اضغط مشاركة في Safari ثم اختر «إضافة إلى الشاشة الرئيسية».'
                : 'إذا لم تظهر نافذة التثبيت، افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
        }
    });

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
            .then((registration) => registration.update())
            .catch((error) => console.warn('تعذر تحديث التطبيق:', error));
    }

    loadSurahs();
    loadReciters();
    renderAzkar('morning');
    renderQuotes();

    // First launch after the prayer-home update: open Prayer Times once.
    // Keep the user's selected section on later visits.
    const prayerHomeMigration = 'noor_quran_prayer_home_v1';
    if (localStorage.getItem(prayerHomeMigration) !== 'done') {
        localStorage.setItem('active_view', 'view-prayer');
        localStorage.setItem(prayerHomeMigration, 'done');
    }
    const savedView = localStorage.getItem('active_view') || 'view-prayer';
    switchView(savedView);

    // Enhanced Surah Search with debouncing + dropdown suggestions
    const surahSearchInput = document.getElementById('surahSearch');
    const surahSearchContainer = surahSearchInput?.closest('.search-box');
    let surahDropdown = null;

    if (surahSearchContainer) {
        // Create dropdown container
        surahDropdown = document.createElement('div');
        surahDropdown.className = 'search-dropdown';
        surahDropdown.id = 'surahSearchDropdown';
        surahSearchContainer.style.position = 'relative';
        surahSearchContainer.appendChild(surahDropdown);
    }

    const debouncedSurahSearch = debounce(function (val) {
        const normalizedVal = normalizeArabic(val);
        const cards = document.querySelectorAll('.surah-card');
        const matches = [];

        cards.forEach((card, idx) => {
            const nameEl = card.querySelector('.surah-titles');
            const name = nameEl ? normalizeArabic(nameEl.textContent) : '';
            const isMatch = !normalizedVal || name.includes(normalizedVal);
            card.style.display = isMatch ? 'flex' : 'none';
            if (isMatch && normalizedVal && matches.length < 8) {
                const arName = card.querySelector('.surah-name-ar')?.textContent || '';
                const enName = card.querySelector('.surah-name-en')?.textContent || '';
                const num = card.querySelector('.surah-number')?.textContent || '';
                matches.push({ arName, enName, num, idx });
            }
        });

        // Show dropdown suggestions
        if (surahDropdown) {
            if (normalizedVal && matches.length > 0 && matches.length < 20) {
                surahDropdown.innerHTML = matches.map(m =>
                    `<div class="search-dropdown-item" data-idx="${m.idx}">
                        <span class="search-dropdown-num">${m.num}</span>
                        <span class="search-dropdown-name">${m.arName}</span>
                        <span class="search-dropdown-en">${m.enName}</span>
                    </div>`
                ).join('');
                surahDropdown.style.display = 'block';

                // Handle dropdown clicks
                surahDropdown.querySelectorAll('.search-dropdown-item').forEach(item => {
                    item.addEventListener('click', () => {
                        const idx = parseInt(item.dataset.idx);
                        playSurah(idx);
                        surahSearchInput.value = '';
                        surahDropdown.style.display = 'none';
                        cards.forEach(c => c.style.display = 'flex');
                    });
                });
            } else {
                surahDropdown.style.display = 'none';
            }
        }
    }, 200);

    if (surahSearchInput) {
        surahSearchInput.addEventListener('input', (e) => debouncedSurahSearch(e.target.value));
        surahSearchInput.addEventListener('focus', (e) => { if (e.target.value) debouncedSurahSearch(e.target.value); });
        // Close dropdown on click outside
        document.addEventListener('click', (e) => {
            if (surahDropdown && !surahSearchContainer.contains(e.target)) {
                surahDropdown.style.display = 'none';
            }
        });
    }

    // Radio category tab filtering
    const radioTabs = document.querySelectorAll('[data-radio-cat]');
    radioTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            radioTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const cat = tab.dataset.radioCat;
            const searchVal = normalizeArabic(document.getElementById('radioSearch')?.value || '');
            let filtered = radioData;
            if (cat !== 'all') {
                filtered = radioData.filter(r => r.category === cat || (cat === 'featured' && r.isFeatured));
            }
            if (searchVal) {
                filtered = filtered.filter(r => normalizeArabic(r.name || '').includes(searchVal));
            }
            renderRadioGrid(filtered);
        });
    });

});
