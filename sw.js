importScripts('backend/push-sw.js'); /* closed-app push handlers (Firebase backend) — must stay first */
/* Service worker: offline-first app shell + data. Bump VERSION on every deploy
   (tools/extract.py does not touch this; README explains). */
var VERSION = 'jp27-v129-6eda1242bb-shell';
var SHELL = ['./', 'index.html', 'css/base.css', 'css/views.css', 'css/now.css', 'css/system.css', 'css/maplibre-gl.css', 'css/map.css', 'css/food.css', 'css/control.css', 'css/types.css', 'js/config.js', 'js/live.js',
  'js/core.js', 'js/plan.js', 'js/mine.js', 'js/reading.js', 'js/now.js', 'js/weather.js', 'js/views.js', 'js/nowcard.js', 'js/maproute.js', 'js/budget.js', 'js/mapview.js', 'js/maplibre-gl.js', 'js/routegeom.json', 'js/menus.js', 'data/menus.json', 'js/food.js', 'js/control.js', 'js/app.js',
  'backend/backend.js', 'backend/firebase-config.js', 'backend/push-sw.js', 'manifest.webmanifest',
  'vendor/firebase/13.2.0/firebase-app.js', 'vendor/firebase/13.2.0/firebase-auth.js',
  'vendor/firebase/13.2.0/firebase-firestore.js', 'vendor/firebase/13.2.0/firebase-messaging.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
var DATA = [];

/* Updates are atomic: a new VERSION downloads every file fresh (bypassing the HTTP cache) into a new cache, and
   the shell is only ever served from the cache it was installed with — never patched file-by-file — so a phone
   can't end up with new JS on old HTML. The page reloads into the new version at a quiet moment (js/app.js). */
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(SHELL.concat(DATA).map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSION && k !== MENU_CACHE && /^jp27-/.test(k); }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin !== location.origin && req.destination === 'image') {
    e.respondWith(menuPhoto(req));
    return;
  }
  if (url.origin !== location.origin) return; // weather, Firebase etc. go straight to the network
  if (/\/w-[0-9a-f]{32}\.json$/.test(url.pathname)) return; // the public widget feed (tools/widget_feed.mjs): always the network, never cached
  var isData = /\/data\/[^/]+\.json$/.test(url.pathname);
  if (isData && !url.pathname.endsWith('/data/menus.json')) {
    // stale-while-revalidate: answer from the cache at once (instant, works offline), refresh it in the background.
    // When the refreshed body differs, tell the open pages; js/app.js re-reads and shows "Plan updated".
    // No cached copy yet → plain network (and cache it).
    var revalidate = caches.open(VERSION).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (hit) {
        return fetch(req, { cache: 'no-cache' }).then(function (r) {
          if (!r.ok) return hit || r;
          var fresh = r.clone();
          return (hit ? hit.clone().text() : Promise.resolve(null)).then(function (old) {
            return fresh.clone().text().then(function (now) {
              return c.put(req, fresh).then(function () {
                if (hit && old !== now) notifyData(url.pathname);
                return hit ? null : r;
              });
            });
          });
        });
      });
    });
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) { e.waitUntil(revalidate.catch(function () {})); return hit; }
        return revalidate.then(function (r) { return r || fetch(req); });
      });
    }));
    return;
  }
  // app shell: straight from this version's cache (instant, works in airplane mode); any page in scope gets index.html
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      if (req.mode === 'navigate') return c.match('index.html').then(function (ix) { return ix || fetch(req); });
      return fetch(req);
    });
  }).catch(function () { return fetch(req); }));
});
function notifyData(path) {
  return self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (cl) { cl.postMessage({ type: 'jp27-data', path: path }); }); });
}
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (cs) { if (cs[0]) return cs[0].focus(); return self.clients.openWindow('./'); }));
});

/* Cross-origin photos are opaque, so bound storage by count. Only exact URLs
   from the installed catalog qualify. Map tiles and other images pass through. */
var MENU_CACHE = 'jp27-menu-photos', menuURLs;
async function menuPhoto(req) {
  if (!menuURLs) {
    menuURLs = caches.open(VERSION).then(c => c.match('data/menus.json')).then(r => r.json()).then(catalog => {
      var urls = new Set();
      Object.values(catalog).forEach(m => m.items.forEach(i => { if (i.photo) urls.add(i.photo); }));
      return urls;
    }).catch(() => new Set());
  }
  if (!(await menuURLs).has(req.url)) return fetch(req);
  var cache, hit;
  try {
    cache = await caches.open(MENU_CACHE);
    hit = await cache.match(req);
  } catch (_) { return fetch(req); }
  if (hit) return hit;
  var res = await fetch(req);
  if (res.ok || res.type === 'opaque') {
    try {
      await cache.put(req, res.clone());
      var keys = await cache.keys();
      await Promise.all(keys.slice(0, -36).map(k => cache.delete(k)));
    } catch (_) { /* Storage full: still show the network image. */ }
  }
  return res;
}
