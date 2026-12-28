/* Mirror of installable SW without FCM binding name */
/* Synapse EduCore — PWA shell + installability (fetch required by Chrome) */
const CACHE = 'synapse-shell-v4';
const SHELL_URLS = ['/manifest.webmanifest', '/pwa-icon-192.png', '/pwa-icon-512.png', '/favicon-32.png', '/open'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE);
        await Promise.all(SHELL_URLS.map((url) => cache.add(url).catch(() => null)));
      } catch (_) {}
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match('/open');
        return cached || caches.match('/') || Response.error();
      })
    );
    return;
  }

  // JS/CSS/assets: network-first (prevents white screen after deploys from stale bundles)
  if (/\.(js|css)$/i.test(url.pathname) || url.pathname.startsWith('/assets/')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          try {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
            }
          } catch (_) {}
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((res) => {
          try {
            if (res && res.ok && /\.(png|webmanifest|svg|woff2?|ico)$/i.test(url.pathname)) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
            }
          } catch (_) {}
          return res;
        })
        .catch(() => cached);
    })
  );
});

