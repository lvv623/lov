// Hält das Studio auch ohne Internet bereit. Oberfläche: neue Version zuerst; große Dateien: aus dem Lager.
const LAGER = "studio-3", FEST = /\/(lib|dinge|schriften)\//;
const DATEIEN = ["./", "app.css", "manifest.json", "symbol.png", ...["app", "demo", "editor", "export", "hoeren", "karte", "ki", "klang", "motor", "ort", "plan", "quelle", "regler", "schlau", "seiten", "stile", "ton", "ui"].map((n) => `js/${n}.js`), "schriften/schriften.css", ...["anton", "archivo-black", "bodoni-moda", "great-vibes", "inter-tight", "oxanium"].flatMap((n) => [`schriften/${n}.woff2`, `schriften/${n}-ext.woff2`])];
self.addEventListener("install", (e) => e.waitUntil(caches.open(LAGER).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("studio-") && n !== LAGER).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  const netz = () => fetch(e.request).then((r) => { if (r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(LAGER).then((c) => c.put(e.request, k))); } return r; });
  e.respondWith(FEST.test(e.request.url) ? caches.match(e.request).then((r) => r ?? netz()) : netz().catch(() => caches.match(e.request, { ignoreSearch: true })));
});
