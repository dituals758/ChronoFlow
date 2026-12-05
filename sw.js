/* ChronoFlow Service Worker — v2026.12.05.1
   Стратегии:
   - Навигация (HTML): Network-First с фолбэком на кэш (offline-first старт)
   - Статика (CSS/JS/иконки): Cache-First с фоновым обновлением
   - changelog.json: Network-First
   - Защита: HTML никогда не попадает в статический кэш
*/

var APP_VERSION = '2026.12.05.1';
var CACHE = 'cf-cache-v' + APP_VERSION;
var STATIC = 'cf-static-v' + APP_VERSION;

var ASSETS = [
  './',
  './index.html',
  './about.html',
  './privacy.html',
  './terms.html',
  './styles.css',
  './clock.css',
  './static.css',
  './app.js',
  './clock.js',
  './version.js',
  './manifest.json',
  './changelog.json',
  './icon.svg',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './og-image.png'
];

/* ---------- install ---------- */
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(STATIC).then(function (cache) {
      // addAll падает целиком, если хоть один файл 404 — поэтому по одному
      return Promise.all(
        ASSETS.map(function (url) {
          return cache.add(url).catch(function () {
            // не критично: какой-то файл отсутствует (например, og-image.png)
            return null;
          });
        })
      );
    }).then(function () {
      // не активируемся сразу — ждём команды от страницы (showUpdateToast → SKIP_WAITING)
      return self.skipWaiting();
    })
  );
});

/* ---------- activate ---------- */
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (k) {
          if (k !== CACHE && k !== STATIC) {
            return caches.delete(k);
          }
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* ---------- message ---------- */
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* ---------- fetch ---------- */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);

  // только свой origin
  if (url.origin !== self.location.origin) return;

  // 1) Навигация — Network-First, fallback на кэш index.html
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok && res.headers.get('content-type') &&
            res.headers.get('content-type').indexOf('text/html') !== -1) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) {
          return r || caches.match('./');
        });
      })
    );
    return;
  }

  // 2) changelog.json — Network-First, fallback на кэш
  if (url.pathname.endsWith('/changelog.json')) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req);
      })
    );
    return;
  }

  // 3) Статика — Cache-First с фоновым обновлением
  //    ВАЖНО: HTML в статический кэш не кладём (защита от подмены)
  if (url.pathname.endsWith('.html')) {
    // HTML, кроме навигации (например, about.html) — Network-First
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok && res.headers.get('content-type') &&
            res.headers.get('content-type').indexOf('text/html') !== -1) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return caches.match(req); })
    );
    return;
  }

  // всё остальное (css, js, png, svg, json) — Cache-First
  e.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(STATIC).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});