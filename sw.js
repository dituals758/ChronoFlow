importScripts('./version.js');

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
  './icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(STATIC).then(function (cache) {
      return Promise.all(
        ASSETS.map(function (url) {
          return cache.add(url).catch(function () { return null; });
        })
      );
    })
  );
});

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

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match(req).then(function (cached) {
        var network = fetch(req).then(function (res) {
          if (res && res.ok && res.headers.get('content-type') &&
            res.headers.get('content-type').indexOf('text/html') !== -1) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        }).catch(function () { return cached; });
        return cached || network;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) {
          return r || caches.match('./');
        });
      })
    );
    return;
  }

  if (url.pathname.endsWith('./changelog.json') || url.pathname.endsWith('./version.js')) {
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

  if (url.pathname.endsWith('.html')) {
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

  e.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var ct = res.headers.get('content-type') || '';
          if (ct.indexOf('text/html') === -1) {
            var copy = res.clone();
            caches.open(STATIC).then(function (c) { c.put(req, copy); });
          }
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});