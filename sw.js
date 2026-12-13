/* TCG Draw Lab – Service Worker: Seite und Kartenbilder offline verfügbar machen */
const V = 'tcg-v1', IMG = 'tcg-img-v1', MAXIMG = 800;
const CORE = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(V)
      .then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V && k !== IMG).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trim(c) {
  const ks = await c.keys();
  if (ks.length > MAXIMG) for (const k of ks.slice(0, ks.length - MAXIMG)) await c.delete(k);
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);

  // Eigene Dateien: erst Netz (damit Updates ankommen), sonst gespeicherte Version
  if (u.origin === location.origin) {
    e.respondWith(
      fetch(r)
        .then(res => {
          if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
          return res;
        })
        .catch(() =>
          caches.match(r, { ignoreSearch: true })
            .then(m => m || (r.mode === 'navigate' ? caches.match('index.html') : null))
            .then(m => m || Response.error())
        )
    );
    return;
  }

  // Kartenbilder: erst gespeichert, sonst laden und merken
  if (r.destination === 'image') {
    e.respondWith(
      caches.open(IMG).then(async c => {
        const m = await c.match(r);
        if (m) return m;
        try {
          const res = await fetch(r);
          if (res && (res.ok || res.type === 'opaque')) { c.put(r, res.clone()); trim(c); }
          return res;
        } catch (err) {
          return Response.error();
        }
      })
    );
  }
});
