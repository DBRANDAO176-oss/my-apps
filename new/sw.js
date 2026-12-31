// Keeps the whole app on the phone, so it opens with no internet. Clothes are not stored here.
const SHELL = 'wn-shell-e2a7e3eca1', STUDIO = 'wn-studio-1';
const FILES = ['./', 'index.html', 'style.css', 'engine.js', 'guide.js', 'pdf.js', 'model.js', 'share.js', 'db.js', 'app.js', 'studio.js', 'manifest.webmanifest', 'fonts/marcellus.woff2', 'fonts/figtree.woff2', 'icons/180.png', 'icons/192.png', 'icons/512.png', 'icons/mask.png', 'vendor/ort.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(K => Promise.all(K.filter(k => k.startsWith('wn-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const shell = await caches.open(SHELL), hit = r.mode === 'navigate' ? await shell.match('index.html') : await shell.match(r, { ignoreSearch: true }) || await (await caches.open(STUDIO)).match(r, { ignoreSearch: true });
    return hit || fetch(r);
  })());
});
