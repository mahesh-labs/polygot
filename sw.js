const CACHE_NAME = 'polygot-v192';
const ASSETS = [
  './',
  './index.html',
  './privacy.html',
  './styles.css',
  './app.js',
  './assets/icons/polygot-icon.svg',
  './assets/icons/polygot-192.png',
  './assets/icons/polygot-512.png',
  './src/icons.js',
  './src/mascot.js',
  './src/appIcons.js',
  './src/soundEffects.js',
  './src/updater.js',
  './vendor/html2canvas.min.js',
  './src/contentSync.js',
  './src/appStructure.js',
  './src/nodeRenderer.js',
  './src/notifications.js',
  './src/roles.js',
  './src/achievementIcons.js',
  './src/achievements.js',
  './src/courseMatrix.js',
  './src/srs.js',
  './src/exercises.js',
  './src/scripts.js',
  './src/strokeGuides.js',
  './src/drawboard.js',
  './src/config.js',
  './src/catalog.js',
  './src/googleSync.js',
  './manifest.webmanifest',
  './courses/registry.json',
  './courses/schema.json',
  './courses/roles.json',
  './courses/review-queue.json',
  './courses/app-structure.json',
  './courses/nodes/registry.json',
  './courses/matrix/syllabus.json',
  './courses/strokes/tamil.json',
  './courses/strokes/malayalam.json',
  './courses/strokes/hindi.json',
  './courses/strokes/kannada_telugu.json',
  './courses/strokes/arabic.json',
  './courses/strokes/alpha_ko_ru_latin.json',
  './courses/strokes/cjk.json',
  // AUTO-GENERATED MATRIX LANGS START
  './courses/langs/en.json',
  './courses/langs/ml.json',
  './courses/langs/ta.json',
  './courses/langs/kn.json',
  './courses/langs/te.json',
  './courses/langs/hi.json',
  './courses/langs/ja.json',
  './courses/langs/zh.json',
  './courses/langs/ko.json',
  './courses/langs/ar.json',
  './courses/langs/es.json',
  './courses/langs/fr.json',
  './courses/langs/ru.json',
  './courses/langs/sv.json',
  './courses/i18n/en.json',
  './courses/i18n/ml.json',
  './courses/i18n/ta.json',
  './courses/i18n/kn.json',
  './courses/i18n/te.json',
  './courses/i18n/hi.json',
  './courses/i18n/ja.json',
  './courses/i18n/zh.json',
  './courses/i18n/ko.json',
  './courses/i18n/ar.json',
  './courses/i18n/es.json',
  './courses/i18n/fr.json',
  './courses/i18n/ru.json',
  './courses/i18n/sv.json'
  // AUTO-GENERATED MATRIX LANGS END
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== 'polygot-live-courses-v2')
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/__desktop/')
  ) {
    return; // Let API, desktop OAuth bridge, GitHub catalog & Google requests pass straight through
  }

  const isHtmlNav =
    event.request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('.html') ||
    url.pathname === '/studio' ||
    url.pathname === '/app.js' ||
    url.pathname === '/src/courseMatrix.js' ||
    url.pathname === '/src/googleSync.js' ||
    url.pathname === '/src/strokeGuides.js' ||
    url.pathname === '/src/nodeRenderer.js' ||
    url.pathname === '/src/appStructure.js' ||
    url.pathname === '/src/contentSync.js' ||
    url.pathname === '/src/config.js' ||
    url.pathname === '/src/drawboard.js' ||
    url.pathname === '/src/scripts.js';

  if (isHtmlNav) {
    // Fast network-first with 2.5s timeout so flaky mobile data never stalls page open
    event.respondWith(
      Promise.race([
        fetch(event.request).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
          }
          return res;
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('nav-timeout')), 2500))
      ]).catch(() => caches.match(event.request).then((hit) => hit || fetch(event.request)))
    );
    return;
  }

  // Stale-While-Revalidate for JS/CSS/JSON/images: instant <10ms mobile load from cache + silent background update
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkPromise = fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkPromise;
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetView = event.notification?.data?.targetView || 'syllabus';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({ type: 'OPEN_VIEW', targetView });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('./');
      }
    })
  );
});
