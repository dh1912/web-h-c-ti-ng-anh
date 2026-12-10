const CACHE = 'lingua-shell-v2';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('lingua-shell-') && key !== CACHE).map((key) => caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (new URL(event.request.url).pathname.startsWith('/api/')) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(cache=>cache.match('/index.html',{ignoreVary:true})).then(cached=>cached||fetch(event.request)));
    return;
  }
  if(APP_SHELL.includes(new URL(event.request.url).pathname))event.respondWith(caches.open(CACHE).then(cache=>cache.match(new URL(event.request.url).pathname,{ignoreVary:true})).then(cached=>cached||fetch(event.request)));
});