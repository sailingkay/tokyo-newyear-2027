/* 東京跨年 2026/27 — offline cache for the SPA.
   Bump CACHE_VERSION whenever app shell assets change. */
const CACHE_VERSION = "tokyo-ny-2027-v15";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./assets/js/trip-map-data.js",
  "./assets/js/trip-map.js",
  "./assets/vendor/leaflet/leaflet.js",
  "./assets/vendor/leaflet/leaflet.css",
  "./assets/vendor/leaflet/images/marker-icon.png",
  "./assets/vendor/leaflet/images/marker-shadow.png",
  "./assets/vendor/leaflet-markercluster/leaflet.markercluster.js",
  "./assets/vendor/leaflet-markercluster/MarkerCluster.css",
  "./assets/vendor/leaflet-markercluster/MarkerCluster.Default.css",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/images/poster-tokyo-2026-sm.webp",
  "./assets/images/family-walk.webp",
  "./assets/photos/tokyo-station-night.webp",
  "./assets/photos/akihabara-night.webp",
  "./assets/photos/meiji-jingu-torii.webp",
  "./assets/photos/skytree-bluehour.webp",
  "./assets/photos/ueno-pond.webp",
  "./assets/photos/shibuya-crossing.webp",
  "./assets/photos/shibuya-sky.webp",
  "./assets/photos/sumida-aquarium.webp"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("tokyo-ny-2027-") && k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // App navigations: network first so updates arrive; fall back to cached shell offline.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put("./index.html", copy));
          return res;
        })
        .catch(async () => (await caches.match("./index.html")) || (await caches.match("./")) || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }))
    );
    return;
  }

  // App shell (HTML/CSS/JS/manifest): network first so updates arrive together, cache fallback offline.
  const isShell = /\/(index\.html)?$/.test(url.pathname) || /\.(css|js|webmanifest)$/.test(url.pathname);
  if (isShell) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }))
    );
    return;
  }

  // Images, icons and downloads: cache first, otherwise fetch and keep a copy for offline use.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
