// Keeps a full copy of ASCEND on the phone, so it opens with no internet.
// Only touches caches that start with "ascend-": other apps share this address.
const CACHE = 'ascend-8cccf30fc26e', FILES = ["./", "app.js", "fonts/barlow-ext.woff2", "fonts/barlow.woff2", "fonts/nunito-ext.woff2", "fonts/nunito.woff2", "icons/180.png", "icons/192.png", "icons/512.png", "link.js", "manifest.webmanifest", "offline.js"];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('ascend-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    return await c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true }) || fetch(r);
  })());
});
