/* All required local assets are precached atomically. No third-party or payment requests cached. */
const CACHE='royalmorph-web-v23-20261216-r4';
const ASSETS=['./','./index.html','./app.js','./web-licence.js','./boot.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(ASSETS.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('royalmorph-web-v23-')&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url),scope=new URL(self.registration.scope);
  if(r.method!=='GET'||u.origin!==scope.origin||!u.href.startsWith(scope.href))return;
  const exact=ASSETS.some(p=>new URL(p,scope).href===u.href);
  if(r.mode==='navigate'){
    event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(new URL('./index.html',scope).href))||fetch(r);})());
  }else if(exact){
    event.respondWith((async()=>{let cache=await caches.open(CACHE);return (await cache.match(r))||fetch(r)})());
  }
});
