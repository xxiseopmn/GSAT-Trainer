const scope = new URL(self.registration.scope);
const cachePrefix = 'gsat-trainer:' + scope.pathname;
const cacheName = cachePrefix + ':v3';
const assets = new Set([
  './', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png'
].map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...assets])));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key =>
      key !== cacheName && (key.startsWith(cachePrefix + ':') || key === 'gsat-v2-pwa-1')
    ).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin ||
      !url.pathname.startsWith(scope.pathname)) return;
  const isNavigation = request.mode === 'navigate';
  if (!isNavigation && !assets.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = isNavigation ? new URL('./index.html', scope).href : url.href;
    try {
      const response = await fetch(request);
      if (response.ok) {
        try {
          await cache.put(key, response.clone());
        } catch (error) {
          console.warn('GSAT 오프라인 캐시 저장 실패', error);
        }
      } else if (response.status >= 500) {
        return (await cache.match(key)) || response;
      }
      return response;
    } catch {
      return (await cache.match(key)) || Response.error();
    }
  })());
});
