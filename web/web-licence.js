/* RoyalMorph V23 Web — exclusively public browser client. No Stripe/private signing keys. */
(() => {
  'use strict';
  const SERVICE = 'https://royalmorph-licences-live.onrender.com';
  const DB = 'RoyalMorphWebLicenceV23';
  const OFFICIAL=['https://royalmorph.com','https://www.royalmorph.com'].includes(location.origin);
  const KEY = 'licence-state';
  const config = {price:'19,90 €',free_limit:1,price_cents:1990,currency:'EUR',mode:'live',email:'julienmehay.ghostinc@gmail.com'};
  const fr = () => (localStorage.getItem('rm-web-language') || navigator.language || 'fr').startsWith('fr');
  const msg = (f,e) => fr()?f:e;
  const token = n => b64(crypto.getRandomValues(new Uint8Array(n)));
  const hexID = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
  function b64(x) { return btoa(String.fromCharCode(...x)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
  function dec(s) {
    if(typeof s!=='string'||!s.length||!/^[A-Za-z0-9_-]+$/.test(s)||s.length%4===1)throw Error('Invalid base64url');
    const a=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
    if(b64(a)!==s)throw Error('Invalid encoding'); return a;
  }
  const installationOK = v => typeof v==='string' && /^[a-f0-9]{32}$/.test(v);
  const sessionOK = v => typeof v==='string' && /^cs_live_[A-Za-z0-9]+$/.test(v);
  function stripeURL(v) { const u=new URL(v); if(u.protocol!=='https:'||u.hostname!=='checkout.stripe.com'||u.port||u.username||u.password)throw Error('Invalid Stripe checkout');return u.href; }
  let store, state, pro=false, busy=false, cryptoOK=false;
  async function openDB() {
    return await new Promise((resolve,reject)=>{
      const r=indexedDB.open(DB,1);
      r.onupgradeneeded=()=>r.result.createObjectStore('state');
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
      r.onblocked=()=>reject(Error('Storage blocked'));
    });
  }
  function read(){return new Promise((resolve,reject)=>{let r=store.transaction('state').objectStore('state').get(KEY);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
  async function write(next){
    await new Promise((resolve,reject)=>{let t=store.transaction('state','readwrite');t.objectStore('state').put(next,KEY);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Storage aborted'))});
    state=next;
  }
  async function verify(code,key,id) {
    try {
      if(typeof code!=='string'||code.length>8192||!installationOK(id))return false;
      const parts=code.trim().split('.'); if(parts.length!==2)return false;
      const [p,s]=parts, raw=dec(p), sig=dec(s), pub=dec(key);
      if(pub.length!==32||sig.length!==64)return false;
      const k=await crypto.subtle.importKey('raw',pub,{name:'Ed25519'},false,['verify']);
      if(!await crypto.subtle.verify('Ed25519',k,sig,raw))return false;
      const d=JSON.parse(new TextDecoder().decode(raw));
      return d.product==='RoyalMorphDesktop'&&d.edition==='Professional'&&d.mode==='live'&&d.installation===id&&typeof d.id==='string'&&d.id.length>0;
    } catch {return false;}
  }
  async function init(){
    if(!isSecureContext||!crypto.subtle||!indexedDB)throw Error(msg('Connexion HTTPS / stockage sécurisé requis.','HTTPS / secure storage required.'));
    store=await openDB();state=await read();
    if(!state){await write({installation:hexID(),publicKey:'',code:'',pending:null});}
    if(!installationOK(state.installation))throw Error(msg('Identifiant local invalide. Contactez le support avant tout nouvel achat.','Invalid local ID. Contact support before a new purchase.'));
    try { await crypto.subtle.generateKey({name:'Ed25519'},false,['sign','verify']);cryptoOK=true; } catch { cryptoOK=false; }
    pro=cryptoOK&&!!state.publicKey&&await verify(state.code,state.publicKey,state.installation);
  }
  function status(){
    let lang='fr';try{lang=fr()?'fr':'en'}catch{}
    return {...config,language:lang,creator:false,professional:pro,installation:state?.installation||'—',
      pending:!!state?.pending,purchase_ready:OFFICIAL&&cryptoOK&&navigator.onLine&&!state?.code,code_saved:!!state?.code,official:OFFICIAL};
  }
  async function remote(path,body) {
    if(!OFFICIAL)throw Error(msg('Le paiement est disponible uniquement sur royalmorph.com.','Payment is available only on royalmorph.com.'));
    if(!navigator.onLine)throw Error(msg('Connexion Internet requise pour le paiement.','Internet is required for payments.'));
    const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),130000);
    try {
      const o={method:body===undefined?'GET':'POST',mode:'cors',credentials:'omit',cache:'no-store',signal:ctl.signal};
      if(body!==undefined){o.headers={'Content-Type':'application/json'};o.body=JSON.stringify(body);}
      const r=await fetch(SERVICE+'/v1/'+path,o);
      const d=await r.json();if(!r.ok)throw Error(msg('Service de licences indisponible. Aucun nouvel achat confirmé.','Licence service unavailable. No new purchase confirmed.'));
      return d;
    }catch(e){if(e.name==='AbortError')throw Error(msg('Délai du serveur dépassé. Réessayez sans repayer.','Server timed out. Retry without paying again.'));throw e;}
    finally{clearTimeout(timeout);}
  }
  async function trustedConfig() {
    if(!cryptoOK)throw Error(msg('Utilisez une version récente de Chrome ou Edge pour activer Pro.','Use current Chrome or Edge to activate Pro.'));
    const d=await remote('web-config');
    if(d.ready!==true||d.mode!=='live'||d.price_cents!==1990||d.currency!=='EUR'||dec(d.public_key).length!==32)throw Error(msg('Configuration de paiement invalide.','Invalid payment configuration.'));
    if(state.publicKey&&state.publicKey!==d.public_key)throw Error(msg('La clé de signature a changé. Contactez le support avant tout achat.','Signing key changed. Contact support before purchasing.'));
    if(!state.publicKey)await write({...state,publicKey:d.public_key});
  }
  async function apply(code,id=state.installation){
    if(!state.publicKey)await trustedConfig();
    if(!await verify(code,state.publicKey,id))throw Error(msg('Code signé invalide pour cette installation.','Invalid signed code for this installation.'));
    await write({...state,installation:id,code:code.trim(),pending:null});pro=true;return status();
  }
  async function claim(){
    let x=state.pending;
    if(!x)return {...status(),payment_status:'none'};
    // If checkout response was lost, replay its persisted idempotency key before asking Stripe.
    if(!x.session){
      if(Date.now()-x.created>23*3600000)throw Error(msg('Session ancienne : contactez le support avant de repayer.','Old session: contact support before paying again.'));
      await trustedConfig();
      const d=await remote('checkout',{installation:state.installation,claim:x.claim,language:x.language});
      if(!sessionOK(d.session))throw Error('Invalid session');
      x={...x,session:d.session,url:stripeURL(d.url)};await write({...state,pending:x});
    }
    const r=await remote('claim',{installation:state.installation,claim:x.claim,session:x.session});
    if(r.status==='paid'){ await apply(r.code);return {...status(),payment_status:'paid'}; }
    if(r.status==='expired'){ await write({...state,pending:null}); }
    else if(r.status!=='pending')throw Error('Unknown payment status');
    return {...status(),payment_status:r.status};
  }
  async function purchase(language){
    if(pro)return {...status(),payment_status:'paid'};
    if(state.code)throw Error(msg('Une licence est déjà enregistrée. Contactez le support avant tout nouvel achat.','A licence is already stored. Contact support before a new purchase.'));
    await trustedConfig(); // fail closed: do not reach checkout before server readiness + public key
    let x=state.pending;
    if(x?.session){
      const r=await claim();if(r.payment_status==='paid')return r;
      if(r.payment_status==='pending')return {...status(),checkout_url:stripeURL(x.url)};
      x=state.pending;
    }
    if(x&&!x.session&&Date.now()-x.created>23*3600000)throw Error(msg('Contactez le support avant de recommencer le paiement.','Contact support before retrying payment.'));
    if(!x){x={claim:token(32),created:Date.now(),language:language==='en'?'en':'fr'};await write({...state,pending:x});}
    const d=await remote('checkout',{installation:state.installation,claim:x.claim,language:x.language});
    if(!sessionOK(d.session))throw Error('Invalid session');
    x={...x,session:d.session,url:stripeURL(d.url)};await write({...state,pending:x});return {...status(),checkout_url:x.url};
  }
  async function action(obj){
    if(busy)throw Error(msg('Opération en cours.','Operation in progress.'));
    busy=true;try{
      if(obj.action==='purchase')return await purchase(obj.language);
      if(obj.action==='claim')return await claim();
      if(obj.action==='activate')return await apply(obj.code);
      if(obj.action==='restore')return await recover(obj.pack);
      throw Error('Unsupported action');
    } finally {busy=false;}
  }
  function exportPack(){
    return {format:'RoyalMorphWebLicenceV23',installation:state.installation,code:state.code||'',pending:state.pending||null};
  }
  async function recover(p){
    if(!p||p.format!=='RoyalMorphWebLicenceV23'||!installationOK(p.installation)||typeof p.code!=='string')throw Error(msg('Fichier de licence invalide.','Invalid licence file.'));
    // A modified recovery file can never grant Pro without the verified signing key.
    if(p.code){
      // Never discard an unpaid session or a different active license without explicit confirmation by UI.
      return await apply(p.code,p.installation);
    }
    let x=p.pending;
    if(!x||typeof x.claim!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(x.claim)||!Number.isFinite(x.created)||x.created>Date.now()+60000||!['fr','en'].includes(x.language))throw Error(msg('Aucun droit ni paiement valide dans ce fichier.','No valid licence or payment in this file.'));
    if(x.session){if(!sessionOK(x.session))throw Error('Invalid session');x={claim:x.claim,created:x.created,language:x.language,session:x.session,url:stripeURL(x.url)};}else x={claim:x.claim,created:x.created,language:x.language};
    await write({...state,installation:p.installation,code:'',pending:x});pro=false;return status();
  }
  window.RMWebLicence=Object.freeze({init,status,action,exportPack});
})();
