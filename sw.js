const CACHE = 'tanipintar-v1';
const ASSETS = ['/', '/index.html', '/app.js', '/manifest.json'];

self.addEventListener('install', e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e=>{
  const url = new URL(e.request.url);
  // API: network-first, fallback cache
  if (url.hostname === 'api.ficrammanifur.cv'){
    e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
    return;
  }
  // Static: cache-first
  if (ASSETS.includes(url.pathname)){
    e.respondWith(caches.match(e.request).then(r=>r || fetch(e.request)));
    return;
  }
  e.respondWith(fetch(e.request));
});
