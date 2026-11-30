/* Wallet-PRO: modulo notifiche separato, inizializzato dopo il database. */
window.walletProStartNotifications=function(){

/* Wallet-PRO 1.0: promemoria locali iOS con Capacitor 7, senza OneSignal. */
(function(){'use strict';
 const KEY='walletpro_notify_settings_v1', REM='walletpro_simple_v2', IDS='lanna_ios_notification_ids_v1';
 const $=id=>document.getElementById(id);
 let prefs;try{prefs=Object.assign({onOpen:true,onDevice:false},JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){prefs={onOpen:true,onDevice:false}}
 const tr=t=>window.LannaLocale?.text(t)??t;
 const status=t=>{$('wpNotifyStatus').textContent=tr(t)};
 const store=()=>window.safeSet(KEY,JSON.stringify(prefs));
 const read=()=>{try{return JSON.parse(localStorage.getItem(REM)||'{}').reminders||[]}catch(e){return []}};
 const oldIds=()=>{try{return JSON.parse(localStorage.getItem(IDS)||'[]').filter(Number.isInteger)}catch(e){return []}};
 const day=(y,m,d)=>new Date(y,m,d,12,0,0,0);
 const fmt=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 function occurs(x,d){
   const y=d.getFullYear(),m=d.getMonth(),date=fmt(d),last=new Date(y,m+1,0).getDate();
   if(x.type==='once')return x.date===date;
   if(x.type==='yearly'){
     const parts=String(x.date||'').split('-').map(Number);
     return parts.length===3&&parts[1]===m+1&&Math.min(parts[2],last)===d.getDate();
   }
   if(x.type==='weekly'){
     const base=new Date(String(x.date||'')+'T12:00:00');
     return Number.isFinite(base.getTime())&&d>=base&&Math.round((d-base)/86400000)%7===0;
   }
   const n=Number(x.day);
   return x.type==='monthly'&&Number.isInteger(n)&&n>=1&&n<=31&&Math.min(n,last)===d.getDate();
 }
 function dueTomorrow(){const n=new Date(),t=day(n.getFullYear(),n.getMonth(),n.getDate()+1);return read().filter(x=>occurs(x,t))}
 function draw(){const due=dueTomorrow(),el=$('wpNotifyDue');el.replaceChildren();if(!prefs.onOpen||!due.length)return;
   const box=document.createElement('div');box.className='wp-notify-due';const title=document.createElement('strong');title.textContent=due.length===1?tr('Hai una scadenza domani'):(window.LannaLocale?.dueCount(due.length)??('Hai '+due.length+' scadenze domani'));box.append(title);
   due.forEach(x=>{const row=document.createElement('div');row.setAttribute('data-lanna-user-text','');row.textContent=String(x.name||tr('Scadenza'));row.style.marginTop='6px';box.append(row)});el.append(box);
 }
 async function getPush(){
  if(!navigator.onLine)throw new Error('Connessione Internet necessaria per OneSignal.');
  if(!window.isSecureContext)throw new Error('Apri Wallet-PRO dal sito HTTPS.');
  if(!('serviceWorker' in navigator)||!('Notification' in window))throw new Error('Su iPhone apri Wallet-PRO dalla schermata Home.');
  if(window.walletProOneSignalLoadError)throw new Error('SDK OneSignal non scaricato: verifica rete o blocchi contenuti e ricarica.');
  if(!window.walletProOneSignalReady)throw new Error('Configurazione OneSignal non caricata.');
  let timer;try{return await Promise.race([window.walletProOneSignalReady,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('SDK OneSignal non inizializzato: verifica Internet e ricarica.')),30000)})]);}finally{clearTimeout(timer);}
 }
 const toggle=$('wpNotifyDevice'); let busy=false, observed=null;
 // A saved choice is not proof of a server subscription. Never overwrite it during refresh.
 function actual(os){return !!(os.User.PushSubscription.optedIn&&os.User.PushSubscription.id)}
 function sync(os){if(busy)return;toggle.checked=!!prefs.onDevice;
  if(prefs.onDevice)status(actual(os)?'OneSignal attivo: dispositivo iscritto.':'Attivazione salvata; iscrizione push non ancora confermata. Tocca la spunta per riprovare disattivando e riattivando.');
  else status(actual(os)?'Disattivazione salvata; iscrizione ancora presente.':'OneSignal disattivato.');}
 function watch(os){if(observed===os)return;observed=os;os.User.PushSubscription.addEventListener('change',()=>sync(os));}
 $('wpNotifyOpen').checked=!!prefs.onOpen;toggle.checked=!!prefs.onDevice;
 $('wpNotifyOpen').addEventListener('change',function(){prefs.onOpen=this.checked;store();draw()});
 toggle.addEventListener('change',async function(){
  const desired=toggle.checked;busy=true;toggle.disabled=true;prefs.onDevice=desired;prefs.pushChoiceExplicit=true;store();
  try{const os=observed||await getPush();watch(os);
   if(desired){status('Attivazione OneSignal in corso…');await os.Notifications.requestPermission();
    if(Notification.permission!=='granted')throw new Error('Autorizzazione notifiche non concessa.');
    await os.User.PushSubscription.optIn();
   }else{await os.User.PushSubscription.optOut();}
   busy=false;sync(os);
  }catch(e){status('Preferenza salvata; '+(e.message||String(e)));}
  finally{busy=false;toggle.disabled=false;toggle.checked=!!prefs.onDevice;}
 });
 $('wpNotifyTest').addEventListener('click',async function(){try{const os=await getPush();status(actual(os)?'Dispositivo iscritto. Invia una vera push dalla dashboard OneSignal.':'Dispositivo non iscritto. Verifica autorizzazione e attivazione.');}catch(e){status('Prova push non disponibile: '+(e.message||String(e)));}});
 async function refresh(){if(!navigator.onLine||busy)return;busy=true;try{const os=await getPush();watch(os);
  
  if(!prefs.pushChoiceExplicit&&actual(os)){prefs.onDevice=true;store();}
  busy=false;sync(os);
 }catch(e){status('Preferenza salvata; '+(e.message||String(e)));}finally{busy=false;}}
 if(navigator.onLine)refresh();else status('OneSignal: stato salvato; verifica disponibile online.');
 window.addEventListener('online',refresh);window.addEventListener('focus',refresh);
 window.LannaResetNotifications=async()=>{if(prefs.onDevice||observed?.User.PushSubscription.optedIn){const os=await getPush();await os.User.PushSubscription.optOut();if(os.User.PushSubscription.optedIn)throw Error('Disattivazione push non verificata');}prefs.onDevice=false;store();toggle.checked=false;};
 draw();window.addEventListener('lanna:language-changed',draw);window.addEventListener('walletpro:reminders-changed',draw);document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw()});

})();

};
