/* Opens offline. Pages come from the network first, so a new deploy shows up straight away. */
const CACHE = 'amm-v3'; /* only ever touch amm- caches: other apps can share this address */
const mine = (...a) => caches.open(CACHE).then(c => c.match(...a));
const FILES = ['./', 'platform.js', 'lock.js', 'manifest.webmanifest', 'vendor/jspdf.umd.min.js', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('amm-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !font) return;
  const keep = r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; };
  e.respondWith(font
    ? mine(e.request).then(h => h || fetch(e.request).then(keep))
    : fetch(e.request).then(keep).catch(() => mine(e.request, { ignoreSearch: true }).then(h => h || (e.request.mode === 'navigate' ? mine('./') : Response.error()))));
});
