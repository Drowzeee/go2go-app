// go2go service worker: התראות + עבודה מהירה
const API = 'https://script.google.com/macros/s/AKfycbz2XgToCgu_mWmyUOduU6KxQF2RPe49ZoD9cv6BBLKoBlerskbwKGkOg_pnmf1khPOw/exec';
const SHELL = 'go2go-shell-moved';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('go2go-shell') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// קבצי האפליקציה: קודם מהרשת, ואם אין רשת מהזיכרון
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(SHELL).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});

async function cfg(key, val) {
  const c = await caches.open('go2go-cfg');
  if (val !== undefined) return c.put('/cfg/' + key, new Response(String(val)));
  const r = await c.match('/cfg/' + key);
  return r ? r.text() : '';
}

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    const code = await cfg('code');
    const since = +(await cfg('last')) || 0;
    let list = [];
    try {
      const r = await fetch(API + '?api=alerts&code=' + encodeURIComponent(code) + '&since=' + since);
      list = (await r.json()).list || [];
    } catch (err) {}
    if (!list.length) {
      return self.registration.showNotification('go2go', { body: 'יש עדכון חדש באפליקציה', icon: 'icon-192.png', badge: 'icon-192.png', lang: 'he', dir: 'rtl' });
    }
    await cfg('last', Math.max.apply(null, list.map(a => a.id)));
    for (const a of list.slice(0, 3).reverse()) {
      await self.registration.showNotification(a.title, {
        body: a.body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'a' + a.id, lang: 'he', dir: 'rtl',
        data: { tab: /מכירות/.test(a.title) ? 'sales' : 'mac' }
      });
    }
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tab = (e.notification.data && e.notification.data.tab) || 'mac';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { c.postMessage({ tab: tab }); return c.focus(); }
    return self.clients.openWindow('./?tab=' + tab);
  }));
});
