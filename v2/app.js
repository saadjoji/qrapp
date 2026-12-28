const surahs=[
["الفاتحة","مكية",7],["البقرة","مدنية",286],["آل عمران","مدنية",200],["النساء","مدنية",176],["المائدة","مدنية",120],["الأنعام","مكية",165],["الأعراف","مكية",206],["الأنفال","مدنية",75],["التوبة","مدنية",129],["يونس","مكية",109],["هود","مكية",123],["يوسف","مكية",111],["الرعد","مدنية",43],["إبراهيم","مكية",52],["الحجر","مكية",99],["النحل","مكية",128],["الإسراء","مكية",111],["الكهف","مكية",110],["مريم","مكية",98],["طه","مكية",135],["الأنبياء","مكية",112],["الحج","مدنية",78],["المؤمنون","مكية",118],["النور","مدنية",64],["الفرقان","مكية",77],["الشعراء","مكية",227],["النمل","مكية",93],["القصص","مكية",88],["العنكبوت","مكية",69],["الروم","مكية",60],["لقمان","مكية",34],["السجدة","مكية",30],["الأحزاب","مدنية",73],["سبأ","مكية",54],["فاطر","مكية",45],["يس","مكية",83],["الصافات","مكية",182],["ص","مكية",88],["الزمر","مكية",75],["غافر","مكية",85],["فصلت","مكية",54],["الشورى","مكية",53],["الزخرف","مكية",89],["الدخان","مكية",59],["الجاثية","مكية",37],["الأحقاف","مكية",35],["محمد","مدنية",38],["الفتح","مدنية",29],["الحجرات","مدنية",18],["ق","مكية",45],["الذاريات","مكية",60],["الطور","مكية",49],["النجم","مكية",62],["القمر","مكية",55],["الرحمن","مدنية",78],["الواقعة","مكية",96],["الحديد","مدنية",29],["المجادلة","مدنية",22],["الحشر","مدنية",24],["الممتحنة","مدنية",13],["الصف","مدنية",14],["الجمعة","مدنية",11],["المنافقون","مدنية",11],["التغابن","مدنية",18],["الطلاق","مدنية",12],["التحريم","مدنية",12],["الملك","مكية",30],["القلم","مكية",52],["الحاقة","مكية",52],["المعارج","مكية",44],["نوح","مكية",28],["الجن","مكية",28],["المزمل","مكية",20],["المدثر","مكية",56],["القيامة","مكية",40],["الإنسان","مدنية",31],["المرسلات","مكية",50],["النبأ","مكية",40],["النازعات","مكية",46],["عبس","مكية",42],["التكوير","مكية",29],["الانفطار","مكية",19],["المطففين","مكية",36],["الانشقاق","مكية",25],["البروج","مكية",22],["الطارق","مكية",17],["الأعلى","مكية",19],["الغاشية","مكية",26],["الفجر","مكية",30],["البلد","مكية",20],["الشمس","مكية",15],["الليل","مكية",21],["الضحى","مكية",11],["الشرح","مكية",8],["التين","مكية",8],["العلق","مكية",19],["القدر","مكية",5],["البينة","مدنية",8],["الزلزلة","مدنية",8],["العاديات","مكية",11],["القارعة","مكية",11],["التكاثر","مكية",8],["العصر","مكية",3],["الهمزة","مكية",9],["الفيل","مكية",5],["قريش","مكية",4],["الماعون","مكية",7],["الكوثر","مكية",3],["الكافرون","مكية",6],["النصر","مدنية",3],["المسد","مكية",5],["الإخلاص","مكية",4],["الفلق","مكية",5],["الناس","مكية",6]
];
const $=id=>document.getElementById(id),num=n=>new Intl.NumberFormat('ar').format(n);
const KEYS={last:'noor-v2-last',saved:'noor-v2-saved',dark:'noor-v2-dark'};
let filter='all',currentSurah=0,currentAyah=1,quranCorpus=null,corpusPromise=null,readingObserver=null;
function read(key,fallback){try{const v=JSON.parse(localStorage.getItem(key));return v??fallback}catch{return fallback}}
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(window.__noorToast);window.__noorToast=setTimeout(()=>el.classList.remove('show'),2300)}
function resetViewScroll(){
  const reset=()=>window.scrollTo(0,0);
  reset();
  requestAnimationFrame(reset);
}
function showView(id){
  const views=[...document.querySelectorAll('.view')];
  views.forEach(view=>{
    const active=view.id===id;
    view.classList.toggle('active',active);
    view.hidden=!active;
    view.setAttribute('aria-hidden',String(!active));
  });
  document.querySelectorAll('.nav-item').forEach(button=>
    button.classList.toggle('selected',
      button.dataset.view===id||((id==='readerView'||id==='selfReviewView')&&button.dataset.view==='homeView'))
  );
  resetViewScroll(document.getElementById(id));
  if(id==='savedView')renderSaved();
  if(id==='settingsView')syncThemeSwitch();
  if(id==='upcomingPrayerView')loadUpcomingPrayerDays();
}
function normalizeArabicSearch(value){return String(value||'').normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ؤ/g,'و').replace(/[ئى]/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim()}
function normalizeSearchDigits(value){return String(value||'').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))}
function renderSurahs(){const list=$('surahList'),q=normalizeArabicSearch($('searchInput').value),numberQuery=normalizeSearchDigits(q);list.replaceChildren();surahs.forEach((s,i)=>{if((filter==='all'||(filter==='meccan'?s[1]==='مكية':s[1]==='مدنية'))&&(!q||normalizeArabicSearch(s[0]).includes(q)||(numberQuery&&String(i+1)===numberQuery))){const b=document.createElement('button');b.className='surah-item';b.type='button';const n=document.createElement('span');n.className='surah-num';n.textContent=num(i+1);const c=document.createElement('span');c.className='surah-copy';const name=document.createElement('b');name.textContent=s[0];const meta=document.createElement('small');meta.textContent=s[1]+' · '+num(s[2])+' آية';c.append(name,meta);const ornament=document.createElement('span');ornament.className='surah-ar';ornament.textContent='۞';b.append(n,c,ornament);b.addEventListener('click',()=>openSurah(i));list.append(b)}});if(!list.children.length){const p=document.createElement('p');p.className='empty-hint';p.textContent='لم نعثر على سورة بهذا الاسم أو الرقم.';list.append(p)}}
function updateLast(){const last=read(KEYS.last,null);if(last&&surahs[last.index]){$('lastSurah').textContent='سورة '+surahs[last.index][0];$('lastMeta').textContent='آخر موضع محفوظ · الآية '+num(last.ayah||1);$('progressBar').style.width=Math.min(100,((last.ayah||1)/surahs[last.index][2])*100)+'%'}else{$('lastSurah').textContent='سورة الفاتحة';$('lastMeta').textContent='لم تبدأ القراءة بعد';$('progressBar').style.width='0%'}}
function validateCorpus(data){
 const m=data&&data.meta;
 if(!m||m.riwayah!=='warsh'||m.tariq!=='azraq'||m.scriptStyle!=='mashriqi'||m.reviewStatus!=='approved'||!m.source||!m.reviewer)throw new Error('بيانات المصحف لا تحمل اعتماداً ومعلومات مصدر كاملة.');
 if(!Array.isArray(data.surahs)||data.surahs.length!==114)throw new Error('عدد السور في ملف المصحف غير صحيح.');
 for(let i=0;i<114;i++){const s=data.surahs[i];if(!s||s.number!==i+1||!Array.isArray(s.ayahs)||s.ayahs.length!==surahs[i][2])throw new Error('بيانات سورة '+(i+1)+' غير مكتملة أو لا تطابق عدد آياتها.');for(let a=0;a<s.ayahs.length;a++){if(s.ayahs[a].number!==a+1||typeof s.ayahs[a].text!=='string'||!s.ayahs[a].text.trim())throw new Error('نص آيات سورة '+(i+1)+' غير مكتمل.')}}return data;
}
async function loadQuranCorpus(){
 if(quranCorpus)return quranCorpus;if(corpusPromise)return corpusPromise;
 corpusPromise=fetch('./data/warsh-mashriqi.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('ملف المصحف المراجع غير موجود بعد.');return r.json()}).then(validateCorpus).then(data=>(quranCorpus=data,data)).catch(err=>{corpusPromise=null;throw err});return corpusPromise;
}
function renderReader(){
 const s=quranCorpus.surahs[currentSurah],box=$('readerVerses');if(readingObserver){readingObserver.disconnect();readingObserver=null}box.replaceChildren();
 s.ayahs.forEach(ayah=>{const article=document.createElement('article');article.className='ayah-card';article.id='ayah-'+(currentSurah+1)+'-'+ayah.number;article.dataset.ayah=String(ayah.number);const p=document.createElement('p');p.className='ayah-text';p.textContent=ayah.text;const foot=document.createElement('div');foot.className='ayah-foot';const marker=document.createElement('button');marker.className='ayah-marker';marker.type='button';marker.textContent='۞ '+num(ayah.number);marker.title='حفظ موضع القراءة عند هذه الآية';marker.addEventListener('click',()=>{currentAyah=ayah.number;savePosition()});const copy=document.createElement('button');copy.className='ayah-copy';copy.type='button';copy.textContent='نسخ';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(ayah.text);toast('تم نسخ الآية')}catch{toast('النسخ غير متاح في هذا المتصفح')}});foot.append(marker,copy);article.append(p,foot);box.append(article)});
 $('readerNotice').hidden=true;box.hidden=false;
 if('IntersectionObserver' in window){readingObserver=new IntersectionObserver(entries=>{const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio);if(!visible.length)return;const next=Number(visible[0].target.dataset.ayah);if(Number.isInteger(next)&&next>0&&next!==currentAyah){currentAyah=next;localStorage.setItem(KEYS.last,JSON.stringify({index:currentSurah,ayah:currentAyah}));updateLast()}},{root:null,rootMargin:'-28% 0px -58% 0px',threshold:[0,.25,.5,.75,1]});box.querySelectorAll('.ayah-card').forEach(article=>readingObserver.observe(article))}
}
function setupReaderNavigation(){
 const select=$('surahJump');
 if(!select)return;
 if(select.options.length===1)surahs.forEach((s,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=num(i+1)+' — '+s[0];select.append(option)});
 $('prevSurah').addEventListener('click',()=>{if(currentSurah>0)openSurah(currentSurah-1)});
 $('nextSurah').addEventListener('click',()=>{if(currentSurah<113)openSurah(currentSurah+1)});
 select.addEventListener('change',()=>{if(select.value!=='')openSurah(Number(select.value))});
}
function syncReaderNavigation(){
 $('surahJump').value=String(currentSurah);
 $('prevSurah').disabled=currentSurah===0;
 $('nextSurah').disabled=currentSurah===113;
}
setupReaderNavigation();
async function openSurah(i){
 currentSurah=i;const last=read(KEYS.last,null);currentAyah=last&&last.index===i?Math.max(1,Math.min(last.ayah||1,surahs[i][2])):1;
 $('readerSurah').textContent='سورة '+surahs[i][0];$('readerMeta').textContent=surahs[i][1]+' · '+num(surahs[i][2])+' آيات';syncReaderNavigation();
 $('bookmarkSurah').textContent=read(KEYS.saved,[]).includes(i)?'★ في المحفوظات':'☆ أضف للمحفوظات';
 $('readerVerses').hidden=true;$('readerVerses').replaceChildren();$('readerNotice').hidden=false;showView('readerView');
 try{await loadQuranCorpus();const targetAyah=currentAyah;renderReader();if(targetAyah>1)setTimeout(()=>document.getElementById('ayah-'+(i+1)+'-'+targetAyah)?.scrollIntoView({behavior:'smooth',block:'center'}),100)}
 catch(error){$('readerNotice').hidden=false;$('readerNotice').querySelector('h2').textContent='النص القرآني لم يُعتمد بعد';$('readerNotice').querySelector('p').textContent=error.message+' لن نعرض نصاً غير موثوق.'}
}
function savePosition(){localStorage.setItem(KEYS.last,JSON.stringify({index:currentSurah,ayah:currentAyah}));updateLast();toast('تم حفظ موضعك عند الآية '+num(currentAyah))}
function renderSaved(){const saved=read(KEYS.saved,[]).filter(i=>Number.isInteger(i)&&surahs[i]);const list=$('savedList');list.replaceChildren();$('savedEmpty').hidden=saved.length>0;saved.forEach(i=>{const row=document.createElement('div');row.className='saved-card';const open=document.createElement('button');open.className='saved-open';open.innerHTML='<b></b><small></small>';open.querySelector('b').textContent='سورة '+surahs[i][0];open.querySelector('small').textContent=surahs[i][1]+' · '+num(surahs[i][2])+' آية';open.addEventListener('click',()=>openSurah(i));const remove=document.createElement('button');remove.className='remove-save';remove.textContent='إزالة';remove.addEventListener('click',()=>{const next=read(KEYS.saved,[]).filter(x=>x!==i);localStorage.setItem(KEYS.saved,JSON.stringify(next));renderSaved();if(currentSurah===i)$('bookmarkSurah').textContent='☆ أضف للمحفوظات';toast('تمت إزالة السورة من المحفوظات')});row.append(open,remove);list.append(row)})}
function toggleSaved(){let saved=read(KEYS.saved,[]);if(saved.includes(currentSurah)){saved=saved.filter(i=>i!==currentSurah);toast('أزيلت السورة من المحفوظات')}else{saved.push(currentSurah);toast('أضيفت السورة إلى المحفوظات')}localStorage.setItem(KEYS.saved,JSON.stringify(saved));$('bookmarkSurah').textContent=saved.includes(currentSurah)?'★ في المحفوظات':'☆ أضف للمحفوظات'}
function setTheme(dark){document.body.classList.toggle('dark',dark);localStorage.setItem(KEYS.dark,dark?'1':'0');$('themeBtn').textContent=dark?'☀':'☾';syncThemeSwitch()}
function syncThemeSwitch(){const on=document.body.classList.contains('dark');$('themeSwitch').setAttribute('aria-checked',String(on))}
$('searchInput').addEventListener('input',renderSurahs);
document.querySelectorAll('.filter').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));filter=b.dataset.filter;renderSurahs()}));
$('themeBtn').addEventListener('click',()=>setTheme(!document.body.classList.contains('dark')));$('themeSwitch').addEventListener('click',()=>setTheme(!document.body.classList.contains('dark')));
$('settingsTop').addEventListener('click',()=>showView('settingsView'));$('brandHome').addEventListener('click',e=>{e.preventDefault();showView('homeView')});
$('continueBtn').addEventListener('click',()=>{const last=read(KEYS.last,{index:0});openSurah(surahs[last.index]?last.index:0)});
$('savePosition').addEventListener('click',savePosition);$('bookmarkSurah').addEventListener('click',toggleSaved);
$('copyAyah').addEventListener('click',async()=>{const t='أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ — سورة الرعد: ٢٨';try{await navigator.clipboard.writeText(t);toast('تم نسخ النص')}catch{toast('النسخ غير متاح في هذا المتصفح')}});

// Daily self-review: all entries remain in this browser's local storage.
const SELF_REVIEW_KEY='noor-v2-self-review-v1';
const SELF_REVIEW_LABELS={prayer:'المحافظة على الصلاة',quran:'ورد القرآن',dhikr:'ذكر الله',kindness:'الإحسان إلى الناس',rights:'مراجعة حقوق الآخرين'};
function selfReviewDateKey(date=new Date()){
 const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),d=String(date.getDate()).padStart(2,'0');
 return y+'-'+m+'-'+d;
}
function readSelfReviews(){try{const value=JSON.parse(localStorage.getItem(SELF_REVIEW_KEY)||'{}');return value&&typeof value==='object'?value:{}}catch{return {}}}
function renderSelfReview(){
 const today=selfReviewDateKey(),records=readSelfReviews(),entry=records[today]||{};
 $('selfReviewDate').textContent=new Intl.DateTimeFormat('ar-DZ',{weekday:'long',year:'numeric',month:'long',day:'numeric'}).format(new Date());
 document.querySelectorAll('[data-review-check]').forEach(input=>{input.checked=Boolean(entry.checks&&entry.checks[input.dataset.reviewCheck]);});
 $('selfReviewReflection').value=entry.reflection||'';
 $('selfReviewPromise').value=entry.promise||'';
 $('selfReviewStatus').textContent=entry.savedAt?'لديك مراجعة محفوظة لهذا اليوم، ويمكنك تعديلها.':'';
 const history=$('selfReviewHistory');history.replaceChildren();
 const days=Object.keys(records).filter(day=>day!==today).sort().reverse().slice(0,14);
 if(!days.length){const empty=document.createElement('p');empty.className='self-review-history-empty';empty.textContent='ستظهر مراجعاتك السابقة هنا بعد حفظ أول يوم.';history.append(empty);return;}
 days.forEach(day=>{
  const item=records[day]||{},card=document.createElement('article');card.className='self-review-history-item';
  const date=document.createElement('b');const parts=day.split('-').map(Number);date.textContent=new Intl.DateTimeFormat('ar-DZ',{year:'numeric',month:'long',day:'numeric'}).format(new Date(parts[0],parts[1]-1,parts[2]));
  const promise=document.createElement('p');promise.textContent=item.promise?'وعد الغد: '+item.promise:'لم يُسجّل وعد للغد.';
  const reflection=document.createElement('small');reflection.textContent=item.reflection?'توجد خاطرة محفوظة لهذا اليوم.':'لا توجد خاطرة مكتوبة.';
  card.append(date,promise,reflection);history.append(card);
 });
}
function saveSelfReview(){
 const checks={};document.querySelectorAll('[data-review-check]').forEach(input=>checks[input.dataset.reviewCheck]=input.checked);
 const records=readSelfReviews(),today=selfReviewDateKey();
 records[today]={checks,reflection:$('selfReviewReflection').value.trim(),promise:$('selfReviewPromise').value.trim(),savedAt:new Date().toISOString()};
 try{localStorage.setItem(SELF_REVIEW_KEY,JSON.stringify(records));$('selfReviewStatus').textContent='حُفظت مراجعة اليوم على جهازك.';renderSelfReview();toast('تم حفظ مراجعة اليوم');}
 catch(error){console.error('[Noor Quran] Self-review save failed:',error);$('selfReviewStatus').textContent='تعذر الحفظ. قد تكون مساحة التخزين ممتلئة.';}
}
$('openSelfReview').addEventListener('click',()=>{renderSelfReview();showView('selfReviewView')});
$('saveSelfReview').addEventListener('click',saveSelfReview);
document.querySelectorAll('[data-review-check]').forEach(input=>input.addEventListener('change',updateSelfReviewProgress));
document.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',()=>showView('homeView')));document.querySelectorAll('[data-go-home]').forEach(b=>b.addEventListener('click',()=>{showView('moreView');$('surahSection')?.scrollIntoView({behavior:'smooth'})}));

$('resetProgress').addEventListener('click',()=>{if(!confirm('هل تريد مسح موضع القراءة وجميع المحفوظات من هذا الجهاز؟'))return;localStorage.removeItem(KEYS.last);localStorage.removeItem(KEYS.saved);updateLast();renderSaved();toast('تم مسح بيانات القراءة والمحفوظات')});
if(localStorage.getItem(KEYS.dark)==='1')document.body.classList.add('dark');$('themeBtn').textContent=document.body.classList.contains('dark')?'☀':'☾';updateLast();renderSurahs();syncThemeSwitch();


// PWA installation: keep the button visible in browsers that may install from their menu.
let deferredInstallPrompt = null;
const installButton = $('installBtn');
const isStandaloneApp = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;
const isIOSDevice = /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
  (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

function syncInstallButton() {
  if (!installButton) return;
  // Do not hide the in-page button just because beforeinstallprompt has not fired.
  installButton.hidden = isStandaloneApp();
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  syncInstallButton();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  syncInstallButton();
  toast('تم تثبيت نور القرآن بنجاح');
});

if (installButton) {
  installButton.addEventListener('click', async () => {
    if (isStandaloneApp()) {
      syncInstallButton();
      return;
    }
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      syncInstallButton();
      if (choice && choice.outcome === 'accepted') toast('بدأ تثبيت نور القرآن');
      return;
    }
    if (isIOSDevice) {
      alert('لتثبيت نور القرآن على iPhone أو iPad:\n1. افتح الصفحة في Safari.\n2. اضغط زر المشاركة.\n3. اختر «إضافة إلى الشاشة الرئيسية».\n4. اضغط «إضافة».');
    } else if (!window.isSecureContext) {
      alert('لتثبيت نور القرآن، افتح الموقع من رابط آمن يبدأ بـ https://.');
    } else {
      alert('التثبيت المباشر غير متاح من هذا المتصفح حالياً. افتح قائمة المتصفح (⋮) واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».');
    }
  });
}
syncInstallButton();
(function(){
  try {
    const displayMode = window.matchMedia('(display-mode: standalone)');
    if (displayMode) {
      if (typeof displayMode.addEventListener === 'function') displayMode.addEventListener('change', syncInstallButton);
      else if (typeof displayMode.addListener === 'function') displayMode.addListener(syncInstallButton);
    }
  } catch (error) { console.warn('[Noor Quran] Display mode listener unavailable:', error); }
})();


// Location-aware prayer times and in-app Adhan.
const PRAYER_KEYS = {
  location: 'noor-v2-location',
  adhan: 'noor-v2-adhan-enabled',
  lastAlert: 'noor-v2-last-adhan-alert',
  times: 'noor-v2-prayer-times-cache'
};
const prayerNames = [
  ['الفجر','Fajr'],['الشروق','Sunrise'],['الظهر','Dhuhr'],
  ['العصر','Asr'],['المغرب','Maghrib'],['العشاء','Isha']
];
const prayerIcons = {
  Fajr:'🌙', Sunrise:'🌅', Dhuhr:'☀️',
  Asr:'🌤️', Maghrib:'🌇', Isha:'🌌'
};
function createPrayerIcon(key){
  const drawings={
    Fajr:'<path d="M19.5 15.5A8 8 0 0 1 8.5 4.5 8.5 8.5 0 1 0 19.5 15.5Z"/><path d="M17 3v3M15.5 4.5h3M21 8v2M20 9h2"/>',
    Sunrise:'<path d="M3 18h18M5 21h14M5 18a7 7 0 0 1 14 0"/><path d="M12 2v4M4.9 7l2.8 2M19.1 7l-2.8 2M3 13h3M18 13h3"/>',
    Dhuhr:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12M2 12h3m14 0h3M4.93 19.07l2.12-2.12m9.9-9.9 2.12-2.12"/>',
    Asr:'<path d="M7 16a5 5 0 0 1 9.6-1.8A4 4 0 1 1 18 22H7a3 3 0 0 1 0-6Z"/><path d="M12 2v3M4.9 5l2.1 2M19.1 5 17 7"/>',
    Maghrib:'<path d="M3 18h18M5 21h14M5 18a7 7 0 0 1 14 0"/><path d="M12 2v4M4.9 7l2.8 2M19.1 7l-2.8 2"/><path d="M3 13h3M18 13h3"/>',
    Isha:'<path d="M19.5 15.5A8 8 0 0 1 8.5 4.5 8.5 8.5 0 1 0 19.5 15.5Z"/><path d="M17 3v3M15.5 4.5h3M21 8v2M20 9h2M5 5v2M4 6h2"/>'
  };
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('width','24');svg.setAttribute('height','24');
  svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');
  svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linecap','round');
  svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
  svg.setAttribute('focusable','false');svg.innerHTML=drawings[key]||drawings.Dhuhr;
  return svg;
}
let prayerData = null;
let prayerTimer = null;
let prayerBusy = false;
let prayerLoadedDate = null;
const prayerAudio = $('adhanAudio');
const PRAYER_AUDIO_CHOICES = [
  {id:'ahmad',name:'أحمد النفيس',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_ahmad_nafees.mp3'},
  {id:'hafiz',name:'حافظ مصطفى أوزجان',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_mustafa_ozcan.mp3'},
  {id:'mishary',name:'مشاري راشد العفاسي',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_alafasy_standard.mp3'},
  {id:'mansour',name:'منصور الزهراني',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_mansour_zahrani.mp3'}
];
const PRAYER_AUDIO_KEY = 'noor-v2-adhan-voice';
const ADHAN_OFFLINE_CACHE='noor-adhan-audio-v1';
let adhanObjectUrl=null;
function setAdhanOfflineStatus(message){
  const el=$('adhanOfflineStatus');
  if(el) el.textContent=message;
}
async function applyAdhanAudioSource(choice){
  if(!prayerAudio) return;
  try{
    const cache=await caches.open(ADHAN_OFFLINE_CACHE);
    const cached=await cache.match(choice.url);
    if(cached){
      const blob=await cached.blob();
      if(adhanObjectUrl) URL.revokeObjectURL(adhanObjectUrl);
      adhanObjectUrl=URL.createObjectURL(blob);
      prayerAudio.src=adhanObjectUrl;
      prayerAudio.load();
      setAdhanOfflineStatus('صوت '+choice.name+' محفوظ ويعمل دون إنترنت');
      return;
    }
  }catch(error){ console.warn('[Noor Quran] Offline audio cache unavailable:',error); }
  if(prayerAudio.getAttribute('src')!==choice.url){
    prayerAudio.src=choice.url;
    prayerAudio.load();
  }
  setAdhanOfflineStatus(navigator.onLine ? 'يمكنك تحميل الصوت لاستخدامه دون إنترنت' : 'هذا الصوت غير محفوظ؛ اتصل بالإنترنت وحمّله');
}
const adhanDownloadsInProgress=new Set();
async function downloadSelectedAdhan(choiceOverride=null,silent=false){
  const choice=choiceOverride || PRAYER_AUDIO_CHOICES.find(item=>item.id===$('adhanVoiceSelect').value) || PRAYER_AUDIO_CHOICES.find(item=>item.id===(localStorage.getItem(PRAYER_AUDIO_KEY)||'mansour'));
  if(adhanDownloadsInProgress.has(choice.id)) return false;
  if(!navigator.onLine){setAdhanOfflineStatus('يلزم الاتصال بالإنترنت لتحميل الأذان لأول مرة.');return false;}
  try{
    const cache=await caches.open(ADHAN_OFFLINE_CACHE);
    if(await cache.match(choice.url)){
      setAdhanOfflineStatus('أذان '+choice.name+' محفوظ ويعمل دون إنترنت');
      return true;
    }
    adhanDownloadsInProgress.add(choice.id);
    const button=$('downloadAdhanOffline');
    if(button && !silent){button.disabled=true;button.textContent='جارٍ التحميل…';}
    setAdhanOfflineStatus('جارٍ تحميل أذان '+choice.name+' تلقائياً وحفظه على الهاتف…');
    const response=await fetch(choice.url,{mode:'cors',cache:'force-cache'});
    if(!response.ok) throw new Error('HTTP '+response.status);
    const blob=await response.blob();
    if(!blob.size) throw new Error('Empty audio');
    await cache.put(choice.url,new Response(blob,{headers:{'Content-Type':response.headers.get('Content-Type')||'audio/mpeg'}}));
    if(choice.id===(localStorage.getItem(PRAYER_AUDIO_KEY)||'mansour')) await applyAdhanAudioSource(choice);
    setAdhanOfflineStatus('تم حفظ أذان '+choice.name+' تلقائياً على هذا الهاتف. سيعمل دون إنترنت.');
    if(!silent) toast('تم تحميل الأذان للعمل دون إنترنت');
    return true;
  }catch(error){
    console.error('[Noor Quran] Adhan download failed:',error);
    setAdhanOfflineStatus('تعذر تحميل الأذان تلقائياً؛ سنعاود المحاولة عند توفر الاتصال.');
    if(!silent) toast('تعذر تحميل الأذان');
    return false;
  }finally{
    adhanDownloadsInProgress.delete(choice.id);
    const button=$('downloadAdhanOffline');
    if(button && !silent){button.disabled=false;button.textContent='تحميل';}
  }
}
function setAdhanVoice(id, save=true, autoDownload=true){
  const choice=PRAYER_AUDIO_CHOICES.find(item=>item.id===id) || PRAYER_AUDIO_CHOICES.find(item=>item.id==='mansour');
  if(!prayerAudio) return choice;
  const select=$('adhanVoiceSelect');
  if(select) select.value=choice.id;
  const description=$('adhanVoiceDescription');
  if(description) description.textContent=choice.name;
  if(save) localStorage.setItem(PRAYER_AUDIO_KEY,choice.id);
  applyAdhanAudioSource(choice);
  if(autoDownload && navigator.onLine) downloadSelectedAdhan(choice,true);
  return choice;
}
setAdhanVoice(localStorage.getItem(PRAYER_AUDIO_KEY) || 'mansour',false);

function savedLocation(){ return read(PRAYER_KEYS.location, null); }
function setPrayerStatus(message){ if($('prayerStatus')) $('prayerStatus').textContent = message; }
function prayerDateString(date){
  return String(date.getDate()).padStart(2,'0')+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+date.getFullYear();
}
function prayerTimeText(value, timezone){
  const d = new Date(value);
  if(Number.isNaN(d.getTime())) return '--:--';
  try { return new Intl.DateTimeFormat('ar-DZ',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:timezone}).format(d); }
  catch { return new Intl.DateTimeFormat('ar-DZ',{hour:'2-digit',minute:'2-digit',hour12:false}).format(d); }
}
const UPCOMING_PRAYER_CACHE_PREFIX='noor-v2-prayer-calendar-';
const upcomingPrayerNames=[['الفجر','Fajr'],['الشروق','Sunrise'],['الظهر','Dhuhr'],['العصر','Asr'],['المغرب','Maghrib'],['العشاء','Isha']];
function upcomingCalendarKey(location,year,month){
  return UPCOMING_PRAYER_CACHE_PREFIX+
    Number(location.lat).toFixed(3)+'_'+Number(location.lon).toFixed(3)+'_'+year+'_'+String(month).padStart(2,'0');
}
async function getPrayerMonth(location,year,month){
  const key=upcomingCalendarKey(location,year,month);
  const cached=read(key,null);
  const params=new URLSearchParams({
    latitude:String(location.lat),
    longitude:String(location.lon),
    iso8601:'false'
  });
  if(location.countryCode==='DZ') params.set('method','19');
  const response=await fetch('https://api.aladhan.com/v1/calendar/'+year+'/'+month+'?'+params.toString());
  if(!response.ok) throw new Error('تعذر تحميل تقويم مواقيت الصلاة.');
  const payload=await response.json();
  if(payload.code!==200 || !Array.isArray(payload.data)) throw new Error('بيانات تقويم الصلاة غير مكتملة.');
  const freshRecord={days:payload.data,timezone:(payload.data[0]&&payload.data[0].meta&&payload.data[0].meta.timezone)||cached&&cached.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone,savedAt:cached && cached.savedAt ? cached.savedAt : Date.now(),refreshedAt:Date.now()};
  localStorage.setItem(key,JSON.stringify(freshRecord));
  return payload.data;
}

// Native Android alarms continue working when the WebView is backgrounded or closed.
let nativePrayerSyncBusy=false;
function zonedPrayerTimestamp(year,month,day,hour,minute,timeZone){
  const target=Date.UTC(year,month-1,day,hour,minute,0);
  let guess=target;
  for(let i=0;i<4;i++){
    const parts=new Intl.DateTimeFormat('en-GB',{
      timeZone,year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
    }).formatToParts(new Date(guess));
    const values={};
    parts.forEach(part=>{if(part.type!=='literal')values[part.type]=Number(part.value);});
    const represented=Date.UTC(values.year,values.month-1,values.day,values.hour,values.minute,values.second);
    const correction=target-represented;
    guess+=correction;
    if(correction===0)break;
  }
  return guess;
}
function prayerDateParts(timeZone){
  const parts=new Intl.DateTimeFormat('en-GB',{
    timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(new Date());
  const values={};
  parts.forEach(part=>{if(part.type!=='literal')values[part.type]=Number(part.value);});
  return values;
}
async function syncNativePrayerSchedule(){
  const bridge=window.NoorAndroid;
  if(!bridge || typeof bridge.schedulePrayerAlarms!=='function' || nativePrayerSyncBusy)return;
  nativePrayerSyncBusy=true;
  try{
    if(localStorage.getItem(PRAYER_KEYS.adhan)!=='1'){
      bridge.schedulePrayerAlarms('[]');
      return;
    }
    const location=savedLocation();
    if(!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lon)))return;
    const fallbackZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Africa/Algiers';
    const nowParts=prayerDateParts(fallbackZone);
    const monthSet=new Map();
    for(let offset=0;offset<30;offset++){
      const date=new Date(Date.UTC(nowParts.year,nowParts.month-1,nowParts.day+offset));
      const year=date.getUTCFullYear(),month=date.getUTCMonth()+1;
      monthSet.set(year+'-'+month,{year,month});
    }
    const dayMap=new Map();
    let timeZone=fallbackZone;
    for(const monthInfo of monthSet.values()){
      const key=upcomingCalendarKey(location,monthInfo.year,monthInfo.month);
      let record=read(key,null);
      let days=record&&Array.isArray(record.days)?record.days:null;
      try{
        days=await getPrayerMonth(location,monthInfo.year,monthInfo.month);
        record=read(key,null);
      }catch(error){
        if(!days)continue;
      }
      if(record&&record.timezone)timeZone=record.timezone;
      (days||[]).forEach(entry=>{
        const raw=entry.date&&entry.date.gregorian&&entry.date.gregorian.date;
        if(!raw||!entry.timings)return;
        const [day,month,year]=raw.split('-').map(Number);
        if(day&&month&&year)dayMap.set(year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0'),entry);
      });
    }
    const today=prayerDateParts(timeZone);
    const items=[];
    const prayers=[['Fajr','الفجر'],['Dhuhr','الظهر'],['Asr','العصر'],['Maghrib','المغرب'],['Isha','العشاء']];
    for(let offset=0;offset<30;offset++){
      const date=new Date(Date.UTC(today.year,today.month-1,today.day+offset));
      const year=date.getUTCFullYear(),month=date.getUTCMonth()+1,day=date.getUTCDate();
      const entry=dayMap.get(year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0'));
      if(!entry)continue;
      for(const [id,name] of prayers){
        const match=String(entry.timings[id]||'').match(/^(\\d{1,2}):(\\d{2})/);
        if(!match)continue;
        const timestamp=zonedPrayerTimestamp(year,month,day,Number(match[1]),Number(match[2]),timeZone);
        if(timestamp>Date.now()+5000)items.push({timestamp,prayerId:id,prayerName:name});
      }
    }
    bridge.schedulePrayerAlarms(JSON.stringify(items));
    console.info('[Noor Quran] Native prayer alarms scheduled:',items.length);
  }catch(error){
    console.warn('[Noor Quran] Native prayer alarm sync failed:',error);
  }finally{
    nativePrayerSyncBusy=false;
  }
}
let upcomingCalendarCursor=new Date(new Date().getFullYear(),new Date().getMonth(),1);
let upcomingSelectedDate=new Date();
let upcomingCalendarMonthData=[];
function upcomingDateKey(date){
  return date.getFullYear()+"-"+(date.getMonth()+1)+"-"+date.getDate();
}
function upcomingDateLabel(date){
  return new Intl.DateTimeFormat('ar-DZ',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(date);
}
function upcomingMonthLabel(date){
  return new Intl.DateTimeFormat('ar-DZ',{month:'long',year:'numeric'}).format(date);
}
function findUpcomingDay(data,date){
  const key=upcomingDateKey(date);
  for(const item of data){
    const raw=item.date&&item.date.gregorian&&item.date.gregorian.date;
    if(!raw) continue;
    const [d,m,y]=raw.split('-').map(Number);
    if(y+'-'+m+'-'+d===key) return item;
  }
  return null;
}
function renderUpcomingSelectedDay(item,date){
  $('upcomingSelectedDate').textContent=upcomingDateLabel(date);
  const times=$('upcomingSelectedTimes');
  times.replaceChildren();
  if(!item){
    const note=document.createElement('div');
    note.className='upcoming-prayer-empty';
    note.textContent='لا توجد بيانات لهذا اليوم حالياً.';
    times.append(note);
    return;
  }
  upcomingPrayerNames.forEach(([name,key])=>{
    const cell=document.createElement('div');
    const icon=document.createElement('span');
    icon.className='prayer-time-icon';
    icon.setAttribute('aria-hidden','true');
    icon.append(createPrayerIcon(key));
    const label=document.createElement('small');
    label.textContent=name;
    const value=document.createElement('b');
    value.textContent=String(item.timings[key]||'--:--').split(' ')[0].slice(0,5);
    cell.append(icon,label,value);
    times.append(cell);
  });
}
function renderUpcomingCalendar(data,location){
  const grid=$('upcomingPrayerList');
  grid.replaceChildren();
  upcomingCalendarMonthData=data;
  $('upcomingMonthTitle').textContent=upcomingMonthLabel(upcomingCalendarCursor);
  const year=upcomingCalendarCursor.getFullYear(),month=upcomingCalendarCursor.getMonth();
  const firstDay=new Date(year,month,1);
  const daysInMonth=new Date(year,month+1,0).getDate();
  const offset=(firstDay.getDay()+1)%7;
  for(let i=0;i<offset;i++){
    const blank=document.createElement('span');
    blank.className='calendar-empty';
    blank.setAttribute('aria-hidden','true');
    grid.append(blank);
  }
  const today=new Date();
  for(let day=1;day<=daysInMonth;day++){
    const date=new Date(year,month,day);
    const item=findUpcomingDay(data,date);
    const button=document.createElement('button');
    button.type='button';
    button.className='calendar-day'+(upcomingDateKey(date)===upcomingDateKey(today)?' is-today':'')+(upcomingDateKey(date)===upcomingDateKey(upcomingSelectedDate)?' is-selected':'');
    button.textContent=String(day);
    button.disabled=!item;
    button.setAttribute('aria-label',upcomingDateLabel(date));
    button.addEventListener('click',()=>{
      upcomingSelectedDate=date;
      renderUpcomingCalendar(upcomingCalendarMonthData,location);
      renderUpcomingSelectedDay(item,date);
    });
    grid.append(button);
  }
  const minMonth=new Date(today.getFullYear(),today.getMonth(),1);
  const maxMonth=new Date(today.getFullYear(),today.getMonth()+12,1);
  $('upcomingPrevMonth').disabled=upcomingCalendarCursor<=minMonth;
  $('upcomingNextMonth').disabled=upcomingCalendarCursor>=maxMonth;
  renderUpcomingSelectedDay(findUpcomingDay(data,upcomingSelectedDate),upcomingSelectedDate);
  $('upcomingPrayerStatus').textContent='المواقيت حسب موقع '+([location.city,location.country].filter(Boolean).join('، ')||'جهازك')+' · الشهر محفوظ على جهازك بعد تحميله.';
}
async function loadUpcomingPrayerDays(){
  const location=savedLocation();
  const list=$('upcomingPrayerList');
  if(!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lon))){
    $('upcomingPrayerCity').textContent='لم يتم تحديد المدينة';
    $('upcomingPrayerStatus').textContent='حدد موقعك أولاً حتى نحسب المواقيت بدقة.';
    list.replaceChildren();
    const note=document.createElement('div');
    note.className='upcoming-prayer-empty';
    note.textContent='اضغط على زر تحديد الموقع لعرض أجندة مواقيت الصلاة.';
    list.append(note);
    $('upcomingSelectedDate').textContent='لم يتم تحديد الموقع';
    $('upcomingSelectedTimes').replaceChildren();
    return;
  }
  $('upcomingPrayerCity').textContent=[location.city,location.country].filter(Boolean).join('، ')||'موقعك الحالي';
  const year=upcomingCalendarCursor.getFullYear(), month=upcomingCalendarCursor.getMonth()+1;
  const key=upcomingCalendarKey(location,year,month);
  const cached=read(key,null);
  const hasCache=cached && Array.isArray(cached.days) && cached.days.length;
  if(hasCache){
    renderUpcomingCalendar(cached.days,location);
    const refreshedAt=Number(cached.refreshedAt || cached.savedAt || 0);
    if(Date.now()-refreshedAt < 6*60*60*1000) return;
    $('upcomingPrayerStatus').textContent='نعرض الأجندة المحفوظة؛ يتم التحديث في الخلفية…';
  }else{
    $('upcomingPrayerStatus').textContent='جارٍ تحميل أجندة الشهر لأول مرة…';
  }
  try{
    const data=await getPrayerMonth(location,year,month);
    if(upcomingCalendarCursor.getFullYear()===year && upcomingCalendarCursor.getMonth()+1===month){
      renderUpcomingCalendar(data,location);
      $('upcomingPrayerStatus').textContent='تم تحديث الأجندة وحفظها على جهازك.';
    }
  }catch(error){
    if(hasCache){
      $('upcomingPrayerStatus').textContent='الأجندة المحفوظة ظاهرة؛ تعذر تحديثها الآن.';
    }else{
      $('upcomingPrayerStatus').textContent=error.message||'تعذر تحميل مواقيت هذا الشهر.';
      if(!list.children.length){
        const note=document.createElement('div');
        note.className='upcoming-prayer-empty';
        note.textContent='تعذر تحميل بيانات الشهر. تحقق من الاتصال ثم أعد المحاولة.';
        list.append(note);
      }
    }
  }
}
function updatePrayerDate(){
  const target=$('prayerDate');
  if(!target)return;
  const today=new Date();
  try{
    const gregorian=new Intl.DateTimeFormat('ar-DZ',{weekday:'long',day:'numeric',month:'long'}).format(today);
    const hijri=new Intl.DateTimeFormat('ar-DZ-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric'}).format(today);
    target.textContent=gregorian+' · '+hijri;
  }catch{
    target.textContent=new Intl.DateTimeFormat('ar-DZ',{weekday:'long',day:'numeric',month:'long'}).format(today);
  }
}
updatePrayerDate();
async function reverseLocation(lat, lon){
  const coordinates='latitude='+encodeURIComponent(lat)+'&longitude='+encodeURIComponent(lon);
  // Primary provider supports browser requests and Arabic locality names.
  try{
    const response=await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?'+coordinates+'&localityLanguage=ar',{headers:{'Accept':'application/json'}});
    if(response.ok){
      const data=await response.json();
      const city=data.city||data.locality||data.principalSubdivision||'';
      const country=data.countryName||'';
      const countryCode=(data.countryCode||'').toUpperCase();
      if(city||country)return {city,country,countryCode};
    }
  }catch(error){console.warn('[Noor Quran] Primary reverse geocoder unavailable:',error);}
  // OpenStreetMap fallback.
  try{
    const url='https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat='+encodeURIComponent(lat)+'&lon='+encodeURIComponent(lon)+'&zoom=10&addressdetails=1';
    const response=await fetch(url,{headers:{'Accept':'application/json'}});
    if(response.ok){
      const data=await response.json(),a=data.address||{};
      const city=a.city||a.town||a.village||a.municipality||a.county||a.state||'';
      const country=a.country||'',countryCode=(a.country_code||'').toUpperCase();
      if(city||country)return {city,country,countryCode};
    }
  }catch(error){console.warn('[Noor Quran] OSM reverse geocoder unavailable:',error);}
  return {city:'',country:'',countryCode:''};
}
function updatePrayerLocationText(location){
  const label = [location.city,location.country].filter(Boolean).join('، ') || 'موقعك الحالي';
  $('prayerLocation').textContent = label;
  $('settingsLocation').textContent = label + ' · ' + Number(location.lat).toFixed(4) + ', ' + Number(location.lon).toFixed(4);
}
function cachedPrayerTimes(location){
  const today=new Date();
  const cached=read(PRAYER_KEYS.times,null);
  // Daily timings stay fixed for the whole local day. Do not invalidate this
  // device cache because GPS returns slightly different coordinates on reopen.
  if(cached && cached.date===today.toDateString() && cached.timings) return cached;

  // Offline fallback: build today's display timings from the previously
  // downloaded monthly prayer calendar when the daily API cache is missing.
  if(location && Number.isFinite(Number(location.lat)) && Number.isFinite(Number(location.lon))){
    const key=upcomingCalendarKey(location,today.getFullYear(),today.getMonth()+1);
    const record=read(key,null);
    const days=record&&Array.isArray(record.days)?record.days:[];
    const day=String(today.getDate()).padStart(2,'0');
    const month=String(today.getMonth()+1).padStart(2,'0');
    const year=today.getFullYear();
    const entry=days.find(item=>{
      const raw=item.date&&item.date.gregorian&&item.date.gregorian.date;
      return raw===day+'-'+month+'-'+year && item.timings;
    });
    if(entry){
      const timings={};
      for(const [label,id] of prayerNames){
        const match=String(entry.timings[id]||'').match(/^(\\d{1,2}):(\\d{2})/);
        if(!match)continue;
        const local=new Date(year,today.getMonth(),today.getDate(),Number(match[1]),Number(match[2]),0,0);
        timings[id]=local.toISOString();
      }
      if(['Fajr','Dhuhr','Asr','Maghrib','Isha'].every(id=>timings[id])){
        const fallback={timings,timezone:record.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone,method:null,date:today.toDateString(),savedAt:record.savedAt||Date.now(),refreshedAt:record.refreshedAt||record.savedAt||Date.now()};
        try{localStorage.setItem(PRAYER_KEYS.times,JSON.stringify(fallback));}catch(error){}
        return fallback;
      }
    }
  }
  return null;
}
function applyPrayerTimes(data,fromCache=false){
  prayerData={timings:data.timings,timezone:data.timezone,method:data.method};
  prayerLoadedDate=new Date().toDateString();
  renderPrayerTimes();
  const methodName=prayerData.method && prayerData.method.name ? prayerData.method.name : 'الطريقة الأقرب لموقعك';
  $('prayerMethod').textContent=methodName+' · التوقيت المحلي';
  if(fromCache) setPrayerStatus('تم عرض المواقيت المحفوظة لهذا اليوم، وسيتم تحديثها تلقائياً.');
  checkPrayerMoment();
  if(prayerTimer) clearInterval(prayerTimer);
  prayerTimer=setInterval(checkPrayerMoment,15000);
}
async function loadPrayerTimes(location){
  // If the app is already loading startup timings, wait and then fetch for the latest GPS location.
  if(prayerBusy){
    await new Promise(resolve=>{const wait=()=>prayerBusy?setTimeout(wait,150):resolve();wait();});
    return loadPrayerTimes(location);
  }
  const cached=cachedPrayerTimes(location);
  // اعرض النسخة المحفوظة فوراً، ثم حدّثها من الشبكة دون تعطيل الواجهة.
  if(cached){
    applyPrayerTimes(cached,true);
    const refreshedAt=Number(cached.refreshedAt || cached.savedAt || 0);
    if(Date.now()-refreshedAt < 30*60*1000) return;
    setPrayerStatus('نعرض المواقيت المحفوظة؛ نتحقق من وجود تحديث في الخلفية…');
  }else{
    setPrayerStatus('جارٍ تحميل مواقيت اليوم لأول مرة…');
  }
  prayerBusy = true;
  try {
    const date = prayerDateString(new Date());
    const params = new URLSearchParams({
      latitude:String(location.lat),
      longitude:String(location.lon),
      iso8601:'true'
    });
    // Use Algeria's official preset when reverse geocoding identifies DZ.
    // Else leave method unset so AlAdhan selects the nearest local authority.
    if(location.countryCode === 'DZ') params.set('method','19');
    const response = await fetch('https://api.aladhan.com/v1/timings/'+date+'?'+params.toString(), {cache:'no-store'});
    if(!response.ok) throw new Error('تعذر جلب مواقيت الصلاة حالياً.');
    const payload = await response.json();
    if(payload.code !== 200 || !payload.data || !payload.data.timings) throw new Error('استجابة مواقيت الصلاة غير مكتملة.');
    const data = payload.data;
    const timezone = (data.meta && data.meta.timezone) || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const fresh={timings:data.timings,timezone:timezone,method:data.meta && data.meta.method};
    const cacheRecord={...fresh,date:new Date().toDateString(),location:{lat:Number(location.lat),lon:Number(location.lon)},savedAt:cached ? cached.savedAt : Date.now(),refreshedAt:Date.now()};
    localStorage.setItem(PRAYER_KEYS.times,JSON.stringify(cacheRecord));
    // Verify that the browser really persisted the daily timings before reporting success.
    const savedCheck=read(PRAYER_KEYS.times,null);
    if(!savedCheck || savedCheck.date!==cacheRecord.date || !savedCheck.timings) throw new Error('المتصفح لم يسمح بحفظ المواقيت على الجهاز. تحقق من إعدادات التخزين أو الوضع الخاص.');
    applyPrayerTimes(fresh,false);
    setPrayerStatus(cached ? 'تم تحديث المواقيت في الخلفية وحفظ آخر نسخة على جهازك.' : 'تم تحميل مواقيت اليوم وحفظها على جهازك.');
  } catch(error) {
    if(cached){
      applyPrayerTimes(cached,true);
      setPrayerStatus('نعرض المواقيت المحفوظة؛ تعذر تحديثها الآن وسنعيد المحاولة لاحقاً.');
    }else{
      setPrayerStatus(error.message || 'حدث خطأ أثناء حساب المواقيت.');
      $('nextPrayer').textContent = 'تعذر تحميل المواقيت';
    }
  } finally { prayerBusy = false; }
}
function renderPrayerTimes(){
  if(!prayerData) return;
  const container = $('prayerTimes');
  container.replaceChildren();
  const now = Date.now();
  const upcoming = prayerNames.filter(item => item[1] !== 'Sunrise').map(item => ({
    name:item[0], key:item[1], at:new Date(prayerData.timings[item[1]]).getTime()
  })).filter(item => Number.isFinite(item.at) && item.at > now).sort((a,b)=>a.at-b.at)[0];
  prayerNames.forEach(item => {
    const span = document.createElement('span');
    if(upcoming && upcoming.key===item[1]) span.classList.add('is-next');
    const icon = document.createElement('span');
    icon.className = 'prayer-time-icon';
    icon.setAttribute('aria-hidden','true');
    icon.append(createPrayerIcon(item[1]));
    const name = document.createElement('span');
    name.className = 'prayer-time-name';
    name.textContent = item[0];
    const time = document.createElement('b');
    time.textContent = prayerTimeText(prayerData.timings[item[1]],prayerData.timezone);
    span.append(icon,name,time);
    container.append(span);
  });
  if(upcoming){
    $('nextPrayer').textContent = upcoming.name + ' · ' + prayerTimeText(prayerData.timings[upcoming.key],prayerData.timezone);
    const remaining=Math.max(0,upcoming.at-now);
    const hours=Math.floor(remaining/3600000);
    const minutes=Math.floor((remaining%3600000)/60000);
    $('prayerCountdown').textContent=hours>0 ? `${String(hours).padStart(2,'0')} س ${String(minutes).padStart(2,'0')} د` : `${minutes} د`;
  }else{
    $('nextPrayer').textContent = 'اكتملت صلوات اليوم';
    $('prayerCountdown').textContent = 'غداً بإذن الله';
  }
}
function localPrayerDay(date){
  const parts = new Intl.DateTimeFormat('en-CA',{
    timeZone:prayerData && prayerData.timezone ? prayerData.timezone : undefined,
    year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return values.year+'-'+values.month+'-'+values.day;
}
const prayerAlertsInProgress = new Set();
function checkPrayerMoment(){
  if(!prayerData) return;
  const now = Date.now();
  for(const item of prayerNames){
    if(item[1] === 'Sunrise') continue;
    const at = new Date(prayerData.timings[item[1]]).getTime();
    // Catch up briefly if the browser suspended the page around prayer time.
    if(!Number.isFinite(at) || now < at || now-at > 5*60*1000) continue;
    const day = localPrayerDay(new Date(at));
    const key = day + ':' + item[1];
    const alertKey = 'noor-v2-alert:' + key;
    if(localStorage.getItem(alertKey) === '1' || prayerAlertsInProgress.has(key)) continue;
    prayerAlertsInProgress.add(key);
    (async()=>{
      let delivered = false;
      try {
        const enabled = localStorage.getItem(PRAYER_KEYS.adhan) === '1';
        // Never consume the alert if the page is hidden or audio playback fails.
        if(enabled && !document.hidden) delivered = await playAdhanAtPrayer(item[0]);
        if('Notification' in window && Notification.permission === 'granted'){
          const title = 'حان وقت صلاة ' + item[0];
          const options = {body:'حيّ على الصلاة، حيّ على الفلاح',icon:'./icon.svg',tag:key};
          try {
            if(navigator.serviceWorker){
              const registration = await navigator.serviceWorker.ready;
              if(registration && registration.showNotification){
                await registration.showNotification(title,options);
                delivered = true;
              }
            } else if(!document.hidden) {
              new Notification(title,options);
              delivered = true;
            }
          } catch(error) {
            console.warn('[Noor Quran] Prayer notification failed:',error);
          }
        }
        // Save only after audio or a notification was actually delivered.
        if(delivered){
          localStorage.setItem(alertKey,'1');
          localStorage.setItem(PRAYER_KEYS.lastAlert,key);
        }
      } finally {
        prayerAlertsInProgress.delete(key);
      }
    })();
  }
  renderPrayerTimes();
}
async function playAdhanAtPrayer(name){
  if(!prayerAudio) return false;
  try {
    prayerAudio.currentTime = 0;
    await prayerAudio.play();
    toast('حان الآن وقت صلاة ' + name);
    return true;
  } catch {
    toast('حان وقت الصلاة ' + name + '؛ جرّب زر «تجربة» مرة واحدة للسماح بتشغيل الصوت.');
    return false;
  }
}
function refreshPrayerState(){
  if(!savedLocation()) return;
  if(prayerLoadedDate !== new Date().toDateString()){
    loadPrayerTimes(savedLocation());
    return;
  }
  // Re-check immediately after returning from a suspended/background tab.
  checkPrayerMoment();
}
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) refreshPrayerState(); });
// Detect local midnight even when the app stays open, then fetch and save the new day's timings.
setInterval(refreshPrayerState,60000);
window.addEventListener('focus',refreshPrayerState);
window.addEventListener('pageshow',refreshPrayerState);
window.addEventListener('online',()=>{refreshPrayerState();syncNativePrayerSchedule();});
window.addEventListener('noor-android-resumed',syncNativePrayerSchedule);

function setAdhanSwitch(enabled){
  localStorage.setItem(PRAYER_KEYS.adhan,enabled?'1':'0');
  $('adhanSwitch').setAttribute('aria-checked',String(enabled));
  if(enabled && window.NoorAndroid?.requestExactAlarmPermission){
    try{window.NoorAndroid.requestExactAlarmPermission();}catch(error){}
  }
  syncNativePrayerSchedule();
}
// Fast shared location lookup: prefer a recent cached/network-assisted fix before forcing GPS.
function getDeviceLocation(){
  return new Promise((resolve,reject)=>{
    if(!navigator.geolocation){reject({code:0});return;}
    // Try a quick network-assisted fix first; fall back to GPS if Android cannot provide it.
    navigator.geolocation.getCurrentPosition(
      resolve,
      firstError=>{
        if(firstError && firstError.code===1){reject(firstError);return;}
        navigator.geolocation.getCurrentPosition(
          resolve,
          reject,
          {enableHighAccuracy:true,timeout:30000,maximumAge:300000}
        );
      },
      {enableHighAccuracy:false,timeout:15000,maximumAge:300000}
    );
  });
}
function setLocationPermissionLabel(granted){
  const label=granted?'تم منح الإذن ✓':'⌖ تحديد موقعي';
  ['locateBtn','settingsLocate','upcomingPrayerLocate'].forEach(id=>{
    const button=$(id);
    if(button) button.textContent=label;
  });
}
async function refreshLocationPermissionLabel(){
  if(!navigator.permissions || !navigator.permissions.query) return;
  try{
    const permission=await navigator.permissions.query({name:'geolocation'});
    setLocationPermissionLabel(permission.state==='granted');
    permission.addEventListener?.('change',()=>setLocationPermissionLabel(permission.state==='granted'));
  }catch(error){}
}
function requestDeviceLocation(){
  if(!navigator.geolocation){
    setPrayerStatus('هذا المتصفح لا يدعم تحديد الموقع. افتح التطبيق عبر HTTPS.');
    return;
  }
  setPrayerStatus('نحاول تحديد موقعك عبر GPS والإنترنت…');
  getDeviceLocation().then(async position => {
    const lat=position.coords.latitude,lon=position.coords.longitude;
    const location={lat,lon,city:'',country:'',countryCode:'',accuracy:position.coords.accuracy,updatedAt:Date.now()};
    setLocationPermissionLabel(true);
    try{localStorage.setItem(PRAYER_KEYS.location,JSON.stringify(location));}catch(storageError){}
    updatePrayerLocationText(location);
    // Reverse lookup is optional: GPS coordinates are enough to calculate prayer times.
    const place=await reverseLocation(lat,lon);
    const enriched={...location,city:place.city||'',country:place.country||'',countryCode:place.countryCode||''};
    try{localStorage.setItem(PRAYER_KEYS.location,JSON.stringify(enriched));}catch(storageError){}
    updatePrayerLocationText(enriched);
    try{
      await loadPrayerTimes(enriched);
    }catch(loadError){
      console.error('[Noor Quran] Prayer times load failed after GPS success:',loadError);
      setPrayerStatus('تم تحديد موقعك، لكن تعذر تحميل مواقيت الصلاة. تحقق من الإنترنت وحاول التحديث.');
      return;
    }
    if(oneSignalInitialized && oneSignalClient && oneSignalClient.User.PushSubscription.optedIn) {
      try{await syncBackgroundPrayerPush();}catch(pushError){console.warn('[Noor Quran] Background prayer sync failed:',pushError);}
    }
    if($('upcomingPrayerView').classList.contains('active')) loadUpcomingPrayerDays();
    syncNativePrayerSchedule();
  }).catch(error => {
    console.warn('[Noor Quran] Device geolocation failed:',error);
    const messages={
      1:'إذن الموقع مرفوض. اسمح للموقع من إعدادات المتصفح.',
      2:'الهاتف لم يستطع تحديد الموقع. شغّل GPS وخدمات الموقع ثم حاول مجدداً.',
      3:'تحديد الموقع أخذ وقتاً طويلاً. شغّل GPS وحاول قرب نافذة أو في مكان مفتوح.',
      0:'المتصفح لا يدعم تحديد الموقع أو أن الاتصال ليس آمناً (HTTPS).'
    };
    if(error.code===1)setLocationPermissionLabel(false);
    setPrayerStatus(messages[error.code]||'تعذر تحديد إحداثيات الموقع. أعد تشغيل GPS وحاول مرة أخرى.');
  });
}
$('locateBtn').addEventListener('click',requestDeviceLocation);
$('settingsLocate').addEventListener('click',requestDeviceLocation);
$('upcomingPrayerLocate').addEventListener('click',requestDeviceLocation);
$('upcomingPrevMonth').addEventListener('click',()=>{
  const today=new Date();
  if(upcomingCalendarCursor<=new Date(today.getFullYear(),today.getMonth(),1)) return;
  upcomingCalendarCursor=new Date(upcomingCalendarCursor.getFullYear(),upcomingCalendarCursor.getMonth()-1,1);
  upcomingSelectedDate=new Date(upcomingCalendarCursor.getFullYear(),upcomingCalendarCursor.getMonth(),1);
  loadUpcomingPrayerDays();
});
$('upcomingNextMonth').addEventListener('click',()=>{
  const today=new Date();
  if(upcomingCalendarCursor>=new Date(today.getFullYear(),today.getMonth()+12,1)) return;
  upcomingCalendarCursor=new Date(upcomingCalendarCursor.getFullYear(),upcomingCalendarCursor.getMonth()+1,1);
  upcomingSelectedDate=new Date(upcomingCalendarCursor.getFullYear(),upcomingCalendarCursor.getMonth(),1);
  loadUpcomingPrayerDays();
});
$('adhanSwitch').addEventListener('click',()=>setAdhanSwitch($('adhanSwitch').getAttribute('aria-checked')!=='true'));
$('adhanVoiceSelect').addEventListener('change',event=>{ setAdhanVoice(event.target.value); const choice=PRAYER_AUDIO_CHOICES.find(item=>item.id===event.target.value); toast('تم اختيار صوت ' + (choice ? choice.name : 'الأذان')); });
$('downloadAdhanOffline').addEventListener('click',()=>downloadSelectedAdhan(null,false));
window.addEventListener('online',()=>downloadSelectedAdhan(null,true));
$('testAdhan').addEventListener('click',async()=>{
  try { prayerAudio.currentTime=0; await prayerAudio.play(); toast('بدأ تشغيل الأذان'); }
  catch { toast('تعذر تشغيل الصوت. إذا لم يكن محمّلاً فتأكد من الإنترنت، ثم اضغط تحميل للعمل دون إنترنت.'); }
});
$('notifyBtn').addEventListener('click',async()=>{
  if(!('Notification' in window)){toast('الإشعارات غير مدعومة في هذا المتصفح');return;}
  const permission = await Notification.requestPermission();
  $('notifyBtn').textContent = permission === 'granted' ? 'تم منح الإذن ✓' : 'إعادة المحاولة';
  toast(permission === 'granted' ? 'تم تفعيل إشعارات الصلاة' : 'لم يتم منح إذن الإشعارات');
});
setAdhanSwitch(localStorage.getItem(PRAYER_KEYS.adhan)==='1');
$('notifyBtn').textContent = ('Notification' in window && Notification.permission==='granted') ? 'تم منح الإذن ✓' : 'تفعيل';
refreshLocationPermissionLabel();
const initialLocation = savedLocation();
if(initialLocation){
  updatePrayerLocationText(initialLocation);
  loadPrayerTimes(initialLocation);
  syncNativePrayerSchedule();
} else {
  $('prayerLocation').textContent='لم يتم تحديد الموقع بعد';
  $('settingsLocation').textContent='لم يتم تحديد الموقع';
  setPrayerStatus('اضغط «تحديد موقعي» واسمح للمتصفح باستخدام GPS لعرض مواقيت منطقتك.');
}


// OneSignal is initialized from index.html before deferred app.js runs.
let oneSignalClient = window.noorOneSignalClient || null;
let oneSignalInitialized = !!window.noorOneSignalInitialized;
let oneSignalInitFailed = !!(window.noorOneSignalError || window.noorOneSignalLoadError);
function syncPushSubscriptionUI(){
  const button = $('pushSubscribeBtn');
  const status = $('pushStatus');
  if(!button || !status) return;
  if(!oneSignalInitialized){
    button.textContent = oneSignalInitFailed ? 'إعادة المحاولة' : 'جارٍ التحميل…';
    status.textContent = window.noorOneSignalLoadError || window.noorOneSignalError || 'جارٍ تهيئة خدمة الإشعارات';
    return;
  }
  const subscribed = !!oneSignalClient.User.PushSubscription.optedIn;
  button.textContent = subscribed ? 'مفعّلة' : 'تفعيل Push';
  status.textContent = subscribed ? 'هذا الجهاز مشترك في إشعارات Push' : 'لم يتم الاشتراك على هذا الجهاز بعد';
}
function onOneSignalReady(){
  oneSignalClient=window.noorOneSignalClient || null;
  oneSignalInitialized=!!oneSignalClient;
  oneSignalInitFailed=false;
  if(oneSignalClient){
    oneSignalClient.User.PushSubscription.addEventListener('change',()=>{
      syncPushSubscriptionUI();
      syncBackgroundPrayerPush();
    });
    oneSignalClient.Notifications.addEventListener('permissionChange',syncPushSubscriptionUI);
  }
  syncPushSubscriptionUI();
  syncBackgroundPrayerPush();
}
const PRAYER_PUSH_ENDPOINT = 'https://661e7f30-noor-quran-prayer-push.saadjojidz.workers.dev';
let prayerPushRegisterBusy = false;
let prayerPushLastRegisteredId = null;
async function syncBackgroundPrayerPush(){
  if(!oneSignalInitialized || !oneSignalClient || prayerPushRegisterBusy) return false;
  const subscription = oneSignalClient.User && oneSignalClient.User.PushSubscription;
  if(!subscription || !subscription.optedIn || !subscription.id) return false;
  const location = savedLocation();
  if(!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lon))) {
    const status=$('pushStatus');
    if(status) status.textContent='فعّل الموقع أولاً حتى نحدد مواقيت الصلاة لمنطقتك.';
    return false;
  }
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if(!timezone || !timezone.includes('/')) {
    const status=$('pushStatus');
    if(status) status.textContent='تعذر تحديد المنطقة الزمنية لهذا الجهاز.';
    return false;
  }
  prayerPushRegisterBusy = true;
  const status=$('pushStatus');
  if(status) status.textContent='جارٍ ربط جهازك بخدمة إشعارات الصلاة…';
  try {
    const response = await fetch(PRAYER_PUSH_ENDPOINT + '/register', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        subscriptionId:subscription.id,
        latitude:Number(location.lat),
        longitude:Number(location.lon),
        timezone:timezone,
        countryCode:String(location.countryCode || ''),
        enabled:true,
        prayers:['Fajr','Dhuhr','Asr','Maghrib','Isha']
      })
    });
    const result = await response.json().catch(()=>({}));
    if(!response.ok || !result.ok) throw new Error(result.error || 'تعذر تسجيل الجهاز في خدمة الإشعارات.');
    prayerPushLastRegisteredId = subscription.id;
    if(status) status.textContent='تم ربط هذا الجهاز. سيصلك إشعار عند دخول أوقات الصلوات حتى عند إغلاق التطبيق.';
    if(typeof refreshPrayerSetupGate==='function')refreshPrayerSetupGate();
    return true;
  } catch(error) {
    console.error('[Noor Quran] Background prayer push registration failed:',error);
    if(status) status.textContent='تعذر ربط الإشعارات بالخادم. تحقق من الاتصال ثم أعد تفعيلها.';
    if(typeof refreshPrayerSetupGate==='function')refreshPrayerSetupGate();
    return false;
  } finally {
    prayerPushRegisterBusy = false;
  }
}
function onOneSignalError(){
  oneSignalInitFailed=true;
  syncPushSubscriptionUI();
}
window.addEventListener('noor-onesignal-ready',onOneSignalReady);
window.addEventListener('noor-onesignal-error',onOneSignalError);
if(oneSignalInitialized) onOneSignalReady();
else if(oneSignalInitFailed) onOneSignalError();
window.addEventListener('noor-onesignal-ready',refreshPrayerSetupGate);
window.addEventListener('noor-onesignal-error',refreshPrayerSetupGate);
window.setTimeout(()=>{
  if(!oneSignalInitialized && !oneSignalInitFailed){
    window.noorOneSignalError='لم ينفّذ SDK استدعاء التهيئة. تحقق من تحميل OneSignalSDK.page.js ومن إعداد Custom Code.';
    oneSignalInitFailed=true;
    syncPushSubscriptionUI();
  }
},20000);
$('pushSubscribeBtn').addEventListener('click', async()=>{
  if(!oneSignalInitialized){
    if(oneSignalInitFailed){
      const detail = window.noorOneSignalLoadError || window.noorOneSignalError || 'تعذر تهيئة خدمة الإشعارات';
      const status = $('pushStatus');
      if(status) status.textContent = detail + ' — حدّث الصفحة يدوياً عند الاستعداد.';
      toast('لم تتهيأ خدمة Push. بقيت في صفحة الإعدادات؛ حدّث الصفحة يدوياً إذا أردت إعادة المحاولة.');
      return;
    }
    toast('خدمة الإشعارات ما زالت تتحمّل، حاول بعد لحظات.'); return;
  }
  try {
    if(!oneSignalClient.Notifications.isPushSupported()){
      toast('هذا المتصفح لا يدعم إشعارات Push.'); return;
    }
    const location = savedLocation();
    if(!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lon))) {
      toast('حدّد موقعك أولاً من زر «تحديد موقعي»، ثم فعّل إشعارات الصلاة.');
      setPrayerStatus('يلزم حفظ موقعك حتى نعرف مواقيت الصلاة التي نرسل إشعارها.');
      return;
    }
    await oneSignalClient.User.PushSubscription.optIn();
    setTimeout(async()=>{
      syncPushSubscriptionUI();
      await syncBackgroundPrayerPush();
    },1200);
    toast('تم طلب الاشتراك. نربط جهازك بخدمة مواقيت الصلاة الآن.');
  } catch(error) {
    console.error('[Noor Quran] Push opt-in failed:',error);
    toast('تعذر الاشتراك. تحقق من إعدادات الموقع والمتصفح.');
  }
});


async function loadPrayerPushHistory(){
  const box=$('prayerPushHistory');
  const button=$('loadPrayerPushHistoryBtn');
  if(!box || !button) return;
  const subscription=oneSignalClient && oneSignalClient.User && oneSignalClient.User.PushSubscription;
  if(!oneSignalInitialized || !subscription || !subscription.id){
    box.textContent='اربط هذا الجهاز بإشعارات Push أولاً لعرض سجله.';
    return;
  }
  button.disabled=true;
  button.textContent='جارٍ التحميل…';
  box.textContent='نبحث عن آخر إشعارات هذا الجهاز…';
  try{
    const response=await fetch(PRAYER_PUSH_ENDPOINT+'/history',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({subscriptionId:subscription.id})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok || !result.ok) throw new Error(result.error || 'تعذر جلب سجل الإشعارات.');
    box.replaceChildren();
    if(!result.items || !result.items.length){
      box.textContent='لا توجد إشعارات صلاة مسجّلة لهذا الجهاز حتى الآن.';
      return;
    }
    result.items.forEach(item=>{
      const row=document.createElement('div');
      row.className='setting-row';
      const info=document.createElement('span');
      const title=document.createElement('b');
      title.textContent='صلاة '+item.prayerName;
      const detail=document.createElement('small');
      const sentDate=new Date(Number(item.sentAt)*1000);
      detail.textContent=item.date+' · '+sentDate.toLocaleTimeString('ar-DZ',{hour:'2-digit',minute:'2-digit'});
      info.append(title,detail);
      const state=document.createElement('span');
      state.className='setting-value';
      state.textContent='أُرسل';
      row.append(info,state);
      box.append(row);
    });
  }catch(error){
    console.error('[Noor Quran] Prayer push history failed:',error);
    box.textContent='تعذر تحميل السجل. تأكد من اتصال الإنترنت وأن هذا الجهاز مرتبط.';
  }finally{
    button.disabled=false;
    button.textContent='تحديث السجل';
  }
}
$('loadPrayerPushHistoryBtn')?.addEventListener('click',loadPrayerPushHistory);
 
// Mandatory first-run setup: notifications, prayer audio and battery guidance.
// Version 2.1 uses fresh onboarding keys while preserving Quran and prayer-time data.
const PRAYER_SETUP_KEY='noor-v2-prayer-setup-complete-v3';
const PRAYER_BATTERY_ACK_KEY='noor-v2-battery-guidance-ack-v3';
let prayerSetupBusy=false;
function prayerSetupElements(){return {overlay:$('prayerSetupGate'),status:$('prayerSetupStatus'),finish:$('setupFinish')};}
function selectedAdhanChoice(){return PRAYER_AUDIO_CHOICES.find(item=>item.id===(localStorage.getItem(PRAYER_AUDIO_KEY)||'mansour')) || PRAYER_AUDIO_CHOICES[0];}
function setPrayerSetupStatus(message){const el=$('prayerSetupStatus');if(el)el.textContent=message;}
function refreshPrayerSetupGate(){
 const ui=prayerSetupElements();if(!ui.overlay)return;
 const complete=localStorage.getItem(PRAYER_SETUP_KEY)==='1';ui.overlay.hidden=complete;
 if(ui.finish)ui.finish.disabled=prayerSetupBusy;
}
async function preparePrayerLocation(){
 let location=savedLocation();
 if(location && Number.isFinite(Number(location.lat)) && Number.isFinite(Number(location.lon)))return location;
 setPrayerSetupStatus('نطلب إذن الموقع لحساب مواقيت الصلاة بدقة…');
 const position=await getDeviceLocation(),lat=position.coords.latitude,lon=position.coords.longitude;
 let place={city:'',country:'',countryCode:''};
 try{place=await reverseLocation(lat,lon);}catch(error){console.warn('[Noor Quran] Reverse geocoding unavailable:',error);}
 location={lat,lon,city:place.city||'',country:place.country||'',countryCode:place.countryCode||'',accuracy:position.coords.accuracy,updatedAt:Date.now()};
 localStorage.setItem(PRAYER_KEYS.location,JSON.stringify(location));updatePrayerLocationText(location);loadPrayerTimes(location);return location;
}
async function waitForPushSubscription(timeoutMs=18000){
 const started=Date.now();
 while(Date.now()-started<timeoutMs){
  const sub=oneSignalClient && oneSignalClient.User && oneSignalClient.User.PushSubscription;
  if(sub && sub.optedIn && sub.id)return true;
  await new Promise(resolve=>setTimeout(resolve,350));
 }
 return false;
}
async function runAllPrayerSetup(){
 if(prayerSetupBusy)return;
 prayerSetupBusy=true;refreshPrayerSetupGate();
 try{
  if(!('Notification' in window))throw new Error('هذا المتصفح لا يدعم الإشعارات. افتح نور القرآن من متصفح يدعمها.');
  // Start permission prompts directly from the user's button gesture.
  const permissionPromise=Notification.permission==='granted'?Promise.resolve('granted'):Notification.requestPermission();
  const locationPromise=preparePrayerLocation();
  const voiceId=$('setupAdhanVoice')?.value || localStorage.getItem(PRAYER_AUDIO_KEY) || 'mansour';
  setAdhanVoice(voiceId,true,false);setAdhanSwitch(true);
  setPrayerSetupStatus('جارٍ تفعيل الموقع والإشعارات والأذان…');
  const [location,permission]=await Promise.all([locationPromise,permissionPromise]);
  if(permission!=='granted')throw new Error('لم تمنح إذن الإشعارات. اسمح بها ثم اضغط زر التفعيل مرة أخرى.');
  if(!oneSignalInitialized || !oneSignalClient)throw new Error('خدمة الإشعارات لم تجهز بعد. تحقق من الإنترنت ثم أعد الضغط على الزر.');
  if(!oneSignalClient.User.PushSubscription.optedIn)await oneSignalClient.User.PushSubscription.optIn();
  if(!await waitForPushSubscription())throw new Error('لم يكتمل ربط هذا الجهاز بالإشعارات. أعد المحاولة.');
  updatePrayerLocationText(location);
  if(!await syncBackgroundPrayerPush())throw new Error('تعذر ربط الجهاز بخدمة تنبيهات الصلاة. تحقق من الإنترنت والموقع ثم أعد المحاولة.');
  setPrayerSetupStatus('جارٍ تحميل صوت الأذان وحفظه على جهازك…');
  if(!await downloadSelectedAdhan(selectedAdhanChoice(),false))throw new Error('تم تفعيل الإشعارات والموقع والأذان، لكن تحميل الصوت لم يكتمل. اضغط الزر مجدداً لإعادة المحاولة.');
  // The battery guidance is displayed above; pressing this button acknowledges reading it.
  localStorage.setItem(PRAYER_BATTERY_ACK_KEY,'1');
  localStorage.setItem(PRAYER_SETUP_KEY,'1');
  const ui=prayerSetupElements();if(ui.overlay)ui.overlay.hidden=true;
  toast('تم تفعيل إعدادات نور القرآن بنجاح');
 }catch(error){
  console.error('[Noor Quran] One-tap setup failed:',error);
  setPrayerSetupStatus(error.message||'تعذر إكمال التفعيل. تحقق من الاتصال والأذونات ثم أعد المحاولة.');
 }finally{prayerSetupBusy=false;refreshPrayerSetupGate();}
}
function initializeMandatoryPrayerSetup(){
 const ui=prayerSetupElements();if(!ui.overlay)return;
 if(localStorage.getItem(PRAYER_SETUP_KEY)==='1'){ui.overlay.hidden=true;return;}
 ui.overlay.hidden=false;
 const setupVoice=$('setupAdhanVoice');
 if(setupVoice){setupVoice.value=localStorage.getItem(PRAYER_AUDIO_KEY)||'mansour';setupVoice.addEventListener('change',event=>setAdhanVoice(event.target.value,true,false));}
 ui.finish.addEventListener('click',runAllPrayerSetup);refreshPrayerSetupGate();
}

// Prayer push history is shown per subscribed device.
initializeMandatoryPrayerSetup();
// Nearest mosque finder: current device GPS + OpenStreetMap (Overpass).
const MOSQUE_CACHE_KEY = 'noor-v2-nearest-mosque';
let mosqueSearchBusy = false;
function mosqueDistanceMeters(lat1, lon1, lat2, lon2) {
  const rad = value => value * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
function formatMosqueDistance(meters) {
  return meters < 1000 ? Math.round(meters) + ' متر' : (meters/1000).toFixed(1).replace('.', '٫') + ' كم';
}
function setMosqueStatus(message) {
  const status = $('mosqueStatus');
  if (status) status.textContent = message;
}
function showNearestMosque(mosque) {
  $('mosqueName').textContent = mosque.name;
  $('mosqueDistance').textContent = 'يبعد عنك حوالي ' + formatMosqueDistance(mosque.distance);
  $('mosqueDirections').href = 'https://www.google.com/maps/dir/?api=1&destination=' +
    encodeURIComponent(mosque.lat + ',' + mosque.lon) + '&travelmode=walking';
  $('mosqueResult').hidden = false;
}
async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  let timedOut = false;
  const requestOptions = Object.assign({}, options || {});
  if (controller) requestOptions.signal = controller.signal;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      if (controller) controller.abort();
      const error = new Error('Request timed out');
      error.name = 'TimeoutError';
      reject(error);
    }, timeoutMs);
  });
  try {
    return await Promise.race([fetch(url, requestOptions), timeout]);
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error('Request timed out');
      timeoutError.name = 'TimeoutError';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
async function findNearestMosque(location) {
  if (mosqueSearchBusy) return;
  mosqueSearchBusy = true;
  const button = $('mosqueFindBtn');
  button.disabled = true;
  button.textContent = 'جارٍ البحث عن المساجد…';
  $('mosqueResult').hidden = true;
  setMosqueStatus('نبحث حول موقعك عن أقرب مسجد…');
  try {
    const lat = Number(location.lat), lon = Number(location.lon);
    const radius = 10000;
    const query = '[out:json][timeout:25];(' +
      'node(around:' + radius + ',' + lat + ',' + lon + ')["amenity"="place_of_worship"]["religion"="muslim"];' +
      'way(around:' + radius + ',' + lat + ',' + lon + ')["amenity"="place_of_worship"]["religion"="muslim"];' +
      'relation(around:' + radius + ',' + lat + ',' + lon + ')["amenity"="place_of_worship"]["religion"="muslim"];' +
      'node(around:' + radius + ',' + lat + ',' + lon + ')["amenity"="mosque"];' +
      'way(around:' + radius + ',' + lat + ',' + lon + ')["amenity"="mosque"];' +
      'relation(around:' + radius + ',' + lat + ',' + lon + ')["amenity"="mosque"];' +
      'node(around:' + radius + ',' + lat + ',' + lon + ')["building"="mosque"];' +
      'way(around:' + radius + ',' + lat + ',' + lon + ')["building"="mosque"];' +
      ');out center tags;';
    const response = await fetchWithTimeout('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},
      body: 'data=' + encodeURIComponent(query)
    }, 30000);
    if (!response.ok) throw new Error('تعذر الاتصال بخدمة البحث عن المساجد حالياً.');
    const data = await response.json();
    const candidates = (data.elements || []).map(item => {
      const tags = item.tags || {};
      const point = item.type === 'node' ? {lat:item.lat,lon:item.lon} : item.center;
      if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return null;
      const name = tags['name:ar'] || tags.name || tags['name:fr'] || tags['name:en'];
      if (!name) return null;
      return {name:name,lat:point.lat,lon:point.lon,distance:mosqueDistanceMeters(lat,lon,point.lat,point.lon)};
    }).filter(Boolean).sort((a,b)=>a.distance-b.distance);
    if (!candidates.length) {
      setMosqueStatus('لم نعثر على مسجد مسجّل بالاسم ضمن 10 كم. جرّب تحديث موقعك أو البحث لاحقاً.');
      return;
    }
    const nearest = candidates[0];
    showNearestMosque(nearest);
    setMosqueStatus('هذا أقرب مسجد مسجّل وجدناه حول موقعك.');
    try { localStorage.setItem(MOSQUE_CACHE_KEY, JSON.stringify({...nearest, checkedAt:Date.now()})); } catch {}
  } catch (error) {
    setMosqueStatus(error && error.name === 'TimeoutError'
      ? 'استغرق البحث وقتاً طويلاً. تحقق من الإنترنت ثم أعد المحاولة.'
      : (error.message || 'حدث خطأ أثناء البحث عن المسجد.'));
  } finally {
    mosqueSearchBusy = false;
    button.disabled = false;
    button.textContent = '↻ تحديث المسجد الأقرب';
  }
}
function requestMosqueLocation() {
  if (!navigator.geolocation) {
    setMosqueStatus('متصفحك لا يدعم تحديد الموقع.');
    return;
  }
  setMosqueStatus('نطلب موقعك الحالي بدقة GPS…');
  getDeviceLocation().then(position => {
    const location = {lat:position.coords.latitude,lon:position.coords.longitude};
    findNearestMosque(location);
  }).catch(error => {
    const message = error.code === 1 ? 'اسمح للتطبيق باستخدام الموقع من إعدادات المتصفح.'
      : error.code === 3 ? 'انتهت مهلة تحديد الموقع. حاول مرة أخرى.'
      : 'تعذر تحديد موقعك. تأكد من تشغيل GPS والإنترنت.';
    setMosqueStatus(message);
  });
}
$('mosqueFindBtn').addEventListener('click', requestMosqueLocation);
try {
  const previousMosque = JSON.parse(localStorage.getItem(MOSQUE_CACHE_KEY) || 'null');
  const previousLocation = savedLocation();
  if (previousMosque && previousLocation && Date.now()-previousMosque.checkedAt < 10*60*1000) {
    showNearestMosque(previousMosque);
    setMosqueStatus('آخر مسجد قريب تم العثور عليه. حدّث البحث للتحقق من موقعك الحالي.');
  }
} catch {}
if (savedLocation()) findNearestMosque(savedLocation());


// Qibla direction from the device's current GPS coordinates.
const KAABA_COORDS = {lat:21.422487, lon:39.826206};
let qiblaBearing = null;
let qiblaHeading = null;
let qiblaSensorActive = false;
function calculateQiblaBearing(lat, lon) {
  const rad = value => value * Math.PI / 180;
  const phi1 = rad(lat), phi2 = rad(KAABA_COORDS.lat);
  const deltaLambda = rad(KAABA_COORDS.lon - lon);
  const y = Math.sin(deltaLambda);
  const x = Math.cos(phi1)*Math.tan(phi2)-Math.sin(phi1)*Math.cos(deltaLambda);
  return (Math.atan2(y,x)*180/Math.PI+360)%360;
}
function renderQibla(location) {
  if (!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lon))) {
    $('qiblaStatus').textContent = 'حدّد موقعك لمعرفة اتجاه القبلة من مكانك.';
    return;
  }
  qiblaBearing = calculateQiblaBearing(Number(location.lat),Number(location.lon));
  $('qiblaContent').hidden = false;
  $('qiblaDegrees').textContent = Math.round(qiblaBearing) + '°';
  $('qiblaMapLink').href = 'https://www.google.com/maps/dir/?api=1&destination=' +
    encodeURIComponent(KAABA_COORDS.lat + ',' + KAABA_COORDS.lon);
  $('qiblaStatus').textContent = 'اتجاه القبلة من موقعك الحالي نحو الكعبة المشرفة.';
  updateQiblaCompass();
}
function updateQiblaCompass() {
  if (qiblaBearing === null) return;
  const relative = (qiblaBearing - (qiblaHeading === null ? 0 : qiblaHeading) + 360) % 360;
  const marker = $('qiblaKaaba');
  if (marker) {
    const compass = $('qiblaCompass');
    const radius = compass
      ? Math.max(0, compass.clientWidth / 2 - marker.offsetWidth / 2 - 5)
      : 0;
    marker.style.transform =
      'translate(-50%,-50%) rotate(' + relative + 'deg) translateY(-' + radius + 'px) rotate(' + (-relative) + 'deg)';
  }
  const aligned = qiblaHeading !== null && Math.min(relative,360-relative) <= 8;
  $('qiblaCompassState').textContent = qiblaHeading === null
    ? 'جارٍ انتظار قراءة البوصلة من مستشعر الهاتف…'
    : aligned
      ? 'أنت الآن باتجاه القبلة — ثبّت الهاتف.'
      : 'حرّك الهاتف يميناً أو يساراً حتى تصبح الكعبة فوق السهم.';
  $('qiblaStatus').textContent = aligned
    ? 'ممتاز! الهاتف موجّه نحو القبلة.'
    : 'اتبع علامة الكعبة حتى تصل إلى أعلى البوصلة.';
}
function onQiblaOrientation(event) {
  let heading = null;
  if (Number.isFinite(event.webkitCompassHeading)) {
    heading = event.webkitCompassHeading;
  } else if (Number.isFinite(event.alpha) &&
      (event.absolute === true || event.type === 'deviceorientationabsolute')) {
    // Use only a heading referenced to the Earth's coordinate frame.
    // Relative alpha readings can point anywhere and must not be treated as north.
    heading = (360 - event.alpha) % 360;
  }
  if (heading === null) return;
  qiblaHeading = (heading + 360) % 360;
  updateQiblaCompass();
}
async function enableQiblaCompass() {
  if (!('DeviceOrientationEvent' in window)) {
    $('qiblaCompassState').textContent = 'البوصلة غير مدعومة في هذا الجهاز؛ استعمل زاوية القبلة المعروضة.';
    return;
  }
  try {
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      const permission = await DeviceOrientationEvent.requestPermission();
      if (permission !== 'granted') {
        $('qiblaCompassState').textContent = 'لم يتم منح إذن البوصلة. يمكنك استعمال زاوية القبلة.';
        return;
      }
    }
    window.addEventListener('deviceorientation',onQiblaOrientation,true);
    window.addEventListener('deviceorientationabsolute',onQiblaOrientation,true);
    qiblaSensorActive = true;
    const compassButton = $('qiblaCompassBtn');
    if (compassButton) compassButton.textContent = 'البوصلة مفعّلة';
    $('qiblaCompassState').textContent = 'حرّك الهاتف برفق حتى تستقر قراءة البوصلة.';
  } catch (error) {
    $('qiblaCompassState').textContent = 'تعذر تفعيل البوصلة. تحقق من إذن مستشعرات الحركة.';
  }
}
function requestQiblaLocation() {
  if (!navigator.geolocation) {
    $('qiblaStatus').textContent = 'هذا المتصفح لا يدعم تحديد الموقع.';
    return;
  }
  $('qiblaStatus').textContent = 'نحدّد موقعك لحساب اتجاه القبلة…';
  getDeviceLocation().then(position => {
    const location = {lat:position.coords.latitude,lon:position.coords.longitude};
    renderQibla(location);
  }).catch(error => {
    $('qiblaStatus').textContent = error.code === 1
      ? 'اسمح للتطبيق باستخدام الموقع من إعدادات المتصفح.'
      : 'تعذر تحديد موقعك. فعّل GPS وحاول مرة أخرى.';
  });
}
// Start Qibla location and compass automatically when the user opens the Qibla tab.
const qiblaInitialLocation = savedLocation();
if (qiblaInitialLocation) renderQibla(qiblaInitialLocation);
$('qiblaLocateBtn')?.addEventListener('click',()=>{
  requestQiblaLocation();
});
$('qiblaCompassBtn')?.addEventListener('click',()=>{
  enableQiblaCompass();
});
// Unified bottom navigation handler: supports taps on icons and nested text too.
const bottomNav=document.querySelector('.bottom-nav');
if(bottomNav){
  bottomNav.addEventListener('click',event=>{
    const target=event.target instanceof Element ? event.target : event.target?.parentElement;
    const button=target?.closest('button.nav-item[data-view]');
    if(!button||!bottomNav.contains(button))return;
    event.preventDefault();
    showView(button.dataset.view);
    if(button.dataset.view==='qiblaView'){
      // Keep sensor permission activation directly inside the user's tap.
      enableQiblaCompass();
      const latestLocation=savedLocation();
      if(latestLocation)renderQibla(latestLocation);
      else requestQiblaLocation();
    }
  },true);
}

// Mark successful initialization so the HTML fallback does not duplicate handlers.
window.__noorAppReady=true;
