// Rireki のオフライン対応。ネットワーク優先で、取れなかったときだけキャッシュを返す（古い版が残り続けないように）。
// 入力した個人情報は localStorage にあり、ここでは扱わない（ページと JS・CSS・画像だけをキャッシュする）。
const CACHE = 'rireki-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('rireki-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const index = await caches.match(new URL('./', self.registration.scope).href);
          if (index) return index;
        }
        return Response.error();
      }),
  );
});
