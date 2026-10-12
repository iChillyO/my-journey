const CACHE_NAME = 'my-journey-v1';
const ASSETS = [
  './',
  './index.html',
  './css/variables.css',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './css/sections.css',
  './js/storage.js',
  './js/theme.js',
  './js/auth.js',
  './js/settings.js',
  './js/plugins.js',
  './js/ai-provider.js',
  './js/ai-search.js',
  './js/ai-notes.js',
  './js/voice.js',
  './js/search.js',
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
    })
  );
});

// Fetch Event
self.addEventListener('fetch', event => {
  // We only cache GET requests
  if (event.request.method !== 'GET') return;
  
  // Ignore API calls, external CDN files (like Quill/Transformers) will be cached dynamically or rely on normal browser cache
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        // Return cached response if found
        if (cachedResponse) {
          return cachedResponse;
        }

        // Otherwise fetch from network
        return fetch(event.request).then(response => {
          // Check if we received a valid response
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }

          // Clone the response because it's a stream
          const responseToCache = response.clone();

          caches.open(CACHE_NAME)
            .then(cache => {
              // Optionally cache external CDNs (like lucide/quill) if we want true offline
              if (event.request.url.includes('unpkg') || event.request.url.includes('cdn.quilljs')) {
                cache.put(event.request, responseToCache);
              }
            });

          return response;
        });
      })
  );
});
