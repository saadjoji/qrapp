(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const audio = $('adhanAudio');
  if (!audio) return;

  const AUDIO_CHOICES = [
    {id:'mecca_haram',name:'أذان المسجد الحرام - مكة',region:'مكة المكرمة',duration:'3:17',url:'https://upload.wikimedia.org/wikipedia/commons/a/a7/Adhan%2C_Great_Mosque_of_Mecca_-_Jan_21%2C_2013.webm',source:'https://commons.wikimedia.org/wiki/File:Adhan,_Great_Mosque_of_Mecca_-_Jan_21,_2013.webm',author:'Seyfula Islam',license:'CC BY 3.0',licenseUrl:'https://creativecommons.org/licenses/by/3.0/',verified:true},
    {id:'madinah_prophet',name:'أذان من المسجد النبوي',region:'المدينة المنورة',duration:'3:07',url:'https://upload.wikimedia.org/wikipedia/commons/7/7c/33937_ejaz215_call-to-prayer-from-the-prophet-s-mo.ogg',source:'https://commons.wikimedia.org/wiki/File:33937_ejaz215_call-to-prayer-from-the-prophet-s-mo.ogg',author:'ejaz215',license:'CC BY 3.0',licenseUrl:'https://creativecommons.org/licenses/by/3.0/',verified:true},
    {id:'morocco_hassan2',name:'أذان مسجد الحسن الثاني',region:'الدار البيضاء - المغرب',duration:'2:56',size:'29.6 MB',url:'https://upload.wikimedia.org/wikipedia/commons/9/9c/Llamada_a_oraci%C3%B3n_Mezquita_Hassan_II.wav',source:'https://commons.wikimedia.org/wiki/File:Llamada_a_oraci%C3%B3n_Mezquita_Hassan_II.wav',author:'Fraguando',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',verified:true},
    {id:'beautiful_cc0',name:'أذان جميل - تسجيل مفتوح',region:'تسجيل مستقل',duration:'2:35',url:'https://upload.wikimedia.org/wikipedia/commons/b/b0/Beautiful_adhan.ogg',source:'https://commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg',author:'Adam-synagda',license:'CC0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',verified:true},
    {id:'muslim_call_cc0',name:'أذان بصوت هادئ',region:'تسجيل مستقل',duration:'1:42',url:'https://upload.wikimedia.org/wikipedia/commons/a/a9/Muslim_calling_to_prayer.ogg',source:'https://commons.wikimedia.org/wiki/File:Muslim_calling_to_prayer.ogg',author:'Aishatu98',license:'CC0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',verified:true},
    {id:'azan_ccby',name:'أذان كامل - تسجيل مستقل',region:'تسجيل مستقل',duration:'3:03',url:'https://upload.wikimedia.org/wikipedia/commons/8/86/Azan.ogg',source:'https://commons.wikimedia.org/wiki/File:Azan.ogg',author:'Andrewler',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',verified:true},
    {id:'mansour',name:'منصور الزهراني',region:'صوت إضافي',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_mansour_zahrani.mp3',source:'',license:'مصدر خارجي؛ الترخيص غير موثّق',verified:false},
    {id:'ahmad',name:'أحمد النفيس',region:'صوت إضافي',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_ahmad_nafees.mp3',source:'',license:'مصدر خارجي؛ الترخيص غير موثّق',verified:false},
    {id:'hafiz',name:'حافظ مصطفى أوزجان',region:'صوت إضافي',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_mustafa_ozcan.mp3',source:'',license:'مصدر خارجي؛ الترخيص غير موثّق',verified:false},
    {id:'mishary',name:'مشاري راشد العفاسي',region:'صوت إضافي',url:'https://heq-cdn.b-cdn.net/heq_cdn_assets/adhan/adhan_alafasy_standard.mp3',source:'',license:'مصدر خارجي؛ الترخيص غير موثّق',verified:false}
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

  const PUSH_WORKER_URL='https://noor-quran-prayer-push.saadjojidz.workers.dev';
  let pushSyncBusy=false;
  let pushListenerReady=false;

  function countryCode(){
    const value=(localStorage.getItem('prayer_country')||'').trim();
    if(/^DZ$/i.test(value)||/algeria|الجزائر/i.test(value))return 'DZ';
    return /^[A-Z]{2}$/i.test(value)?value.toUpperCase():'';
  }
  async function registerPushSubscription(OneSignal){
    if(pushSyncBusy||localStorage.getItem(KEYS.notify)!=='1')return false;
    const subscription=OneSignal?.User?.PushSubscription;
    const subscriptionId=subscription?.id;
    if(!subscriptionId||subscription.optedIn!==true)return false;
    const latitude=Number(localStorage.getItem('prayer_lat'));
    const longitude=Number(localStorage.getItem('prayer_lon'));
    const grid=$('prayerGrid');
    const timezone=grid?.dataset?.timezone;
    if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||!timezone){
      status('تم الاشتراك، لكن يلزم تحميل مواقيت الصلاة وتحديد الموقع أولاً لإكمال ربط الأذان.');
      return false;
    }
    pushSyncBusy=true;
    try{
      const response=await fetch(PUSH_WORKER_URL+'/register',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          subscriptionId,
          latitude,
          longitude,
          timezone,
          countryCode:countryCode(),
          enabled:true,
          prayers:selectedPrayers()
        })
      });
      if(!response.ok)throw new Error('Cloudflare registration HTTP '+response.status);
      status('تم تفعيل إشعارات الأذان لهذا الجهاز بنجاح.');
      return true;
    }catch(error){
      console.error('[نور القرآن] تعذر تسجيل اشتراك الأذان:',error);
      status('تم الاشتراك في الإشعارات، لكن تعذر ربط الجهاز بخدمة مواقيت الأذان. أعد المحاولة.');
      return false;
    }finally{
      pushSyncBusy=false;
    }
  }
  async function unregisterPushSubscription(OneSignal){
    const subscriptionId=OneSignal?.User?.PushSubscription?.id;
    if(subscriptionId){
      try{
        await fetch(PUSH_WORKER_URL+'/unregister',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({subscriptionId})
        });
      }catch(error){
        console.warn('[نور القرآن] تعذر إلغاء تسجيل الجهاز من خدمة الأذان:',error);
      }
    }
    try{await OneSignal?.User?.PushSubscription?.optOut();}catch(error){
      console.warn('[نور القرآن] تعذر إيقاف اشتراك OneSignal:',error);
    }
  }
  async function waitForSubscriptionId(OneSignal){
    for(let attempt=0;attempt<20;attempt++){
      const subscription=OneSignal?.User?.PushSubscription;
      if(subscription?.id&&subscription.optedIn===true)return subscription.id;
      await new Promise(resolve=>setTimeout(resolve,500));
    }
    return null;
  }
  function watchOneSignal(){
    if(pushListenerReady||!window.noorOneSignalReady)return;
    pushListenerReady=true;
    window.noorOneSignalReady.then(async OneSignal=>{
      const subscription=OneSignal.User.PushSubscription;
      subscription.addEventListener('change',event=>{
        if(event?.current?.optedIn&&localStorage.getItem(KEYS.notify)==='1'){
          registerPushSubscription(OneSignal);
        }
      });
      if(subscription.optedIn===true&&localStorage.getItem(KEYS.notify)==='1'){
        await registerPushSubscription(OneSignal);
      }
    }).catch(error=>{
      console.error('[نور القرآن] OneSignal غير جاهز:',error);
    });
  }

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
    if(localStorage.getItem(KEYS.notify)==='1'&&window.noorOneSignalReady){
      window.noorOneSignalReady.then(registerPushSubscription).catch(()=>{});
    }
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
    syncNativeAdhanAudio();
    const select=$('adhanVoiceSelect');
    if(select)select.value=currentVoice.id;
    const name=$('adhanSelectedName');
    if(name)name.textContent=currentVoice.name;
    if(save)localStorage.setItem(KEYS.voice,currentVoice.id);
    loadVoiceSource(currentVoice);
  }
  async function downloadVoice(voiceOverride){
    const voice=voiceOverride||currentVoice||AUDIO_CHOICES[0];
    const button=voiceOverride?null:$('btnDownloadAdhan');
    if(!navigator.onLine){
      status('يلزم الاتصال بالإنترنت لتحميل الأذان لأول مرة.');
      return false;
    }
    if(button){button.disabled=true;button.textContent='جارٍ التحميل…';}
    status('جارٍ تحميل أذان '+voice.name+' وحفظه في ذاكرة التطبيق…');
    if(window.NoorAndroid && typeof window.NoorAndroid.cacheAdhanAudio==='function'){
      try{
        if(!window.NoorAndroid.isAdhanAudioCached(voice.id)){
          window.NoorAndroid.cacheAdhanAudio(voice.id,voice.url);
          let ready=false;
          let lastState='downloading';
          for(let i=0;i<320;i++){
            await new Promise(resolve=>setTimeout(resolve,500));
            if(window.NoorAndroid.isAdhanAudioCached(voice.id)){ready=true;break;}
            if(typeof window.NoorAndroid.getAdhanAudioDownloadStatus==='function'){
              lastState=window.NoorAndroid.getAdhanAudioDownloadStatus(voice.id)||'downloading';
              if(lastState==='error'){
                const detail=window.NoorAndroid.getAdhanAudioDownloadError?.(voice.id)||'تحقق من اتصال الإنترنت ومصدر الصوت';
                throw new Error('Native audio download failed: '+detail);
              }
              if(lastState==='success'&&window.NoorAndroid.isAdhanAudioCached(voice.id)){ready=true;break;}
            }
          }
          if(!ready)throw new Error('انتهت مهلة تحميل الأذان. أعد المحاولة؛ آخر حالة: '+lastState);
        }
        syncNativeAdhanAudio();
        status('تم حفظ أذان '+voice.name+' داخل ذاكرة التطبيق ويمكن تشغيله دون إنترنت.');
        return true;
      }catch(error){
        console.error('[نور القرآن] فشل حفظ الأذان في ذاكرة الهاتف:',error);
        status('تعذر حفظ الأذان في ذاكرة الهاتف. أعد المحاولة مع اتصال الإنترنت.');
        return false;
      }finally{
        if(button){button.disabled=false;button.textContent='تحميل للعمل دون إنترنت';}
      }
      return;
    }
    try{
      const cache=await caches.open(CACHE_NAME);
      if(await cache.match(voice.url)){
        status('أذان '+voice.name+' محفوظ ويعمل دون إنترنت.');
        return true;
      }
      const response=await fetch(voice.url,{mode:'cors',cache:'no-store'});
      if(!response.ok)throw new Error('HTTP '+response.status);
      const blob=await response.blob();
      if(!blob.size)throw new Error('Empty audio file');
      await cache.put(voice.url,new Response(blob,{headers:{'Content-Type':response.headers.get('Content-Type')||'audio/mpeg'}}));
      if(currentVoice&&currentVoice.id===voice.id)await loadVoiceSource(voice);
      status('تم تحميل أذان '+voice.name+' وحفظه للعمل دون إنترنت.');
      return true;
    }catch(error){
      console.error('[نور القرآن] فشل تحميل الأذان:',error);
      status('تعذر تحميل الملف من المصدر حالياً. يمكنك الاستماع إليه عبر الإنترنت.');
      return false;
    }finally{
      if(button){button.disabled=false;button.textContent='تحميل للعمل دون إنترنت';}
    }
  }
  async function playAdhan(){
    try{
      if(window.NoorAndroid?.playAdhanNow&&currentVoice&&window.NoorAndroid.isAdhanAudioCached?.(currentVoice.id)){
        window.NoorAndroid.playAdhanNow();
        status('يتم تشغيل الأذان المحفوظ من الهاتف دون إنترنت.');
        return;
      }
      audio.currentTime=0;
      await audio.play();
      status('يتم الآن تشغيل أذان '+(currentVoice?currentVoice.name:'المؤذن المختار')+'.');
    }catch(error){
      status('تعذر تشغيل الصوت. تحقق من الإنترنت أو احفظ التسجيل أولاً.');
    }
  }
  function renderNotificationState(showSuccess=false){
    const osAllowed=window.NoorAndroid?.hasNotificationPermission
      ? window.NoorAndroid.hasNotificationPermission()
      : (!('Notification' in window)||Notification.permission==='granted');
    const enabled=localStorage.getItem(KEYS.notify)==='1'&&osAllowed;
    const card=$('adhanNotifyCard');
    const title=$('adhanNotifyTitle');
    const description=$('adhanNotifyDescription');
    const state=$('adhanNotifyState');
    const buttonText=$('adhanNotifyButtonText');
    const success=$('adhanNotifySuccess');
    if(card)card.classList.toggle('is-enabled',enabled);
    if(title)title.textContent=enabled?'إشعارات الأذان مفعّلة':'فعّل إشعارات الأذان';
    if(description)description.textContent=enabled?'ستصلك تنبيهات الصلوات التي اخترتها على هذا الجهاز.':'سيصلك تنبيه عند دخول وقت الصلاة حتى عندما لا يكون التطبيق مفتوحاً.';
    if(state)state.innerHTML=enabled?'<span class="adhan-state-dot"></span> الإشعارات مفعّلة على هذا الجهاز':'<span class="adhan-state-dot"></span> الإشعارات غير مفعّلة على هذا الجهاز';
    if(buttonText)buttonText.textContent=enabled?'إيقاف الإشعارات':'تفعيل الآن';
    if(success)success.hidden=!(enabled&&showSuccess);
    const setupCard=$('noorSetupNotifyCard');
    const setupTitle=$('noorSetupNotifyTitle');
    const setupDescription=$('noorSetupNotifyDescription');
    const setupState=$('noorSetupNotifyState');
    const setupButtonText=$('noorSetupNotifyButtonText');
    if(setupCard)setupCard.classList.toggle('is-enabled',enabled);
    if(setupTitle)setupTitle.textContent=enabled?'إشعارات الأذان مفعّلة':'فعّل إشعارات الأذان';
    if(setupDescription)setupDescription.textContent=enabled?'ستصلك تنبيهات الصلوات التي اخترتها على هذا الجهاز.':'سيصلك تنبيه عند دخول وقت الصلاة حتى عندما لا يكون التطبيق مفتوحاً.';
    if(setupState)setupState.innerHTML=enabled?'<span class="adhan-state-dot"></span> الإشعارات مفعّلة على هذا الجهاز':'<span class="adhan-state-dot"></span> الإشعارات غير مفعّلة على هذا الجهاز';
    if(setupButtonText)setupButtonText.textContent=enabled?'إيقاف الإشعارات':'تفعيل الآن';
    renderExactAlarmSetupState();
  }
  function renderExactAlarmSetupState(){
    const card=$('noorSetupExactAlarmCard');
    if(!card)return;
    if(!window.NoorAndroid?.hasExactAlarmPermission){
      card.hidden=true;
      return;
    }
    card.hidden=false;
    let allowed=false;
    try{allowed=window.NoorAndroid.hasExactAlarmPermission()===true;}catch(error){}
    card.classList.toggle('is-enabled',allowed);
    const state=$('noorSetupExactAlarmState');
    const button=$('noorSetupEnableExactAlarms');
    if(state)state.textContent=allowed
      ?'المنبّهات الدقيقة مفعّلة على هذا الهاتف.'
      :'الإذن غير مفعّل؛ قد تتأخر التذكيرات إذا لم تسمح به.';
    if(button)button.textContent=allowed?'إعدادات المنبّهات':'تفعيل المنبّهات والتذكيرات';
  }
  function syncControls(){
    $('adhanAutoToggle').checked=localStorage.getItem(KEYS.auto)==='1';
    const setupAuto=$('noorSetupAutoAdhan');
    if(setupAuto)setupAuto.checked=localStorage.getItem(KEYS.auto)==='1';
    $('adhanNotifyToggle').checked=localStorage.getItem(KEYS.notify)==='1';
    renderNotificationState(false);
    const selected=selectedPrayers();
    document.querySelectorAll('[data-adhan-prayer]').forEach(el=>{
      el.checked=selected.includes(el.dataset.adhanPrayer);
    });
  }
  async function enableNotifications(){
    if(window.NoorAndroid?.requestNotificationPermission){
      try{
        if(window.NoorAndroid.hasNotificationPermission()){
          localStorage.setItem(KEYS.notify,'1');
          $('adhanNotifyToggle').checked=true;
          renderNotificationState(true);
          status('إذن إشعارات أندرويد مفعّل على هذا الجهاز.');
          return true;
        }
        const granted=await new Promise(resolve=>{
          let finished=false;
          const done=value=>{if(finished)return;finished=true;window.removeEventListener('noor-android-notification-permission',handler);resolve(value);};
          const handler=event=>done(event?.detail?.granted===true);
          window.addEventListener('noor-android-notification-permission',handler,{once:true});
          window.NoorAndroid.requestNotificationPermission();
          setTimeout(()=>done(false),30000);
        });
        if(!granted){
          localStorage.setItem(KEYS.notify,'0');
          $('adhanNotifyToggle').checked=false;
          renderNotificationState(false);
          status('إذن الإشعارات غير ممنوح. افتح إعدادات التطبيق وفعّل الإشعارات.');
          try{window.NoorAndroid.openNotificationSettings?.();}catch(error){}
          return false;
        }
        localStorage.setItem(KEYS.notify,'1');
        $('adhanNotifyToggle').checked=true;
        renderNotificationState(true);
        status('تم تفعيل إذن إشعارات الأذان على هذا الهاتف.');
        return true;
      }catch(error){
        console.error('[نور القرآن] تعذر طلب إذن إشعارات أندرويد:',error);
        status('تعذر طلب إذن الإشعارات من أندرويد.');
        return false;
      }
    }
    if(!window.noorOneSignalReady){
      status('خدمة الإشعارات لم تجهز بعد. أعد المحاولة بعد لحظات.');
      return false;
    }
    try{
      const OneSignal=await window.noorOneSignalReady;
      if(!OneSignal.Notifications.isPushSupported()){
        status('إشعارات Push غير مدعومة في هذا المتصفح أو هذا الوضع.');
        return false;
      }
      await OneSignal.Notifications.requestPermission();
      if(!OneSignal.Notifications.permission){
        status('لم يتم منح إذن الإشعارات. يمكنك تفعيله من إعدادات المتصفح.');
        return false;
      }
      await OneSignal.User.PushSubscription.optIn();
      const subscriptionId=await waitForSubscriptionId(OneSignal);
      if(!subscriptionId){
        status('تم السماح بالإشعارات، لكن لم يصل اشتراك الجهاز من OneSignal بعد. أعد المحاولة.');
        return false;
      }
      $('adhanNotifyToggle').checked=true;
      localStorage.setItem(KEYS.notify,'1');
      const registered=await registerPushSubscription(OneSignal);
      if(!registered){
        localStorage.setItem(KEYS.notify,'0');
        $('adhanNotifyToggle').checked=false;
        renderNotificationState(false);
        return false;
      }
      renderNotificationState(true);
      status('تم تفعيل إشعارات الأذان بنجاح على هذا الجهاز.');
      return true;
    }catch(error){
      console.error('[نور القرآن] فشل تفعيل إشعارات Push:',error);
      status('تعذر تفعيل إشعارات الأذان. تحقق من الاتصال ثم أعد المحاولة.');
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
      let attempted=false;
      if(localStorage.getItem(KEYS.auto)==='1'&&!document.hidden){
        attempted=true;
        try{
          audio.currentTime=0;
          await audio.play();
        }catch(error){
          status('حان وقت صلاة '+prayerName+'؛ لم يسمح المتصفح بالتشغيل التلقائي. اضغط استمع للأذان مرة واحدة.');
        }
      }
      if(localStorage.getItem(KEYS.notify)==='1'&&'Notification' in window&&Notification.permission==='granted'){
        attempted=true;
        try{
          const options={body:'حيّ على الصلاة، حيّ على الفلاح',icon:'./icons/icon-192.png',tag:alertKey};
          if('serviceWorker' in navigator){
            const registration=await navigator.serviceWorker.ready;
            await registration.showNotification('حان وقت صلاة '+prayerName,options);
          }else{
            new Notification('حان وقت صلاة '+prayerName,options);
          }
        }catch(error){
          console.warn('[نور القرآن] تعذر إرسال إشعار الصلاة:',error);
        }
      }
      if(attempted)localStorage.setItem(alertKey,'1');
    }finally{
      alertBusy=false;
    }
  }
  function zonedPrayerTimestamp(year,month,day,hour,minute,timeZone){
    const utc=Date.UTC(year,month-1,day,hour,minute,0);
    const parts=new Intl.DateTimeFormat('en-GB',{
      timeZone,year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
    }).formatToParts(new Date(utc));
    const p={};parts.forEach(x=>{if(x.type!=='literal')p[x.type]=Number(x.value);});
    const represented=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
    return utc-(represented-utc);
  }
  function syncNativeAdhanAudio(){
    if(!window.NoorAndroid?.setAdhanAudio||!currentVoice)return;
    try{window.NoorAndroid.setAdhanAudio(currentVoice.id,currentVoice.url);}catch(error){
      console.warn('[نور القرآن] تعذر مزامنة صوت الأذان مع Android:',error);
    }
  }
  function syncNativeAdhanSchedule(){
    if(!window.NoorAndroid?.schedulePrayerAlarms)return;
    const grid=$('prayerGrid');
    if(!grid||!grid.dataset.timezone)return;
    const autoEnabled=localStorage.getItem(KEYS.auto)==='1';
    const notifyEnabled=localStorage.getItem(KEYS.notify)==='1';
    const items=[];
    if(autoEnabled||notifyEnabled){
      const entries=window.noorPrayerCalendarData;
      const timeZone=window.noorPrayerCalendarTimezone||grid.dataset.timezone;
      if(Array.isArray(entries)&&entries.length){
        let today;
        try{today=getTimeParts(timeZone);}catch{return;}
        const selected=new Set(selectedPrayers());
        const byDate=new Map();
        entries.forEach(entry=>{
          const g=entry?.date?.gregorian;
          if(!g||!entry.timings)return;
          const key=String(g.year)+'-'+String(g.month?.number||g.month).padStart(2,'0')+'-'+String(g.day).padStart(2,'0');
          byDate.set(key,entry);
        });
        for(let offset=0;offset<30;offset++){
          const date=new Date(Date.UTC(Number(today.year),Number(today.month)-1,Number(today.day)+offset));
          const y=date.getUTCFullYear(),m=date.getUTCMonth()+1,d=date.getUTCDate();
          const entry=byDate.get(y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'));
          if(!entry)continue;
          for(const id of ['Fajr','Dhuhr','Asr','Maghrib','Isha']){
            if(!selected.has(id))continue;
            const raw=entry.timings[id];
            const match=String(raw||'').match(/^(\d{1,2}):(\d{2})/);
            if(!match)continue;
            const timestamp=zonedPrayerTimestamp(y,m,d,Number(match[1]),Number(match[2]),timeZone);
            if(timestamp>Date.now()+5000){
              items.push({timestamp,prayerId:id,prayerName:({Fajr:'الفجر',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'})[id],playAdhan:autoEnabled});
            }
          }
        }
      }
    }
    try{window.NoorAndroid.schedulePrayerAlarms(JSON.stringify(items));}catch(error){
      console.warn('[نور القرآن] تعذر مزامنة مواقيت الصلاة مع Android:',error);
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

  function renderAdhanLibrary(filter=''){
    const grid=$('adhanLibraryGrid');
    if(!grid)return;
    const q=String(filter||'').trim().toLocaleLowerCase('ar');
    const rows=AUDIO_CHOICES.filter(v=>[v.name,v.region,v.author||''].join(' ').toLocaleLowerCase('ar').includes(q));
    const count=$('adhanLibraryCount');
    if(count)count.textContent=rows.length+' أصوات';
    grid.innerHTML=rows.map(v=>{
      const chosen=currentVoice&&currentVoice.id===v.id;
      const source=v.source?'<a href="'+v.source+'" target="_blank" rel="noopener">المصدر</a>':'<span>مصدر خارجي</span>';
      const license=v.verified?'<a href="'+v.licenseUrl+'" target="_blank" rel="noopener">'+v.license+'</a>':v.license;
      return '<article class="adhan-library-item'+(chosen?' is-selected':'')+'" data-adhan-library-id="'+v.id+'">'+
        '<div class="adhan-library-item-top"><span class="adhan-library-region">'+v.region+'</span><span class="adhan-library-duration">'+(v.duration||'صوت كامل')+(v.size?' · '+v.size:'')+'</span></div>'+
        '<h4>'+v.name+'</h4><p class="adhan-library-author">'+(v.author?'التسجيل: '+v.author:'')+'</p>'+
        '<div class="adhan-library-license">'+license+'</div>'+
        '<div class="adhan-library-item-actions"><button type="button" class="btn-primary" data-adhan-select="'+v.id+'">'+(chosen?'الصوت المختار':'اختيار الصوت')+'</button><button type="button" class="btn-secondary" data-adhan-preview="'+v.id+'">استماع</button><button type="button" class="btn-secondary" data-adhan-download="'+v.id+'">حفظ</button></div>'+
        '<div class="adhan-library-source">'+source+'</div></article>';
    }).join('')||'<p class="adhan-library-empty">لا توجد نتائج مطابقة.</p>';
  }
  $('adhanLibrarySearch')?.addEventListener('input',event=>renderAdhanLibrary(event.target.value));
  $('adhanLibraryGrid')?.addEventListener('click',async event=>{
    const select=event.target.closest('[data-adhan-select]');
    const preview=event.target.closest('[data-adhan-preview]');
    const download=event.target.closest('[data-adhan-download]');
    const id=(select||preview||download)?.dataset.adhanSelect||(preview?.dataset.adhanPreview)||(download?.dataset.adhanDownload);
    if(!id)return;
    const voice=getVoice(id);
    if(select){setVoice(id);renderAdhanLibrary($('adhanLibrarySearch')?.value||'');status('تم اختيار '+voice.name+' للأذان.');return;}
    if(preview){setVoice(id);await loadVoiceSource(voice);await playAdhan();renderAdhanLibrary($('adhanLibrarySearch')?.value||'');return;}
    if(download){download.disabled=true;download.textContent='جارٍ الحفظ…';await downloadVoice(voice);download.disabled=false;download.textContent='حفظ';}
  });
  let licensedLibraryBusy=false;
  async function downloadAllLicensedVoices(automatic=false){
    if(licensedLibraryBusy)return false;
    const list=AUDIO_CHOICES.filter(v=>v.verified===true);
    if(!navigator.onLine){
      status('مكتبة الأذان المرخّصة: اتصل بالإنترنت وسيبدأ التحميل تلقائياً.');
      return false;
    }
    licensedLibraryBusy=true;
    const button=$('btnDownloadAllAdhan');
    if(button){button.disabled=true;button.textContent='جارٍ تحميل المكتبة…';}
    let completed=0;
    try{
      for(let i=0;i<list.length;i++){
        const voice=list[i];
        const nativeReady=window.NoorAndroid?.isAdhanAudioCached?.(voice.id)===true;
        let browserReady=false;
        if(!window.NoorAndroid){
          try{const cache=await caches.open(CACHE_NAME);browserReady=!!(await cache.match(voice.url));}catch(_){}
        }
        if(nativeReady||browserReady){completed++;continue;}
        status((automatic?'تحميل تلقائي للأصوات المرخّصة: ':'جارٍ تحميل الأصوات المرخّصة: ')+(i+1)+' من '+list.length+' — '+voice.name);
        const ok=await downloadVoice(voice);
        if(!ok)throw new Error('تعذر تحميل '+voice.name+'؛ أعد المحاولة عند توفر اتصال مستقر.');
        completed++;
        status('تم حفظ '+completed+' من '+list.length+' أصوات مرخّصة.');
      }
      localStorage.setItem('noor-adhan-library-auto-v1','1');
      status('اكتمل تحميل جميع الأصوات المرخّصة ('+completed+' صوتاً). أصبحت محفوظة للعمل دون إنترنت.');
      return true;
    }catch(error){
      console.error('[نور القرآن] لم يكتمل تحميل مكتبة الأذان:',error);
      status((error?.message||'توقف تحميل مكتبة الأذان.')+' ستُستكمل الأصوات الناقصة لاحقاً.');
      return false;
    }finally{
      licensedLibraryBusy=false;
      if(button){button.disabled=false;button.textContent='تحميل الأصوات المرخّصة كاملة';}
    }
  }
  window.noorDownloadAllLicensedAdhan=downloadAllLicensedVoices;
  $('btnDownloadAllAdhan')?.addEventListener('click',()=>downloadAllLicensedVoices(false));
  $('noorSetupDownloadAllAdhan')?.addEventListener('click',async event=>{
    const button=event.currentTarget;
    const note=$('noorSetupAudioDownloadStatus');
    button.disabled=true;
    button.textContent='جارٍ تحميل الأصوات…';
    if(note)note.textContent='يتم الآن حفظ الأصوات المرخّصة على الهاتف. أبقِ التطبيق مفتوحاً حتى يكتمل التحميل.';
    const ok=await downloadAllLicensedVoices(false);
    button.disabled=false;
    button.textContent=ok?'اكتمل تحميل الأصوات':'إعادة محاولة التحميل';
    if(note)note.textContent=ok?'تم حفظ جميع الأصوات المرخّصة ويمكنك استخدامها دون إنترنت.':'لم يكتمل التحميل؛ تحقق من الإنترنت ثم أعد المحاولة.';
  });
  $('btnPlayAdhan').addEventListener('click',playAdhan);
  $('btnStopAdhan').addEventListener('click',()=>{
    try{window.NoorAndroid?.stopAdhan?.();}catch(error){}
    audio.pause();
    audio.currentTime=0;
    status('تم إيقاف الأذان.');
  });
  $('btnDownloadAdhan').addEventListener('click',downloadVoice);
  $('adhanVoiceSelect').addEventListener('change',async event=>{
    setVoice(event.target.value);
    if(localStorage.getItem(KEYS.auto)==='1'&&window.NoorAndroid?.isAdhanAudioCached&&!window.NoorAndroid.isAdhanAudioCached(currentVoice.id)){
      await downloadVoice();
    }
  });
  $('adhanAutoToggle').addEventListener('change',async event=>{
    localStorage.setItem(KEYS.auto,event.target.checked?'1':'0');
    if(event.target.checked){
      try{window.NoorAndroid?.requestExactAlarmPermission?.();}catch(error){}
      if(window.NoorAndroid?.isAdhanAudioCached&&!window.NoorAndroid.isAdhanAudioCached(currentVoice.id)){
        if(navigator.onLine){
          await downloadVoice();
        }else{
          status('لضمان تشغيل الأذان دون إنترنت والهاتف مقفل، حمّل صوت الأذان مرة واحدة عند توفر الإنترنت.');
        }
      }
    }
    syncNativeAdhanSchedule();
  });
  $('adhanNotifyToggle').addEventListener('change',async event=>{
    if(event.target.checked){
      await enableNotifications();
    }else{
      localStorage.setItem(KEYS.notify,'0');
      if(window.noorOneSignalReady){
        window.noorOneSignalReady.then(unregisterPushSubscription).catch(()=>{});
      }
    }
    syncNativeAdhanSchedule();
  });
  document.querySelectorAll('[data-adhan-prayer]').forEach(el=>el.addEventListener('change',()=>{savePrayers();syncNativeAdhanSchedule();}));
  $('noorSetupEnableLocation')?.addEventListener('click',()=>{
    const state=$('noorSetupLocationState');
    const nav=document.querySelector('.nav-btn[data-target="view-prayer"]')||document.querySelector('[data-target="view-prayer"]');
    nav?.click();
    if(!navigator.geolocation){
      if(state)state.textContent='هذا الجهاز لا يتيح تحديد الموقع تلقائياً؛ يمكنك اختيار المدينة من قسم مواقيت الصلاة.';
      return;
    }
    if(state)state.textContent='جارٍ طلب إذن الموقع من الهاتف…';
    window.dispatchEvent(new Event('noor-request-location'));
  });
  $('noorSetupEnableNotifications')?.addEventListener('click',()=>{
    // Reuse the single, fully permission-aware notification flow from the Adhan section.
    $('btnEnableAdhanNotifications')?.click();
  });
  $('noorSetupAutoAdhan')?.addEventListener('change',event=>{
    const toggle=$('adhanAutoToggle');
    if(!toggle)return;
    toggle.checked=event.target.checked;
    toggle.dispatchEvent(new Event('change',{bubbles:true}));
  });
  $('noorSetupEnableExactAlarms')?.addEventListener('click',()=>{
    if(!window.NoorAndroid?.requestExactAlarmPermission){
      const state=$('noorSetupExactAlarmState');
      if(state)state.textContent='هذا الإعداد متاح في نسخة Android فقط.';
      return;
    }
    if(window.NoorAndroid.hasExactAlarmPermission?.()){
      const state=$('noorSetupExactAlarmState');
      if(state)state.textContent='المنبّهات الدقيقة مفعّلة بالفعل على هذا الهاتف.';
      renderExactAlarmSetupState();
      return;
    }
    try{
      window.NoorAndroid.requestExactAlarmPermission();
      const state=$('noorSetupExactAlarmState');
      if(state)state.textContent='افتح صفحة Android واسمح بـ «المنبّهات والتذكيرات»، ثم ارجع إلى التطبيق.';
    }catch(error){
      const state=$('noorSetupExactAlarmState');
      if(state)state.textContent='تعذر فتح إعداد المنبّهات. افتح إعدادات التطبيق يدوياً.';
    }
  });
  $('btnScheduleOfflineAdhanTest')?.addEventListener('click',()=>{
    const output=$('adhanOfflineTestStatus');
    const button=$('btnScheduleOfflineAdhanTest');
    if(!window.NoorAndroid?.scheduleAdhanOfflineTest){
      if(output)output.textContent='اختبار الأذان بعد إغلاق التطبيق متاح في نسخة Android فقط.';
      return;
    }
    try{
      const result=window.NoorAndroid.scheduleAdhanOfflineTest();
      if(result==='notifications_disabled'){
        if(output)output.textContent='فعّل إشعارات نور القرآن من إعدادات الهاتف أولاً، ثم أعد الاختبار.';
      }else if(result==='audio_missing'){
        if(output)output.textContent='صوت الأذان غير محفوظ بعد. حمّل صوتاً على الهاتف ثم أعد الاختبار.';
      }else if(result==='alarm_unavailable'){
        if(output)output.textContent='تعذر الوصول إلى منبّه Android. أعد تشغيل التطبيق وحاول مجدداً.';
      }else if(result==='scheduled_exact'||result==='scheduled_approx'){
        const at=new Date(Date.now()+30000).toLocaleTimeString('ar-DZ',{hour:'2-digit',minute:'2-digit'});
        if(output)output.textContent=result==='scheduled_exact'
          ? 'تمت الجدولة بعد 30 ثانية للساعة '+at+'. افصل الإنترنت الآن، ثم أغلق التطبيق من شاشة التطبيقات الأخيرة وانتظر. سيظهر إشعار تجربة الأذان ويشتغل الصوت.'
          : 'تمت الجدولة للساعة '+at+'، لكن إذن المنبّهات الدقيقة غير مفعّل وقد يتأخر التنبيه. فعّل «المنبّهات والتذكيرات» للحصول على اختبار أدق.';
        if(button)button.textContent='تمت جدولة الاختبار';
      }else if(output){
        output.textContent='لم نتمكن من جدولة الاختبار. تحقق من الأذونات ثم أعد المحاولة.';
      }
    }catch(error){
      console.error('[نور القرآن] تعذر جدولة اختبار الأذان:',error);
      if(output)output.textContent='حدث خطأ أثناء جدولة الاختبار. أعد المحاولة.';
    }
  });
  $('btnEnableAdhanNotifications').addEventListener('click',async()=>{
    if(localStorage.getItem(KEYS.notify)==='1'){
      localStorage.setItem(KEYS.notify,'0');
      $('adhanNotifyToggle').checked=false;
      renderNotificationState(false);
      if(window.noorOneSignalReady)window.noorOneSignalReady.then(unregisterPushSubscription).catch(()=>{});
      status('تم إيقاف إشعارات الأذان على هذا الجهاز.');
      syncNativeAdhanSchedule();
      return;
    }
    await enableNotifications();
    syncNativeAdhanSchedule();
  });
  window.addEventListener('noor-android-notification-permission',event=>{
    if(event?.detail?.granted===true){
      localStorage.setItem(KEYS.notify,'1');
      const toggle=$('adhanNotifyToggle');
      if(toggle)toggle.checked=true;
      renderNotificationState(true);
      syncNativeAdhanSchedule();
      status('تم السماح بإشعارات نور القرآن على هذا الهاتف.');
    }else{
      localStorage.setItem(KEYS.notify,'0');
      const toggle=$('adhanNotifyToggle');
      if(toggle)toggle.checked=false;
      renderNotificationState(false);
      syncNativeAdhanSchedule();
    }
  });
  window.addEventListener('noor-prayer-calendar-updated',syncNativeAdhanSchedule);
  window.addEventListener('noor-prayer-times-updated',()=>{
    checkPrayerTimes();
    syncNativeAdhanSchedule();
    if(localStorage.getItem(KEYS.notify)==='1'&&window.noorOneSignalReady){
      window.noorOneSignalReady.then(registerPushSubscription).catch(()=>{});
    }
  });
  window.addEventListener('online',()=>{
    if(currentVoice){loadVoiceSource(currentVoice);if(localStorage.getItem(KEYS.auto)==='1'&&window.NoorAndroid?.isAdhanAudioCached&&!window.NoorAndroid.isAdhanAudioCached(currentVoice.id))downloadVoice();}
    // The default adhan is bundled with Android; the optional voice library is user-initiated only.
  });
  window.addEventListener('noor-android-resumed',()=>{
    renderNotificationState(false);
    renderExactAlarmSetupState();
    syncNativeAdhanSchedule();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkPrayerTimes();});
  // First-run setup gate: show once, then keep it dismissed permanently.
  const setupGate=$('noorPrayerSetupGate');
  if(setupGate){
    const setupKey='noor-prayer-setup-completed-v1';
    const doneButton=$('noorPrayerSetupDone');
    const skipButton=$('noorPrayerSetupOffline');
    let setupFinishing=false;
    const finishSetup=async(saveChoices)=>{
      if(setupFinishing)return;
      setupFinishing=true;
      if(doneButton){doneButton.disabled=true;doneButton.classList.add('is-saving');doneButton.textContent='جارٍ حفظ الإعدادات…';}
      if(skipButton)skipButton.disabled=true;
      const setupStatus=$('noorPrayerSetupStatus');
      if(setupStatus)setupStatus.textContent='جارٍ حفظ اختياراتك وتجهيز التطبيق…';
      try{
        if(saveChoices){
          const chosen=[...document.querySelectorAll('[data-setup-prayer]:checked')].map(el=>el.dataset.setupPrayer);
          const finalChoices=chosen.length?chosen:DEFAULT_PRAYERS;
          localStorage.setItem(KEYS.prayers,JSON.stringify(finalChoices));
          document.querySelectorAll('[data-adhan-prayer]').forEach(el=>{el.checked=finalChoices.includes(el.dataset.adhanPrayer);});
          const voice=$('noorSetupAdhanVoice');
          if(voice&&AUDIO_CHOICES.some(item=>item.id===voice.value))setVoice(voice.value);
          const auto=$('noorSetupAutoAdhan');
          if(auto){const toggle=$('adhanAutoToggle');if(toggle&&toggle.checked!==auto.checked){toggle.checked=auto.checked;toggle.dispatchEvent(new Event('change',{bubbles:true}));}}
          if(localStorage.getItem(KEYS.notify)==='1'&&window.noorOneSignalReady){window.noorOneSignalReady.then(registerPushSubscription).catch(()=>{});}
        }
        // Brief confirmation animation is for saving preferences only, not audio downloads.
        await new Promise(resolve=>setTimeout(resolve,700));
        localStorage.setItem(setupKey,'1');
        setupGate.hidden=true;
        document.body.classList.remove('noor-prayer-setup-open');
        status(saveChoices?'تم حفظ إعداداتك بنجاح.':'تم تخطي الإعداد الأول. يمكنك تعديل التنبيهات لاحقاً من داخل التطبيق.');
      }catch(error){
        console.error('[نور القرآن] تعذر حفظ إعداد البداية:',error);
        setupFinishing=false;
        if(doneButton){doneButton.disabled=false;doneButton.classList.remove('is-saving');doneButton.textContent='إعادة محاولة الحفظ والمتابعة';}
        if(skipButton)skipButton.disabled=false;
        if(setupStatus)setupStatus.textContent='لم يتم حفظ الإعدادات. تحقق من مساحة التخزين ثم أعد المحاولة.';
      }
    };
    doneButton?.addEventListener('click',()=>finishSetup(true));
    skipButton?.addEventListener('click',()=>finishSetup(false));
    const setupVoice=$('noorSetupAdhanVoice');
    if(setupVoice)setupVoice.addEventListener('change',()=>{if(AUDIO_CHOICES.some(item=>item.id===setupVoice.value))setVoice(setupVoice.value);});
    document.querySelectorAll('[data-setup-prayer]').forEach(el=>{
      const selected=selectedPrayers();
      el.checked=selected.includes(el.dataset.setupPrayer);
    });
    const needsSetup=localStorage.getItem(setupKey)!=='1';
    setupGate.hidden=!needsSetup;
    document.body.classList.toggle('noor-prayer-setup-open',needsSetup);
  }
  watchOneSignal();
  const savedVoice=localStorage.getItem(KEYS.voice)||'beautiful_cc0';
  setVoice(savedVoice,false);
  // On a fresh Android install, enable local adhan playback and cache the selected
  // open-licensed recording automatically when internet is available.
  if(window.NoorAndroid && localStorage.getItem(KEYS.auto)===null){
    localStorage.setItem(KEYS.auto,'1');
  }
  const select=$('adhanVoiceSelect');
  if(select){select.innerHTML=AUDIO_CHOICES.map(v=>'<option value="'+v.id+'">'+v.name+'</option>').join('');select.value=currentVoice.id;}
  renderAdhanLibrary();
  syncControls();
  if(window.NoorAndroid && localStorage.getItem(KEYS.auto)==='1' && navigator.onLine &&
     window.NoorAndroid.isAdhanAudioCached && !window.NoorAndroid.isAdhanAudioCached(currentVoice.id)){
    setTimeout(()=>downloadVoice(),1200);
  }
  // Download the complete open-licensed library automatically once, then only retry missing files.
  if(localStorage.getItem('noor-adhan-library-auto-v1')!=='1' && navigator.onLine){
    setTimeout(()=>downloadAllLicensedVoices(true),3500);
  }
  syncNativeAdhanSchedule();
  setInterval(checkPrayerTimes,5000);
  checkPrayerTimes();
})();