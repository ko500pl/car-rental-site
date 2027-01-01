/* RentUp PWA service worker. Network-first everything, cache-first only for
   content-hashed files, whose address changes whenever their content does.
   build.py puts the build id into the cache name (write_service_worker), so
   every deploy starts an empty cache and activate deletes the older ones. */
const CACHE = "rentup-__BUILD_ID__";
/* Pages are cached after their first successful visit. Keeping the large home/map
   documents out of install avoids downloading them twice during first load. */
const CORE = ["/assets/manifest.webmanifest", "/assets/app-icon-192.png", "/assets/app-icon-512.png"];
/* write_hashed(): name.<md5 prefix>.js|css. Photos end in "-20260830.webp" — a date, not a hash. */
const HASHED = /^\/assets\/.+\.[0-9a-f]{6,32}\.(?:js|css)$/;
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url), page = request.mode === "navigate";
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (/^\/(?:admin|agent)(?:\/|$)/.test(url.pathname)) return;
  /* A corrupt or blocked Cache Storage means "not cached"; it must never fail the response. */
  const lookup = (key, options) => Promise.resolve().then(() => caches.match(key, options)).catch(() => undefined);
  /* Ad landing URLs (?utm_source=…&fbclid=…) are unique per click: storing them
     would keep one full copy of the page per visit. */
  const load = () => fetch(request).then(response => {
    if (response.status === 200 && !url.search) {
      const copy = response.clone();
      event.waitUntil(Promise.resolve().then(() => caches.open(CACHE))
        .then(cache => cache.put(request, copy)).catch(() => {}));
    }
    return response;
  });
  if (HASHED.test(url.pathname) && !url.search) {
    event.respondWith(lookup(request).then(hit => hit || load()));
    return;
  }
  event.respondWith(load().catch(error =>
    lookup(request, { ignoreSearch: page })
      .then(hit => hit || (page ? lookup("/") : undefined))
      .then(hit => { if (hit) return hit; throw error; })));
});
