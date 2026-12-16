/* RoyalMorph V23 Web — installation assistance and local-first startup. */
(() => {
 'use strict';
 const FR=()=>{try{return (localStorage.getItem('rm-web-language')||navigator.language||'fr').startsWith('fr')}catch{return true}};
 const T=(fr,en)=>FR()?fr:en;
 const media=matchMedia('(display-mode: standalone)');
 const standalone=()=>media.matches||navigator.standalone===true;
 const dismissedKey='rm-web-install-welcome-dismissed-v1';
 const $=id=>document.getElementById(id);
 let installEvent=null, reg=null, offlineReady=false, offlineError=false, waitingUpdate=false;
 let installedHere=false, accepted=false, prompting=false, guide=false, dialog=null;
 let modernRejected=false, installNotice='';
 const modernAvailable=()=>typeof navigator.install==='function'&&!modernRejected;
 const hasNative=()=>modernAvailable()||!!installEvent;
 const installLabel=()=>hasNative()?T('Installer RoyalMorph sur mon PC','Install RoyalMorph on my PC'):T('Voir comment installer RoyalMorph','See how to install RoyalMorph');
 function screenError(s) {let x=$('rm-web-start');if(x){x.hidden=false;x.textContent=s;}}
 function remembered(){try{return localStorage.getItem(dismissedKey)==='1'}catch{return false}}
 function remember(){try{localStorage.setItem(dismissedKey,'1')}catch{}}
 function closeWelcome(){if(dialog?.open)dialog.close();}
 function dismiss(){remember();closeWelcome();}
 function statusText(){
   return waitingUpdate?T('Mise à jour prête : fermer puis rouvrir','Update ready: close and reopen'):
     offlineError?T('Mode hors connexion indisponible','Offline mode unavailable'):
     offlineReady?(navigator.onLine?T('Prêt hors connexion','Ready offline'):T('Hors connexion','Offline')):
     T('Préparation du mode hors connexion…','Preparing offline mode…');
 }
 function refresh(){
  const s=standalone(),done=installedHere||accepted;
  const b=$('rm-web-install'),n=$('rm-web-offline'),bar=$('rm-web-dashboard-install');
  if(b)b.textContent=s?T('Application installée','App installed'):done?T('Ouvrir l’application installée','Open installed app'):(hasNative()?T('Installer RoyalMorph','Install RoyalMorph'):T('Guide d’installation','Installation guide'));
  if(n)n.textContent=statusText();
  if(bar){
   bar.hidden=s||done;
   $('rm-web-banner-title').textContent=T('RoyalMorph sur votre PC','RoyalMorph on your PC');
   $('rm-web-banner-sub').textContent=T('Installez l’application en un clic et retrouvez-la dans le menu Démarrer.','Install the app in one click and find it in your Start menu.');
   $('rm-web-banner-button').textContent=hasNative()?T('Installer sur mon PC','Install on my PC'):T('Comment installer ?','How to install?');
  }
  if(!dialog)return;
  if(s){closeWelcome();return;}
  const title=$('rm-web-welcome-title'),intro=$('rm-web-welcome-intro'),primary=$('rm-web-welcome-install'),later=$('rm-web-welcome-later'),help=$('rm-web-welcome-guide'),state=$('rm-web-welcome-status');
  title.textContent=installedHere?T('RoyalMorph est installé !','RoyalMorph is installed!'):accepted?T('Installation demandée','Installation requested'):T('Installez RoyalMorph sur votre PC','Install RoyalMorph on your PC');
  intro.textContent=done?T('Fermez cet onglet, puis ouvrez RoyalMorph depuis le menu Démarrer ou son icône. Si sa nouvelle fenêtre est déjà ouverte, elle démarrera dès la fermeture de cet onglet.','Close this tab, then launch RoyalMorph from the Start menu or its icon. If its new window is already open, it will start as soon as this tab closes.'):T('Retrouvez votre élevage dans une vraie fenêtre d’application, sans fichier .exe à télécharger.','Manage your collection in a dedicated app window, with no .exe file to download.');
  primary.hidden=done;primary.disabled=prompting;
  primary.textContent=prompting?T('Confirmation du navigateur…','Waiting for browser confirmation…'):installLabel();
  later.textContent=done?T('Fermer ce message','Close this message'):T('Continuer dans le navigateur','Continue in browser');
  state.textContent=statusText();
  const result=$('rm-web-welcome-result');
  result.hidden=!installNotice;
  result.textContent=installNotice;
  if(!done&&!prompting&&!hasNative()&&offlineReady&&!installNotice){
   result.hidden=false;result.textContent=T('Le navigateur n’a pas proposé de confirmation automatique. Le bouton affiche les étapes d’installation.','The browser has not offered an automatic confirmation. The button shows the installation steps.');
  }
  help.hidden=!guide||done;
  if(!help.hidden){
   $('rm-web-guide-title').textContent=T('Installation manuelle si la fenêtre ne s’ouvre pas','Manual installation if no prompt appears');
   $('rm-web-guide-chrome').textContent=T('Chrome : menu ⋮ → Caster, enregistrer et partager → Installer la page en tant qu’appli.','Chrome: ⋮ menu → Cast, save, and share → Install page as app.');
   $('rm-web-guide-edge').textContent=T('Edge : menu … → Autres outils → Applications → Installer ce site en tant qu’application.','Edge: … menu → More tools → Apps → Install this site as an app.');
   $('rm-web-guide-more').textContent=T('Vous pouvez aussi utiliser l’icône d’installation dans la barre d’adresse. Utilisez Chrome ou Edge récent, hors navigation privée. Si nécessaire, attendez que le mode hors connexion soit prêt.','You can also use the install icon in the address bar. Use a current Chrome or Edge, outside private browsing. If needed, wait until offline mode is ready.');
  }
 }
 function makeWelcome(){
  if(dialog)return;
  dialog=document.createElement('dialog');dialog.id='rm-web-welcome';dialog.setAttribute('aria-labelledby','rm-web-welcome-title');
  dialog.innerHTML='<header class="rm-web-welcome-header"><img src="./icon-192.png" width="72" height="72" alt="RoyalMorph"><div><strong>RoyalMorph</strong><small>WEB EDITION · V23.0.3</small></div></header><section class="rm-web-welcome-body"><h2 id="rm-web-welcome-title"></h2><p id="rm-web-welcome-intro"></p><ul class="rm-web-perks"><li><span aria-hidden="true">✓</span><span id="rm-web-perk1"></span></li><li><span aria-hidden="true">✓</span><span id="rm-web-perk2"></span></li><li><span aria-hidden="true">✓</span><span id="rm-web-perk3"></span></li></ul><button type="button" class="rm-web-call" id="rm-web-welcome-install"></button><p class="rm-web-welcome-status" id="rm-web-welcome-status" role="status"></p><p id="rm-web-welcome-result" role="status" hidden></p><section id="rm-web-welcome-guide" hidden><h3 id="rm-web-guide-title"></h3><p id="rm-web-guide-chrome"></p><p id="rm-web-guide-edge"></p><p id="rm-web-guide-more"></p></section><button type="button" class="rm-web-later" id="rm-web-welcome-later"></button></section>';
  document.body.append(dialog);
  $('rm-web-welcome-install').onclick=install;
  $('rm-web-welcome-later').onclick=dismiss;
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  refreshPerks();
 }
 function refreshPerks(){
  if(!dialog)return;
  $('rm-web-perk1').textContent=T('Accessible depuis le menu Démarrer','Available in the Start menu');
  $('rm-web-perk2').textContent=T('Fenêtre dédiée, comme un logiciel','Dedicated window, like desktop software');
  $('rm-web-perk3').textContent=T('Fonctions locales hors connexion une fois prêtes','Local features offline once ready');
 }
 function showWelcome(showGuide=false){
  if(standalone())return;
  makeWelcome();guide=!!showGuide;refreshPerks();refresh();
  if(!dialog.open)dialog.showModal();
 }
 function installationConfirmed(){
  installedHere=true;accepted=true;remember();installNotice='';
  if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
  if(!standalone())showWelcome();refresh();
 }
 async function install(){
  if(standalone())return;
  if(installedHere||accepted){showWelcome();return;}
  if(prompting)return;
  installNotice='';
  // Chrome's newer Web Install API (feature-detected). Must start directly in the click.
  // Never simulate a browser prompt or force installation.
  if(modernAvailable()){
   prompting=true;guide=false;
   try{
    const result=navigator.install(); // no parameters: current page manifest
    refresh();
    await result;
    installationConfirmed();
   }catch(err){
    console.warn('Browser installation not completed',err?.name);
    if(installedHere)return;
    const aborted=err?.name==='AbortError';
    if(aborted){
     installNotice=T('Installation annulée ou interrompue par le navigateur. Vous pouvez réessayer ou suivre les étapes ci-dessous.','Installation canceled or interrupted by the browser. Retry or follow the steps below.');
    }else{
     modernRejected=true; // use legacy prompt on the next explicit click, if available.
     installNotice=installEvent?T('La confirmation directe n’a pas abouti. Cliquez une seconde fois pour utiliser l’autre méthode du navigateur.','Direct confirmation did not complete. Click once more to use the other browser method.'):T('Le navigateur n’a pas accepté l’installation directe. Voici comment installer RoyalMorph depuis son menu.','The browser did not accept direct installation. Here is how to install RoyalMorph from its menu.');
    }
    showWelcome(true);
   }finally{prompting=false;refresh();}
   return;
  }
  // Older Chromium browsers provide a one-use install event.
  if(installEvent){
   const e=installEvent;installEvent=null;prompting=true;guide=false;
   try{
    const promptResult=e.prompt();
    refresh();
    await promptResult;
    const choice=await e.userChoice;
    if(choice?.outcome==='accepted'){
     accepted=true;remember();
     if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
     showWelcome();
    }else if(!installedHere){
     installNotice=T('Installation annulée. Vous pouvez suivre les étapes manuelles ou continuer dans le navigateur.','Installation canceled. Follow the manual steps or continue in the browser.');
     showWelcome(true);
    }
   }catch(err){
    console.warn('Installation prompt unavailable',err?.name);
    if(!installedHere){installNotice=T('Le navigateur n’a pas ouvert la confirmation. Utilisez son menu.','The browser did not open the confirmation. Use its menu.');showWelcome(true);}
   }finally{prompting=false;refresh();}
   return;
  }
  installNotice=T('Aucune confirmation automatique disponible : suivez les étapes ci-dessous.','No automatic confirmation available: follow the steps below.');
  showWelcome(true);
 }
 function dashboard(active){
  const main=$('main');if(!main)return;
  const old=$('rm-web-dashboard-install');
  if(!active||standalone()||installedHere||accepted){old?.remove();return;}
  if(!old){
   const bar=document.createElement('aside');bar.id='rm-web-dashboard-install';
   bar.innerHTML='<img alt="" src="./icon-192.png" width="46" height="46"><div class="rm-web-banner-copy"><strong id="rm-web-banner-title"></strong><small id="rm-web-banner-sub"></small></div><button type="button" id="rm-web-banner-button" class="rm-web-call"></button>';
   main.prepend(bar);$('rm-web-banner-button').onclick=install;
  }
  refresh();
 }
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;installNotice='';refresh()});
 window.addEventListener('appinstalled',()=>{installEvent=null;installationConfirmed()});
 window.addEventListener('online',refresh);window.addEventListener('offline',refresh);
 media.addEventListener?.('change',()=>{refresh();if(standalone())$('rm-web-dashboard-install')?.remove()});
 async function register(){
  if(!('serviceWorker' in navigator)){offlineError=true;refresh();return;}
  try{
   reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
   const watch=()=>{if(reg.waiting){waitingUpdate=true;refresh();}if(reg.installing)reg.installing.addEventListener('statechange',()=>{if(reg.waiting){waitingUpdate=true;refresh()}if(reg.installing?.state==='redundant'&&!navigator.serviceWorker.controller){offlineError=true;refresh()}})};
   watch();reg.addEventListener('updatefound',watch);
   navigator.serviceWorker.addEventListener('controllerchange',()=>{offlineReady=!!navigator.serviceWorker.controller;offlineError=false;refresh()});
   await navigator.serviceWorker.ready;
   if(navigator.serviceWorker.controller){offlineReady=true;refresh();}
   if(navigator.onLine)reg.update().catch(()=>{});
  }catch(e){offlineError=true;refresh();console.warn(e);}
 }
 /* Stock forecast v23.0.4: forecasts are separate from the actual food ledger. */
 function stockAutonomyForecast(data,now){
  const dayMs=86400000;
  const day=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return NaN;let t=Date.parse(v+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v?t/dayMs:NaN;};
  const cutoff=day(now),norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const number=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(+v)?+v:null;
  const positive=v=>{const n=number(v);return n!==null&&n>0?n:null;};
  const kind=v=>{const s=norm(v);if(/\b(souris|mouse|mice)\b/.test(s))return 'mouse';if(/\b(rats?|ratons?)\b/.test(s))return 'rat';if(/\b(poussins?|chicks?)\b/.test(s))return 'chick';return null;};
  const stocks=data.stock||[],byId=new Map(stocks.map(s=>[s.id,s]));
  const stockKind=s=>kind(s.species)||(!s.species?kind(s.name):null);
  const compatible=(s,k,w,strict=false)=>{
   const sk=stockKind(s),lo=positive(s.weightMin),hi=positive(s.weightMax);
   if(k&&(sk&&sk!==k||strict&&!sk))return false;
   if(w&&(lo!==null&&w<lo||hi!==null&&w>hi||strict&&lo===null&&hi===null))return false;
   return true;
  };
  const rates=new Map(),sources=new Map();let scheduled=0,observed=0,unestimated=0;
  const recent=(data.feed||[]).filter(f=>{let t=day(f.date),q=positive(f.stockQty);return Number.isFinite(t)&&t<=cutoff&&t>cutoff-60&&byId.has(f.stockId)&&Number.isInteger(q)&&q>0;});
  for(const a of data.animals||[]){
   // A selected lot in a recent meal takes precedence; do not assume two lots are both consumed.
   const intervalRaw=positive(a.interval),interval=Number.isInteger(intervalRaw)?intervalRaw:null;
   const prey=a.feedingPreferences||{},k=kind(prey.prey),w=positive(prey.preyWeight);
   const history=recent.filter(f=>f.animal===a.id).sort((a,b)=>a.date.localeCompare(b.date));
   const lastDate=history.length?history[history.length-1].date:null;
   const lastLots=[...new Set(history.filter(f=>f.date===lastDate).map(f=>f.stockId))].map(id=>byId.get(id)).filter(s=>compatible(s,k,w));
   let lot=lastLots.length===1?lastLots[0]:null;
   if(!lot&&interval&&k){const candidates=stocks.filter(s=>compatible(s,k,w,true));if(candidates.length===1)lot=candidates[0];}
   if(!lot){unestimated++;continue;}
   const quantities=new Map();for(const f of history){if(f.stockId!==lot.id)continue;const t=day(f.date);quantities.set(t,(quantities.get(t)||0)+Number(f.stockQty));}
   const dates=[...quantities.keys()].sort((a,b)=>a-b),first=dates[0],last=dates[dates.length-1],span=last-first;
   // Require 3 distinct dates spanning at least two weeks; never divide a single meal by 60 days.
   const usefulHistory=dates.length>=3&&span>=14&&cutoff-last<=Math.max(14,interval?2*interval:30);
   // Exclude the first day's withdrawals from a rate across the first-to-last observed interval.
   const freq=usefulHistory?span/(dates.length-1):null;
   const consistent=usefulHistory&&(!interval||freq>=interval*0.67&&freq<=interval*1.5);
   let rate,method;
   if(consistent){rate=dates.slice(1).reduce((sum,t)=>sum+quantities.get(t),0)/span;method='observed';}
   else if(interval){const units=dates.length?dates.reduce((sum,t)=>sum+quantities.get(t),0)/dates.length:1;rate=units/interval;method='scheduled';}
   else{unestimated++;continue;}
   if(!Number.isFinite(rate)||rate<=0){unestimated++;continue;}
   rates.set(lot.id,(rates.get(lot.id)||0)+rate);
   if(!sources.has(lot.id))sources.set(lot.id,new Set());sources.get(lot.id).add(method);
   if(method==='observed')observed++;else scheduled++;
  }
  const days=s=>{const rate=rates.get(s.id),q=Math.max(0,number(s.quantity)||0);return rate>0?Math.floor(q/rate+1e-9):null;};
  const estimated=stocks.map(days).filter(v=>v!==null);
  return {rates,sources,days,autonomy:estimated.length?Math.min(...estimated):null,scheduled,observed,unestimated};
 }
 function applyStockAutonomyFix(){
  const previousData=stData,previousPaint=stPaint;
  // Retain every original statistic and ledger operation. Only forecast fields are replaced.
  stData=function(){const old=previousData(),forecast=stockAutonomyForecast(db,today());return {...old,...forecast,rates:new Map([...forecast.rates].map(([id,perDay])=>[id,perDay*60]))};};
  const noteFR='Une sortie de stock est enregistrée lorsqu’un lot est prélevé dans un repas, même refusé si la proie a été utilisée ou perdue. L’autonomie se base sur les intervalles de nourrissage enregistrés, avec une proie par repas faute de prélèvements connus, ou sur les prélèvements observés lorsqu’il existe au moins trois dates sur deux semaines et que le rythme reste cohérent. Seuls les lots associés à une consommation ou correspondant sans ambiguïté aux paramètres sont estimés. Le premier lot estimé qui risque de s’épuiser détermine l’autonomie globale. Les lots non attribués affichent —. Les coûts et sorties historiques restent basés sur les prélèvements réels.';
  const noteEN='A stock withdrawal is recorded when a batch is used in a meal, even when refused if the feeder was used or lost. The forecast uses the recorded feeding intervals (one feeder per meal when no quantities are known), or observed withdrawals when at least three dates span two weeks and the pace remains consistent. Only batches linked to consumption or unambiguously matching feeding settings are estimated. The first estimated batch to run out determines overall autonomy. Unassigned batches show —. Historical costs and withdrawals still use actual records.';
  const labels={'Selon repas planifiés':'Based on planned meals','Selon historique suffisant':'Based on sufficient history','Planification + historique':'Schedule + history','Données insuffisantes':'Insufficient data','Pas encore de lot attribué à un rythme de repas.':'No batch assigned to an established feeding schedule.',[noteFR]:noteEN};
  Object.assign(rmI18nDict,labels);
  stPaint=function(){const result=previousPaint.apply(this,arguments);let main=document.getElementById('main'),kpi=main?.querySelectorAll('.st-kpi')[3];if(!kpi)return result;const d=stData();
   const label=d.scheduled&&d.observed?'Planification + historique':d.scheduled?'Selon repas planifiés':d.observed?'Selon historique suffisant':'Données insuffisantes';
   const sub=kpi.querySelector('em');if(sub)sub.textContent=label;
   const note=main.querySelector('.st-info p');if(note)note.textContent=noteFR;
   const empty=main.querySelector('.st-side .st-panel:last-child .st-empty');if(empty)empty.textContent='Pas encore de lot attribué à un rythme de repas.';
   return result;
  };
 }

 async function start(){
  if(!isSecureContext){screenError(T('Ouvrez RoyalMorph depuis HTTPS ou localhost.','Open RoyalMorph over HTTPS or localhost.'));return;}
  try {await RMWebLicence.init();}
  catch(e){screenError(T('Impossible d’accéder aux données locales. ','Cannot open local storage. ')+e.message);return;}
  const app=document.createElement('script');app.src='./app.js';app.onload=()=>{
   try{applyStockAutonomyFix();}catch(e){console.error('Stock forecast update could not be applied',e);}
   $('rm-web-start')?.remove();refresh();register();
   if(!standalone()&&!remembered())showWelcome();
  };
  app.onerror=()=>screenError(T('Chargement incomplet. Vérifiez Internet et réessayez.','Incomplete load. Check internet and retry.'));
  document.body.append(app);
 }
 window.RMWebInstall={refresh:()=>{refreshPerks();refresh()},install,dashboard};
 const hold=async()=>{await start();await new Promise(()=>{});};
 const run=()=>{
  if(!navigator.locks){screenError(T('Navigateur incompatible : utilisez Chrome ou Edge récent.','Unsupported browser: use current Chrome or Edge.'));return;}
  navigator.locks.request('RoyalMorphWebV23-single-instance',{ifAvailable:true},async lock=>{
   if(lock)return hold();
   if(standalone()){
    screenError(T('RoyalMorph est déjà ouvert dans votre navigateur. Fermez l’onglet initial : cette application démarrera automatiquement.','RoyalMorph is already open in your browser. Close the original tab: this app will start automatically.'));
    // Queue instead of leaving the newly installed application permanently blocked.
    return navigator.locks.request('RoyalMorphWebV23-single-instance',hold);
   }
   screenError(T('RoyalMorph est déjà ouvert. Fermez l’autre fenêtre avant de continuer, puis actualisez cette page.','RoyalMorph is already open. Close the other window, then refresh this page.'));
  }).catch(e=>screenError(e.message));
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
})();
