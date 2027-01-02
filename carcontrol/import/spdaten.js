// SP-Daten: Wörterbücher SWTFSW/SWTPSW und Modulbeschreibungen .Cxx.
// Übertragen aus BimmerDaten, daten_parser.py (Copyright (C) 2025 Filip Dzitko, GPL-3.0). Geändert: Die Felder sind nach
// dem NCS-Dummy-Handbuch gedeutet (Kapitel 4.1.1: {Block} Stelle Länge FSW ... (Maske)). Blocknummer und mehrbytige
// Werte kommen dazu. Mit keiner echten SP-Datei geprüft, daher Status "sekundär".
const TEXT = new TextDecoder("windows-1252");
const w16 = (b, p) => b[p] | (b[p + 1] << 8), w32 = (b, p) => w16(b, p) + w16(b, p + 2) * 65536;
const bisNull = (b, p) => { const e = b.indexOf(0, p); return e < 0 ? null : [TEXT.decode(b.subarray(p, e)), e]; };

export function leseSwt(b) {
  const r = {};
  for (let p = 0; p < b.length - 6; p++) {
    if (b[p + 2] !== 1 || b[p + 3] !== 0 || b[p + 6] < 0x30) continue;
    const t = bisNull(b, p + 6);
    if (!t) break;
    if (t[0].length < 40 && /^[\p{L}\p{N}_/.\-&%[\]]+$/u.test(t[0])) { r[w16(b, p + 4)] = t[0]; p = t[1]; }
  }
  return r;
}
export function leseCxx(b) {
  const r = [];
  let gruppe = "";
  for (let pos = 0; pos < b.length - 20; pos++) {
    if (b[pos + 3] !== 0) continue;
    if (b[pos + 2] === 6) { const t = bisNull(b, pos + 15); if (t && /^[ -~]{3,}$/.test(t[0])) gruppe = t[0]; continue; }
    if (b[pos + 2] !== 0x12) continue;
    let p = pos + 4;
    const nb = b[p++], bloecke = [];
    if (p + nb * 4 > b.length) continue;
    for (let i = 0; i < nb; i++, p += 4) bloecke.push(w32(b, p));
    const stelle = w32(b, p), laenge = w16(b, p + 4), fsw = w16(b, p + 6);
    p += 8; p += 1 + b[p];
    const nm = w16(b, p), maske = Array.from(b.slice(p + 2, p + 2 + nm)); p += 2 + nm;
    if (!nm || nm !== laenge || nm > 255 || nb > 1 || bloecke[0] > 0xffff || p >= b.length) continue; // lieber weglassen als falsch deuten
    p += 1 + b[p]; p += 1 + b[p];
    const werte = [];
    while (p < b.length - 6 && b[p + 2] === 0x10 && b[p + 3] === 0) {
      const psw = w16(b, p + 4), n = w16(b, p + 6);
      if (n > 255 || p + 8 + n > b.length) break;
      werte.push({ psw, daten: n ? Array.from(b.slice(p + 8, p + 8 + n)) : null }); p += 8 + n;
    }
    if (werte.length) r.push({ gruppe, fsw, block: bloecke[0] ?? 0, stelle, laenge, maske, werte });
  }
  return r;
}
export const benenne = (modul, fsw, psw) => modul.map((f) => ({ ...f, name: fsw?.[f.fsw] ?? null, werte: f.werte.map((w) => ({ ...w, name: psw?.[w.psw] ?? null })) }));

// NETTODAT.TRC: "B 00300500,0010,96,1E,..." nach Kapitel 3.2.2. Andere Zeilenarten sind nicht belegt und bleiben unklar.
export function leseNettodat(text) {
  const speicher = new Map(), unklar = [];
  text.split(/\r?\n/).forEach((z, i) => {
    if (!z.trim()) return;
    const m = /^\s*B\s+([0-9A-F]{8}),([0-9A-F]{4}),((?:[0-9A-F]{2},)*[0-9A-F]{2}),?\s*$/i.exec(z), d = m?.[3].split(",").map((x) => parseInt(x, 16));
    if (!m || d.length !== parseInt(m[2], 16)) { unklar.push({ zeile: i + 1, text: z.trim().slice(0, 120) }); return; }
    d.forEach((x, k) => speicher.set(parseInt(m[1], 16) + k, x));
  });
  if (!speicher.size) throw new Error("Keine lesbaren Nettodaten");
  return { speicher, unklar };
}
export const adresseVon = (f) => f.block * 256 + f.stelle;
export const blockeVon = (modul) => [...new Set(modul.map((f) => f.block))].sort((a, b) => a - b);

// Liest die Werte eines benannten Moduls aus dem Speicherabbild. wert ist null, wenn kein hinterlegter Wert passt.
export function deuteSpeicher(modul, speicher) {
  return modul.map((f) => {
    const a = adresseVon(f), roh = f.maske.map((_, i) => speicher.get(a + i));
    if (roh.some((x) => x === undefined)) return { ...f, zustand: "fehlt" };
    let ist;
    if (f.laenge === 1) { const schub = Math.clz32(f.maske[0] & -f.maske[0]) ^ 31; ist = f.maske[0] ? [(roh[0] & f.maske[0]) >> schub] : null; }
    else ist = f.maske.every((m) => m === 255) ? roh : null; // Teilmasken über mehrere Bytes sind nicht dokumentiert
    if (!ist) return { ...f, roh, zustand: "unklar" };
    const w = f.werte.find((x) => x.daten && x.daten.length === ist.length && x.daten.every((y, i) => y === ist[i]));
    return { ...f, roh, ist, wert: w ?? null, zustand: w ? "gelesen" : "ohne Namen" };
  });
}
