// Merkt Projekte, Vorlagen und fertige Videos auf diesem Gerät
const db = new Promise((ja) => { try { const r = indexedDB.open("edit-studio", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => ja(r.result); r.onerror = () => ja(null); } catch { ja(null); } });
export const merke = async (k, v) => { const d = await db; if (!d) return false; return new Promise((ja) => { try { const t = d.transaction("k", "readwrite"); t.objectStore("k").put(v, k); t.oncomplete = () => ja(true); t.onerror = t.onabort = () => ja(false); } catch { ja(false); } }); };
export const hole = async (k) => { const d = await db; if (!d) return; return new Promise((ja) => { try { const r = d.transaction("k").objectStore("k").get(k); r.onsuccess = () => ja(r.result); r.onerror = () => ja(); } catch { ja(); } }); };
export const wirf = async (k) => { const d = await db; if (!d) return; return new Promise((ja) => { const t = d.transaction("k", "readwrite"); t.objectStore("k").delete(k); t.oncomplete = t.onerror = () => ja(); }); };
export const alles = async () => { const d = await db; if (!d) return; return new Promise((ja) => { const t = d.transaction("k", "readwrite"); t.objectStore("k").clear(); t.oncomplete = t.onerror = () => ja(); }); };
export const fest = () => navigator.storage?.persist?.().catch(() => {});
export const platz = async () => { try { return (await navigator.storage.estimate()).usage ?? 0; } catch { return 0; } };
