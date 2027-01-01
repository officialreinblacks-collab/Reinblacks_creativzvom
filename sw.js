/* Cache file. Change VERSION to clear old caches. */
const VERSION = 'v1';
const PAGES = 'rc-pages-' + VERSION, ASSETS = 'rc-assets-' + VERSION;
const HOSTS = ['res.cloudinary.com','img.youtube.com','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com','api.dicebear.com'];
const LIMIT = 80;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('rc-') && k !== PAGES && k !== ASSETS).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMIT)).map(k => cache.delete(k)));
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('range') || req.destination === 'video') return;

  const own = url.origin === location.origin;
  // Pages and your own code: newest first, cache only when offline
  if (own && (req.mode === 'navigate' || req.destination === 'script' || req.destination === 'style')) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(PAGES).then(c => c.put(req, copy))); }
      return res;
    }).catch(async () => (await caches.match(req)) || Response.error()));
    return;
  }
  // Images and fonts: cached copy first, refresh in the background
  if ((own && req.destination === 'image') || HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(ASSETS).then(async cache => {
      const hit = await cache.match(req);
      const fresh = fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') {
          const copy = res.clone();
          e.waitUntil(cache.put(req, copy).then(() => trim(cache)).catch(() => {}));
        }
        return res;
      });
      if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
      return fresh;
    }));
  }
});
