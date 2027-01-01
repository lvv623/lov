// Hält das Cockpit auch ohne Internet bereit. Neue Versionen haben Vorrang.
// Bei jedem Update die Zahl hier und in index.html (?v=) erhöhen.
const LAGER = "cockpit-4";
const DATEIEN = ["./", "style.css?v=4", "app.js?v=4", "verbindung.js?v=4", "leaflet.js", "leaflet.css", "anzeige.woff2", "marker.woff2", "symbol.png", "manifest.json"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(LAGER).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("cockpit-") && n !== LAGER).map((n) => caches.delete(n)))).then(() => self.clients.claim()),
));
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
