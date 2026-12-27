(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const audio = $('adhanAudio');
  if (!audio) return;

  const AUDIO_CHOICES = [
    {id:'ahmad',name:'أحمد النفيس',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_ahmad_nafees.mp3'},
    {id:'hafiz',name:'حافظ مصطفى أوزجان',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_mustafa_ozcan.mp3'},
    {id:'mishary',name:'مشاري راشد العفاسي',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_alafasy_standard.mp3'},
    {id:'mansour',name:'منصور الزهراني',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_mansour_zahrani.mp3'}
  ];
  const CACHE_NAME='noor-adhan-audio-v1';
  const KEYS={
    voice:'noor-adhan-voice-v1',
    auto:'noor-adhan-auto-v1',
    notify:'noor-adhan-notify-v1',
    prayers:'noor-adhan-prayers-v1'
  };
  const DEFAULT_PRAYERS=['Fajr','Dhuhr','Asr','Maghrib','Isha'];
  let currentVoice=null;
  let objectUrl=null;
  let alertBusy=false;

  function status(message){
    const el=$('adhanAudioStatus');
    if(el)el.textContent=message;
  }
  function getVoice(id){
    return AUDIO_CHOICES.find(x=>x.id===id)||AUDIO_CHOICES[0];
  }
  function selectedPrayers(){
    try{
      const saved=JSON.parse(localStorage.getItem(KEYS.prayers)||'null');
      return Array.isArray(saved)?saved:DEFAULT_PRAYERS;
    }catch{return DEFAULT_PRAYERS;}
  }
  function savePrayers(){
    const values=[...document.querySelectorAll('[data-adhan-prayer]:checked')].map(el=>el.dataset.adhanPrayer);
    localStorage.setItem(KEYS.prayers,JSON.stringify(values));
  }
  async function loadVoiceSource(voice){
    try{
      const cache=await caches.open(CACHE_NAME);
      const cached=await cache.match(voice.url);
      if(cached){
        const blob=await cached.blob();
        if(objectUrl)URL.revokeObjectURL(objectUrl);
        objectUrl=URL.createObjectURL(blob);
        audio.src=objectUrl;
        audio.load();
        status('أذان '+voice.name+' محفوظ ويعمل دون إنترنت.');
        return;
      }
    }catch(error){console.warn('[نور القرآن] تعذر قراءة الأذان المحفوظ:',error);}
    if(audio.getAttribute('src')!==voice.url){
      audio.src=voice.url;
      audio.load();
    }
    status(navigator.onLine?'جاهز للاستماع. يمكنك تحميله للعمل دون إنترنت.':'الصوت غير محفوظ؛ اتصل بالإنترنت لتحميله.');
  }
  function setVoice(id,save=true){
    currentVoice=getVoice(id);
    const select=$('adhanVoiceSelect');
    if(select)select.value=currentVoice.id;
    const name=$('adhanSelectedName');
    if(name)name.textContent=currentVoice.name;
    if(save)localStorage.setItem(KEYS.voice,currentVoice.id);
    loadVoiceSource(currentVoice);
  }
  async function downloadVoice(){
    const voice=currentVoice||AUDIO_CHOICES[0];
    const button=$('btnDownloadAdhan');
    if(!navigator.onLine){
      status('يلزم الاتصال بالإنترنت لتحميل الأذان لأول مرة.');
      return;
    }
    if(button){button.disabled=true;button.textContent='جارٍ التحميل…';}
    status('جارٍ تحميل أذان '+voice.name+' وحفظه على هذا الجهاز…');
    try{
      const cache=await caches.open(CACHE_NAME);
      if(await cache.match(voice.url)){
        status('أذان '+voice.name+' محفوظ ويعمل دون إنترنت.');
        return;
      }
      const response=await fetch(voice.url,{mode:'cors',cache:'no-store'});
      if(!response.ok)throw new Error('HTTP '+response.status);
      const blob=await response.blob();
      if(!blob.size)throw new Error('Empty audio file');
      await cache.put(voice.url,new Response(blob,{headers:{'Content-Type':response.headers.get('Content-Type')||'audio/mpeg'}}));
      await loadVoiceSource(voice);
      status('تم تحميل أذان '+voice.name+' وحفظه للعمل دون إنترنت.');
    }catch(error){
      console.error('[نور القرآن] فشل تحميل الأذان:',error);
      status('تعذر تحميل الملف من المصدر حالياً. يمكنك الاستماع إليه عبر الإنترنت.');
    }finally{
      if(button){button.disabled=false;button.textContent='تحميل للعمل دون إنترنت';}
    }
  }
  async function playAdhan(){
    try{
      audio.currentTime=0;
      await audio.play();
      status('يتم الآن تشغيل أذان '+(currentVoice?currentVoice.name:'المؤذن المختار')+'.');
    }catch(error){
      status('تعذر تشغيل الصوت. تحقق من الإنترنت أو اضغط تحميل أولاً.');
    }
  }
  function syncControls(){
    $('adhanAutoToggle').checked=localStorage.getItem(KEYS.auto)==='1';
    $('adhanNotifyToggle').checked=localStorage.getItem(KEYS.notify)==='1';
    const selected=selectedPrayers();
    document.querySelectorAll('[data-adhan-prayer]').forEach(el=>{
      el.checked=selected.includes(el.dataset.adhanPrayer);
    });
  }
  async function enableNotifications(){
    if(!('Notification' in window)){
      status('الإشعارات غير مدعومة في هذا المتصفح.');
      return false;
    }
    try{
      const permission=await Notification.requestPermission();
      if(permission==='granted'){
        $('adhanNotifyToggle').checked=true;
        localStorage.setItem(KEYS.notify,'1');
        status('تم منح إذن الإشعارات لهذا الجهاز.');
        return true;
      }
      $('adhanNotifyToggle').checked=false;
      localStorage.setItem(KEYS.notify,'0');
      status('لم يتم منح إذن الإشعارات. يمكنك تفعيله من إعدادات المتصفح.');
      return false;
    }catch(error){
      status('تعذر طلب إذن الإشعارات.');
      return false;
    }
  }
  function getTimeParts(timeZone){
    const parts=new Intl.DateTimeFormat('en-GB',{
      timeZone:timeZone||undefined,year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
    }).formatToParts(new Date());
    const out={};
    parts.forEach(p=>{if(p.type!=='literal')out[p.type]=p.value;});
    return out;
  }
  async function deliverPrayerAlert(prayerId,prayerName,dayKey){
    if(alertBusy)return;
    alertBusy=true;
    const alertKey='noor-adhan-alert:'+dayKey+':'+prayerId;
    try{
      if(localStorage.getItem(alertKey)==='1')return;
      let delivered=false;
      if(localStorage.getItem(KEYS.auto)==='1'&&!document.hidden){
        try{
          audio.currentTime=0;
          await audio.play();
          delivered=true;
        }catch(error){
          status('حان وقت صلاة '+prayerName+'؛ لم يسمح المتصفح بالتشغيل التلقائي. اضغط استمع للأذان مرة واحدة.');
        }
      }
      if(localStorage.getItem(KEYS.notify)==='1'&&'Notification' in window&&Notification.permission==='granted'){
        try{
          const options={body:'حيّ على الصلاة، حيّ على الفلاح',icon:'./icons/icon-192.png',tag:alertKey};
          if('serviceWorker' in navigator){
            const registration=await navigator.serviceWorker.ready;
            await registration.showNotification('حان وقت صلاة '+prayerName,options);
          }else{
            new Notification('حان وقت صلاة '+prayerName,options);
          }
          delivered=true;
        }catch(error){
          console.warn('[نور القرآن] تعذر إرسال إشعار الصلاة:',error);
        }
      }
      if(delivered)localStorage.setItem(alertKey,'1');
    }finally{
      alertBusy=false;
    }
  }
  function checkPrayerTimes(){
    const grid=$('prayerGrid');
    if(!grid||!grid.dataset.timezone)return;
    let now;
    try{now=getTimeParts(grid.dataset.timezone);}catch{return;}
    const current=now.hour+':'+now.minute;
    const selected=new Set(selectedPrayers());
    const cards=[...grid.querySelectorAll('.prayer-card[data-prayer-id][data-prayer-time]')];
    for(const card of cards){
      const id=card.dataset.prayerId;
      if(!selected.has(id)||id==='Sunrise'||card.dataset.prayerTime!==current)continue;
      deliverPrayerAlert(id,card.querySelector('.prayer-card-name')?.textContent||id,now.year+'-'+now.month+'-'+now.day);
    }
  }

  $('btnPlayAdhan').addEventListener('click',playAdhan);
  $('btnStopAdhan').addEventListener('click',()=>{
    audio.pause();
    audio.currentTime=0;
    status('تم إيقاف الأذان.');
  });
  $('btnDownloadAdhan').addEventListener('click',downloadVoice);
  $('adhanVoiceSelect').addEventListener('change',event=>setVoice(event.target.value));
  $('adhanAutoToggle').addEventListener('change',event=>{
    localStorage.setItem(KEYS.auto,event.target.checked?'1':'0');
  });
  $('adhanNotifyToggle').addEventListener('change',async event=>{
    if(event.target.checked){
      if(!('Notification' in window)||Notification.permission!=='granted')await enableNotifications();
      else localStorage.setItem(KEYS.notify,'1');
    }else{
      localStorage.setItem(KEYS.notify,'0');
    }
  });
  document.querySelectorAll('[data-adhan-prayer]').forEach(el=>el.addEventListener('change',savePrayers));
  $('btnEnableAdhanNotifications').addEventListener('click',enableNotifications);
  window.addEventListener('noor-prayer-times-updated',checkPrayerTimes);
  window.addEventListener('online',()=>{if(currentVoice)loadVoiceSource(currentVoice);});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkPrayerTimes();});
  setVoice(localStorage.getItem(KEYS.voice)||'ahmad',false);
  syncControls();
  setInterval(checkPrayerTimes,5000);
  checkPrayerTimes();
})();