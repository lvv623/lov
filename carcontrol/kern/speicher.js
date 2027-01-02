// Backups, Verlauf und Profile im Browserspeicher, große ECU-Dateien in IndexedDB.
export function macheSpeicher(lager = globalThis.localStorage) {
  const notfall = new Map();
  let dauerhaft = true;
  try { lager.setItem("cc_test", "1"); lager.removeItem("cc_test"); } catch { dauerhaft = false; }
  const hole = (k) => { const t = dauerhaft ? lager.getItem("cc_" + k) : notfall.get(k); try { return t ? JSON.parse(t) : []; } catch { return []; } };
  const setze = (k, v) => { const t = JSON.stringify(v); if (dauerhaft) lager.setItem("cc_" + k, t); else notfall.set(k, t); };
  return {
    get dauerhaft() { return dauerhaft; },
    liste: hole,
    lege(k, x) { setze(k, [x, ...hole(k).filter((y) => y.id !== x.id)]); },
    entferne(k, id) { setze(k, hole(k).filter((y) => y.id !== id)); },
  };
}
let db;
const oeffne = () => (db ??= new Promise((ok, nein) => {
  const r = indexedDB.open("carcontrol", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("dateien", { keyPath: "id" });
  r.onsuccess = () => ok(r.result); r.onerror = () => { db = undefined; nein(r.error); };
}));
const tat = async (art, f) => { const t = (await oeffne()).transaction("dateien", art), r = f(t.objectStore("dateien")); return new Promise((ok, nein) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => nein(t.error); }); };
export const dateien = { lege: (x) => tat("readwrite", (s) => s.put(x)), alle: () => tat("readonly", (s) => s.getAll()), entferne: (id) => tat("readwrite", (s) => s.delete(id)) };
