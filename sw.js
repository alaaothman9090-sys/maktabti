// The old «مكتبتي» worker, retired: /maktabti/ now opens «زمان» (/maktabti/app/, with its own worker) and the old
// app lives at classic.html without offline mode. This version deletes the old offline cache, unregisters itself,
// and reloads open pages so returning visitors see the new site instead of a cached old one.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('maktabti-')).map(k => caches.delete(k)));
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) { try { c.navigate(c.url); } catch (_) {} }
})()));
