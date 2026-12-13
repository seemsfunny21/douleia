/* Δρομολόγια: browser Web Push. No service keys or private VAPID keys are shipped. */
(() => {
 "use strict";
function startupPushNotice(key,openSettings,enabled){
 const id="startup-push-notice";let hidden=false;try{hidden=localStorage.getItem(key)==="1"}catch{}
 if(enabled){document.getElementById(id)?.remove();return}
 if(hidden||document.getElementById(id)||window.__pushNoticeDismissed||!document.body)return;
 const box=document.createElement("aside");box.id=id;box.setAttribute("aria-label","Ειδοποιήσεις");box.style.cssText="position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(3,10,20,.62);backdrop-filter:blur(5px);box-sizing:border-box";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");const panel=document.createElement("div");panel.style.cssText="width:min(100%,380px);box-sizing:border-box;background:#10263e;color:#f5faff;border:1px solid #3998ff;border-radius:20px;padding:20px;display:grid;gap:14px;text-align:center;box-shadow:0 0 30px #3998ff66,0 12px 50px #0009;font:14px system-ui";
 const title=document.createElement("strong");title.textContent="🔕 Οι ειδοποιήσεις είναι ανενεργές";const row=document.createElement("div");row.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:6px";
 const label=document.createElement("label"),check=document.createElement("input");check.type="checkbox";label.style.cssText="display:flex;align-items:center;gap:6px;font-size:12px";label.append(check,document.createTextNode("Να μην εμφανιστεί ξανά"));
 function dismiss(){if(check.checked)try{localStorage.setItem(key,"1")}catch{}window.__pushNoticeDismissed=true;box.remove()}
 for(const [name,fn] of [["Ενεργοποίηση",()=>{dismiss();openSettings()}],["Αργότερα",dismiss]]){const b=document.createElement("button");b.type="button";b.textContent=name;b.style.cssText="background:#215780;color:white;border:1px solid #659bc1;border-radius:8px;padding:8px;font:inherit;cursor:pointer";b.onclick=fn;row.append(b)}
 const info=document.createElement("p");info.textContent="Ενημερώσεις για αναχωρήσεις, καθυστερήσεις και εκκρεμείς αφίξεις δρομολογίων.";info.style.cssText="margin:0;color:#d4e5f5;line-height:1.5";title.style.cssText="font-size:17px;line-height:1.3";label.style.justifyContent="center";panel.append(title,info,row,label);box.append(panel);if(panel.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches)panel.animate([{opacity:0,transform:"scale(.94)"},{opacity:1,transform:"scale(1)"}],{duration:220,easing:"ease-out"});document.body.append(box);
}
 const API="https://oikcdjnxkmgrpyedxera.supabase.co/functions/v1/douleia-push";
 const STORAGE="douleia.push.device.v1";
 const $=id=>document.getElementById(id);
 const getCredentials=()=>{try{const v=JSON.parse(localStorage.getItem(STORAGE)||"null");return v?.deviceId&&v?.token?v:null;}catch{return null;}};
 const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
 const decode=value=>Uint8Array.from(atob(value.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
 function ensureCredentials(){
  const found=getCredentials();if(found)return found;
  const v={deviceId:crypto.randomUUID(),token:encode(crypto.getRandomValues(new Uint8Array(32)))};
  localStorage.setItem(STORAGE,JSON.stringify(v));return v;
 }
 const supported=()=>window.isSecureContext&&"Notification" in window&&"PushManager" in window&&"serviceWorker" in navigator;
 let busy=false,enabled=false,keyPromise=null,lastTestAt=0,cooldownTimer=null;
 function markTestSent(){
  lastTestAt=Date.now();
  if(cooldownTimer)clearInterval(cooldownTimer);
  cooldownTimer=setInterval(()=>{
   if(Date.now()-lastTestAt>=45000){clearInterval(cooldownTimer);cooldownTimer=null;}
   state($("pushStatus")?.textContent||"");
  },1000);
 }
 function state(note=""){
  const status=$("pushStatus"),enable=$("pushEnable"),test=$("pushTest"),disable=$("pushDisable");
  if(!status)return;
  const permitted=supported()&&Notification.permission==="granted";
  const embedded=window.top!==window.self;
  if($("pushStandalone"))$("pushStandalone").hidden=!(embedded&&!permitted&&!enabled);
  status.textContent=note || (embedded&&!permitted&&!enabled?"Για να δώσεις άδεια ειδοποιήσεων, δοκίμασε Ενεργοποίηση. Αν ο browser την εμποδίσει, άνοιξε τον σύνδεσμο παρακάτω.":!supported()?"Η συσκευή δεν υποστηρίζει Web Push.":enabled?"Push ενεργό · Θα ειδοποιείσαι όταν οδηγός αναχωρεί ή επιστρέφει, καθώς και σε καθυστέρηση.":Notification.permission==="denied"?"Οι ειδοποιήσεις έχουν αποκλειστεί στον browser.":"Ειδοποιήσεις αναχώρησης, άφιξης και καθυστέρησης.");
  enable.hidden=enabled;test.hidden=!enabled;disable.hidden=!enabled;
  enable.disabled=busy;
  enable.title=!supported()?"Πάτησε για οδηγίες υποστήριξης ειδοποιήσεων":"";
  const seconds=Math.max(0,Math.ceil((lastTestAt+45000-Date.now())/1000));
  test.textContent=seconds?"Δοκιμή σε "+seconds+"″":"Δοκιμή push";
  test.disabled=busy||!permitted||seconds>0;disable.disabled=busy;
 }
 async function call(action,data={}){
  const response=await fetch(API,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,...data})});
  let body={};try{body=await response.json();}catch{}
  if(!response.ok||!body.ok)throw new Error(body.error||"Δεν υπάρχει σύνδεση με το Supabase.");
  return body;
 }
 function mountPushPreferences(root,items,read,write){
 if(!root)return;
 const head=document.createElement("strong");head.textContent="Τι ειδοποιήσεις θέλεις;";
 const note=document.createElement("small");note.textContent="Φόρτωση επιλογών…";note.style.display="block";note.setAttribute("role","status");
 const list=document.createElement("div");list.style.cssText="display:grid;gap:5px;margin:8px 0";
 const inputs=items.map(([key,label])=>{const row=document.createElement("label"),caption=document.createElement("span"),input=document.createElement("input");row.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px;border:1px solid #477fbd55;border-radius:8px;font-size:13px;text-align:left";caption.textContent=label;input.type="checkbox";input.disabled=true;input.style.cssText="width:20px;height:20px;margin:0;flex:0 0 20px;accent-color:#69b7ff";row.append(caption,input);list.append(row);return {key,input};});
 const save=document.createElement("button");save.type="button";save.textContent="Αποθήκευση επιλογών";save.style.cssText="width:100%;margin:4px 0 6px";save.disabled=true;
 root.style.cssText="margin-top:12px;padding-top:10px;border-top:1px solid #477fbd55";root.replaceChildren(head,list,save,note);
 let ready=false,busy=false;
 const lock=()=>{save.disabled=!ready||busy;for(const {input} of inputs)input.disabled=!ready||busy};
 const display=values=>{const set=new Set(values||[]);for(const {key,input} of inputs)input.checked=!set.has(key);};
 async function load(){try{const r=await read();if(!root.isConnected)return;display(r.disabled);ready=true;note.textContent="Οι επιλογές ισχύουν για αυτή τη συσκευή.";}catch(e){note.textContent=e.message||"Δεν φορτώθηκαν οι επιλογές.";}finally{lock()}}
 save.onclick=async()=>{if(!ready||busy)return;busy=true;lock();try{const r=await write(inputs.filter(x=>!x.input.checked).map(x=>x.key));display(r.disabled);note.textContent="✓ Αποθηκεύτηκαν.";}catch(e){note.textContent=e.message||"Δεν αποθηκεύτηκαν οι επιλογές.";}finally{busy=false;lock()}};
 void load();
}
 let pushPrefRoot=null;
 function renderPushPrefs(force=false){const button=$("pushDisable");if(!button)return;let root=$("routePushPreferences");if(!root){root=document.createElement("div");root.id="routePushPreferences";button.parentElement.after(root);}if(root===pushPrefRoot&&!force)return;pushPrefRoot=root;const cred=getCredentials();const send=(action,fields={})=>{if(!cred)throw Error("Ενεργοποίησε πρώτα τις ειδοποιήσεις.");return call(action,{...cred,...fields});};mountPushPreferences(root,[["started","Αναχώρηση οδηγού"],["arrived","Άφιξη οδηγού"],["departure","Καθυστέρηση αναχώρησης"],["arrival","Καθυστέρηση άφιξης"]],()=>send("preferences"),disabled=>send("set_preferences",{disabled}));}
 async function getKey(){
  if(!keyPromise)keyPromise=fetch(API,{cache:"no-store"}).then(async r=>{
   if(!r.ok)throw new Error("Η υπηρεσία Push δεν απαντά.");
   const data=await r.json();if(!data.ok||!data.vapidPublicKey)throw new Error("Τα κλειδιά Push δεν έχουν ρυθμιστεί.");
   return data.vapidPublicKey;
  }).catch(e=>{keyPromise=null;throw e});
  return keyPromise;
 }
 async function registration(){
  const reg=await navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"});
  if(reg.active)return reg;
  return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{clearInterval(check);reject(new Error("Η σύνδεση Push καθυστέρησε. Δοκίμασε ξανά."));},12000);const check=setInterval(()=>{if(reg.active){clearTimeout(timer);clearInterval(check);resolve(reg)}},100);});
 }
 async function connect(allowSubscribe){
  const reg=await registration();
  let sub=await reg.pushManager.getSubscription();
  if(!sub&&allowSubscribe)sub=await reg.pushManager.subscribe({
    userVisibleOnly:true,applicationServerKey:decode(await getKey())
  });
  if(!sub)return false;
  await call("register",{...ensureCredentials(),subscription:JSON.parse(JSON.stringify(sub))});
  enabled=true;state();renderPushPrefs(true);return true;
 }
 async function enable(){
  if(busy)return;busy=true;state("Ενεργοποίηση ειδοποιήσεων…");
  try{
   if(!supported())throw new Error("Αυτό το περιβάλλον δεν υποστηρίζει Web Push. Άνοιξε τα Δρομολόγια απευθείας στον Chrome και όχι μέσα σε άλλη εφαρμογή.");
   if(Notification.permission==="denied")throw new Error("Οι ειδοποιήσεις είναι αποκλεισμένες. Άνοιξε τις ρυθμίσεις του Chrome → Δικαιώματα ιστοτόπου → Ειδοποιήσεις και επέτρεψέ τες.");

   const permission=Notification.permission==="default"?await Notification.requestPermission():Notification.permission;
   if(permission!=="granted")throw new Error(window.top!==window.self?"Δεν δόθηκε άδεια. Χρησιμοποίησε τον σύνδεσμο Άνοιγμα στον browser και ενεργοποίησε από εκεί.":"Δεν δόθηκε άδεια ειδοποιήσεων.");
   await getKey();
   state("Σύνδεση της συσκευής με την υπηρεσία Push…");
   await connect(true);
   await call("test",getCredentials());
   markTestSent();
   state("Ενεργές ειδοποιήσεις — στάλθηκε δοκιμαστικό push.");
  }catch(e){state((e?.name==="AbortError"?"Η εγγραφή Push διακόπηκε. Έλεγξε τη σύνδεση και ξαναπροσπάθησε.":e?.message)||"Αδυναμία ενεργοποίησης.");}
  finally{busy=false;state($("pushStatus")?.textContent||"");}
 }
 async function test(){
  if(busy)return;busy=true;state("Αποστολή δοκιμαστικής ειδοποίησης…");
  try{await call("test",getCredentials());markTestSent();state("Το δοκιμαστικό push στάλθηκε στη συσκευή.");}
  catch(e){state(e.message||"Αποτυχία δοκιμής.");}
  finally{busy=false;state($("pushStatus")?.textContent||"");}
 }
 async function disable(){
  if(busy)return;busy=true;state("Απενεργοποίηση…");
  try{
   const creds=getCredentials();if(creds)await call("disable",creds);
   enabled=false;
   const reg=await registration(),sub=await reg.pushManager.getSubscription();
   if(sub)await sub.unsubscribe();
   state("Οι ειδοποιήσεις απενεργοποιήθηκαν σε αυτή τη συσκευή.");
  }catch(e){state(e.message||"Αδυναμία απενεργοποίησης.");}
  finally{busy=false;state($("pushStatus")?.textContent||"");}
 }
 function openSettings(){const d=$("routeSettingsDialog");if(d&&!d.open){d.showModal();$("routeSettings").setAttribute("aria-expanded","true");renderPushPrefs(true);}}
 async function init(){
  const d=$("routeSettingsDialog");$("routeSettings").addEventListener("click",openSettings);$("routeSettingsClose").addEventListener("click",()=>d.close());d.addEventListener("close",()=>{$("routeSettings").setAttribute("aria-expanded","false");$("routeSettings").focus({preventScroll:true})});d.addEventListener("click",e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()});
  const url=new URL(location.href),direct=url.searchParams.get("push")==="settings";if(direct){url.searchParams.delete("push");history.replaceState(history.state,"",url);window.__pushNoticeDismissed=true;openSettings()}
  $("pushEnable")?.addEventListener("click",enable);
  $("pushTest")?.addEventListener("click",test);
  $("pushDisable")?.addEventListener("click",disable);
  state();
  try{if(supported()&&Notification.permission==="granted"&&getCredentials()){await getKey();await connect(false)}}catch(e){console.warn("Douleia Push reconnect:",e);state("Δεν έγινε σύνδεση Push. Πάτησε Ενεργοποίηση.");}finally{if(supported()&&!direct&&!d.open)startupPushNotice("douleia.push.notice.hide",openSettings,enabled)}
 }
 window.DouleiaPushDiagnostics={supported,permission:()=>("Notification" in window?Notification.permission:"unsupported"),registered:()=>enabled};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
 else init();
})();
