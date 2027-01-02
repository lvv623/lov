// Hält die App ohne Internet bereit. Neue Version zuerst, sonst aus dem Lager.
const LAGER = "carcontrol-4";
const DATEIEN = ["./", "style.css", "manifest.json", "symbol.png", "anzeige.woff2", ...["app", "bau", "codieren", "daten", "grafik", "start", "tuning", "verlauf"].map((n) => `ui/${n}.js`), ...["adapter", "auslesen", "codierung", "debug", "definition", "elm", "fahrzeug", "hex", "isotp", "katalog", "sim", "speicher"].map((n) => `kern/${n}.js`), ...["importer", "prg", "spdaten", "trc"].map((n) => `import/${n}.js`), ...["datei", "flash", "live", "modell", "xdf"].map((n) => `tuning/${n}.js`), "daten/aufzeichnung.js", "daten/e9x.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(LAGER).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("carcontrol-") && n !== LAGER).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(LAGER).then((c) => c.put(e.request, k))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
