// PROST Service Worker: Push-Nachrichten und Zwischenspeicher für den schnellen Start, auch ohne Netz.
const CACHE = 'prost-shell-v1';
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => { const keys = await caches.keys(); await Promise.all(keys.filter((k) => k.startsWith('prost-shell') && k !== CACHE).map((k) => caches.delete(k))); await self.clients.claim(); })()); });
// Die Seite kommt sofort aus dem Speicher und wird im Hintergrund erneuert. Mit ?v=… (Knopf „Neue Version") kommt sie frisch aus dem Netz.
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return; // die Versionsprüfung der App fragt immer das Netz
  const scope = new URL(self.registration.scope).pathname;
  const isPage = req.mode === 'navigate' || url.pathname === scope || url.pathname === scope + 'index.html';
  const isAsset = /\.(png|webmanifest)$/.test(url.pathname);
  if (!isPage && !isAsset) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE); const key = isPage ? new Request(self.registration.scope) : req;
    const cached = await cache.match(key);
    const net = fetch(req).then((res) => { if (res && res.ok && res.type === 'basic') cache.put(key, res.clone()); return res; }).catch(() => null);
    if (isPage && url.searchParams.has('v')) { const res = await net; return res || cached || Response.error(); }
    if (cached) { e.waitUntil(net); return cached; }
    const res = await net; return res || Response.error();
  })());
});
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { title: 'PROST', body: event.data ? event.data.text() : '' }; }
  const title = d.title || 'PROST';
  const options = { body: d.body || '', data: { url: d.url || './' }, tag: d.tag };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow(url);
  })());
});
