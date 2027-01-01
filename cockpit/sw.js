// Hält das Cockpit auch ohne Internet bereit. Neue Versionen haben Vorrang.
const LAGER = "cockpit-1";
const DATEIEN = ["./", "style.css", "app.js", "leaflet.js", "leaflet.css", "anzeige.woff2", "symbol.png", "manifest.json"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(LAGER).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(LAGER).then((c) => c.put(e.request, k))); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
