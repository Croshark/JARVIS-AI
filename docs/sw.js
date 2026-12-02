const CACHE='jarvis-sk-v1-20261202';
const ASSETS=['./','./index.html','./assets/jarvis-sk.js','./assets/jarvis-sk.css','./manifest.json','./pwa-192x192.png','./pwa-512x512.png','./apple-touch-icon.png','./registerSW.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('jarvis-sk-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin||!r.url.startsWith(self.registration.scope))return;
if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html'))));return;}
if(!ASSETS.some(x=>new URL(x,self.registration.scope).href===r.url))return;
e.respondWith(caches.open(CACHE).then(async c=>await c.match(r)||fetch(r)));});
