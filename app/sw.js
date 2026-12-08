// «زمان» service worker. Scope: this folder only (/maktabti/app/), so it never touches the old site.
// Strategy: pages are network-first (3 s), everything else is stale-while-revalidate. On 'warm' it caches
// every file listed in precache.json (built by tools/build_precache.py), so the alley works offline.
const CACHE = 'zaman-v1';

self.addEventListener('install', e => { e.waitUntil(cacheShell().finally(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('zaman-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'warm') e.waitUntil?.(warm()); });

async function cacheShell() {
  const c = await caches.open(CACHE);
  await c.addAll(['./', './index.html', './css/tokens.css', './css/base.css', './js/app.js']).catch(() => {});
}
async function warm() {
  try {
    const list = await (await fetch('./precache.json', { cache: 'no-store' })).json();
    const c = await caches.open(CACHE);
    for (const path of list.files) {
      const url = new URL(path, self.registration.scope).href;
      if (!(await c.match(url))) await c.add(url).catch(() => {});
    }
  } catch {}
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
  e.respondWith(swr(req, e));
});

async function page(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(no, 3000))]);
    if (res.ok) c.put('./index.html', res.clone());
    return res;
  } catch {
    return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
  }
}
async function swr(req, e) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net;
}
