/* sw.js - Service Worker: caches static assets only, never data */
const CACHE = "tamween-pro-v4";
const ASSETS = [
  "./", "./index.html", "./styles.css?v=20", "./boot.js?v=1", "./boot-ready.js?v=1", "./config.js?v=1", "./branding.js?v=1", "./demo.js?v=2", "./api.js?v=4", "./auth.js?v=4", "./search.js?v=2", "./cashier.js?v=3",
  "./ui.js?v=5", "./names.js?v=2", "./sidebar.js?v=2", "./sidebar.css?v=8", "./tamween.js?v=2", "./backup.js?v=2",
  "./dashboard.js?v=3", "./year-archive-page.js?v=2", "./users.js?v=3", "./log.js?v=2",
  "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }));
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

self.addEventListener("fetch", function (e) {
  const req = e.request;
  if (req.method !== "GET") return;                 // never touch POST data calls
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;       // no cross-origin caching
  e.respondWith(
    caches.match(req).then(function (hit) {
      const network = fetch(req).then(function (resp) {
        if (resp && resp.status === 200) {
          caches.open(CACHE).then(function (c) { c.put(req, resp.clone()); });
        }
        return resp;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
