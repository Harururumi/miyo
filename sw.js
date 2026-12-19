// 미요 공주 offline cache. Bump VERSION whenever any file changes.
const VERSION = 'miyo-2026-12-18-clay22';
const CORE = ['./', './index.html', './manifest.webmanifest', './voice.js?v=clay22',
  './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png',
  './icons/maskable-512.png', './icons/favicon-32.png'];
const FONT_CACHE = 'miyo-fonts';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== VERSION && k !== FONT_CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts: keep a copy so the app looks right offline.
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT_CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); c.put(req, res.clone()); return res; }
      catch (err) { return hit || Response.error(); }
    }));
    return;
  }

  if (url.origin !== location.origin) return;

  // The page: try the newest copy first so fixes arrive, fall back to the saved copy offline.
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(VERSION).then(async c => {
      try {
        const res = await Promise.race([
          fetch(req, {cache: 'no-store'}),
          new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4000))
        ]);
        if (res && res.ok) { c.put('./index.html', res.clone()); return res; }
        throw new Error('bad');
      } catch (err) {
        return (await c.match('./index.html')) || fetch(req);
      }
    }));
    return;
  }

  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
