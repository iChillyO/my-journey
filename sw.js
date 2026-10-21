const CACHE_NAME = 'my-journey-v16';
const ASSETS = [
  './',
  './index.html',
  './css/variables.css',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './css/sections.css',
  './js/storage.js',
  './js/backup.js',
  './js/theme.js',
  './js/auth.js',
  './js/settings.js',
  './js/plugins.js',
  './js/ai-provider.js',
  './js/ai-search.js',
  './js/ai-notes.js',
  './js/voice.js',
  './js/search.js',
  './js/folders.js',
  './js/dashboard.js',
  './js/braindump.js',
  './js/goals.js',
  './js/tasks.js',
  './js/calendar.js',
  './js/progress.js',
  './js/journal.js',
  './js/share.js',
  './js/app.js',
  './assets/favicon.svg'
];

// Install Event
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate Event
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(keys
        .filter(key => key !== CACHE_NAME)
        .map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event
self.addEventListener('fetch', event => {
  // We only cache GET requests
  if (event.request.method !== 'GET') return;

  // For HTML navigation requests, use network-first to get fresh code immediately
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // Stale-while-revalidate or cache-first for other assets
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(event.request).then(response => {
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }

          const responseToCache = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => {
              if (event.request.url.includes('unpkg') || event.request.url.includes('cdn.quilljs')) {
                cache.put(event.request, responseToCache);
              }
            });

          return response;
        });
      })
  );
});
