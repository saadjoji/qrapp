const surahs=[
["الفاتحة","مكية",7],["البقرة","مدنية",286],["آل عمران","مدنية",200],["النساء","مدنية",176],["المائدة","مدنية",120],["الأنعام","مكية",165],["الأعراف","مكية",206],["الأنفال","مدنية",75],["التوبة","مدنية",129],["يونس","مكية",109],["هود","مكية",123],["يوسف","مكية",111],["الرعد","مدنية",43],["إبراهيم","مكية",52],["الحجر","مكية",99],["النحل","مكية",128],["الإسراء","مكية",111],["الكهف","مكية",110],["مريم","مكية",98],["طه","مكية",135],["الأنبياء","مكية",112],["الحج","مدنية",78],["المؤمنون","مكية",118],["النور","مدنية",64],["الفرقان","مكية",77],["الشعراء","مكية",227],["النمل","مكية",93],["القصص","مكية",88],["العنكبوت","مكية",69],["الروم","مكية",60],["لقمان","مكية",34],["السجدة","مكية",30],["الأحزاب","مدنية",73],["سبأ","مكية",54],["فاطر","مكية",45],["يس","مكية",83],["الصافات","مكية",182],["ص","مكية",88],["الزمر","مكية",75],["غافر","مكية",85],["فصلت","مكية",54],["الشورى","مكية",53],["الزخرف","مكية",89],["الدخان","مكية",59],["الجاثية","مكية",37],["الأحقاف","مكية",35],["محمد","مدنية",38],["الفتح","مدنية",29],["الحجرات","مدنية",18],["ق","مكية",45],["الذاريات","مكية",60],["الطور","مكية",49],["النجم","مكية",62],["القمر","مكية",55],["الرحمن","مدنية",78],["الواقعة","مكية",96],["الحديد","مدنية",29],["المجادلة","مدنية",22],["الحشر","مدنية",24],["الممتحنة","مدنية",13],["الصف","مدنية",14],["الجمعة","مدنية",11],["المنافقون","مدنية",11],["التغابن","مدنية",18],["الطلاق","مدنية",12],["التحريم","مدنية",12],["الملك","مكية",30],["القلم","مكية",52],["الحاقة","مكية",52],["المعارج","مكية",44],["نوح","مكية",28],["الجن","مكية",28],["المزمل","مكية",20],["المدثر","مكية",56],["القيامة","مكية",40],["الإنسان","مدنية",31],["المرسلات","مكية",50],["النبأ","مكية",40],["النازعات","مكية",46],["عبس","مكية",42],["التكوير","مكية",29],["الانفطار","مكية",19],["المطففين","مكية",36],["الانشقاق","مكية",25],["البروج","مكية",22],["الطارق","مكية",17],["الأعلى","مكية",19],["الغاشية","مكية",26],["الفجر","مكية",30],["البلد","مكية",20],["الشمس","مكية",15],["الليل","مكية",21],["الضحى","مكية",11],["الشرح","مكية",8],["التين","مكية",8],["العلق","مكية",19],["القدر","مكية",5],["البينة","مدنية",8],["الزلزلة","مدنية",8],["العاديات","مكية",11],["القارعة","مكية",11],["التكاثر","مكية",8],["العصر","مكية",3],["الهمزة","مكية",9],["الفيل","مكية",5],["قريش","مكية",4],["الماعون","مكية",7],["الكوثر","مكية",3],["الكافرون","مكية",6],["النصر","مدنية",3],["المسد","مكية",5],["الإخلاص","مكية",4],["الفلق","مكية",5],["الناس","مكية",6]
];
const $=id=>document.getElementById(id),num=n=>new Intl.NumberFormat('ar').format(n);
const KEYS={last:'noor-v2-last',saved:'noor-v2-saved',dark:'noor-v2-dark'};
let filter='all',currentSurah=0,currentAyah=1,quranCorpus=null,corpusPromise=null,readingObserver=null;
function read(key,fallback){try{const v=JSON.parse(localStorage.getItem(key));return v??fallback}catch{return fallback}}
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(window.__noorToast);window.__noorToast=setTimeout(()=>el.classList.remove('show'),2300)}
function showView(id){document.querySelectorAll('.view').forEach(v=>{v.classList.toggle('active',v.id===id);v.hidden=v.id!==id});document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('selected',b.dataset.view===id||(id==='readerView'&&b.dataset.view==='homeView')));window.scrollTo({top:0,behavior:'smooth'});if(id==='savedView')renderSaved();if(id==='settingsView')syncThemeSwitch()}
function renderSurahs(){const list=$('surahList'),q=$('searchInput').value.trim();list.replaceChildren();surahs.forEach((s,i)=>{if((filter==='all'||(filter==='meccan'?s[1]==='مكية':s[1]==='مدنية'))&&(!q||s[0].includes(q))){const b=document.createElement('button');b.className='surah-item';b.type='button';const n=document.createElement('span');n.className='surah-num';n.textContent=num(i+1);const c=document.createElement('span');c.className='surah-copy';const name=document.createElement('b');name.textContent=s[0];const meta=document.createElement('small');meta.textContent=s[1]+' · '+num(s[2])+' آية';c.append(name,meta);const ornament=document.createElement('span');ornament.className='surah-ar';ornament.textContent='۞';b.append(n,c,ornament);b.addEventListener('click',()=>openSurah(i));list.append(b)}});if(!list.children.length){const p=document.createElement('p');p.className='empty-hint';p.textContent='لم نعثر على سورة بهذا الاسم.';list.append(p)}}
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
async function openSurah(i){
 currentSurah=i;const last=read(KEYS.last,null);currentAyah=last&&last.index===i?Math.max(1,Math.min(last.ayah||1,surahs[i][2])):1;
 $('readerSurah').textContent='سورة '+surahs[i][0];$('readerMeta').textContent=surahs[i][1]+' · '+num(surahs[i][2])+' آيات';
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
document.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',()=>showView('homeView')));document.querySelectorAll('[data-go-home]').forEach(b=>b.addEventListener('click',()=>{showView('homeView');$('surahSection')?.scrollIntoView({behavior:'smooth'})}));
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.view;showView(id);if(b.hasAttribute('data-scroll-surahs'))$('surahList').scrollIntoView({behavior:'smooth',block:'start'})}));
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
      alert('لتثبيت نور القرآن على iPhone أو iPad:\\n1. افتح الصفحة في Safari.\\n2. اضغط زر المشاركة.\\n3. اختر «إضافة إلى الشاشة الرئيسية».\\n4. اضغط «إضافة».');
    } else if (!window.isSecureContext) {
      alert('لتثبيت نور القرآن، افتح الموقع من رابط آمن يبدأ بـ https://.');
    } else {
      alert('التثبيت المباشر غير متاح من هذا المتصفح حالياً. افتح قائمة المتصفح (⋮) واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».');
    }
  });
}
syncInstallButton();
window.matchMedia('(display-mode: standalone)').addEventListener?.('change', syncInstallButton);
