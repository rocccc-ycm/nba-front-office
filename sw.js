const CACHE_NAME = 'nba-front-office-2026-27-v15-audit-courtside';
const APP_FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg', './nba_schedule_2026_27.js', './courtside-2027.css?v=3', './audit-fixes-2027.js?v=2'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // Always prefer the published HTML for page navigations. This prevents
  // an old cached index.html from hiding a newly deployed franchise update.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request,{cache:'no-store'}).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy)).catch(() => {});
        }
        return response;
      }).catch(() => caches.match(request).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
      }
      return response;
    }).catch(() => caches.match('./index.html')))
  );
});
