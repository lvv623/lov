// SP-Daten: Wörterbücher SWTFSW/SWTPSW und Modulbeschreibungen .Cxx.
// Übertragen aus BimmerDaten, daten_parser.py (Copyright (C) 2025 Filip Dzitko, GPL-3.0). Geändert: strengere Grenzen,
// keine stillen Ersatzwerte. Mit keiner echten SP-Datei geprüft, daher Status "sekundär".
const TEXT = new TextDecoder("windows-1252");
const w16 = (b, p) => b[p] | (b[p + 1] << 8);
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
    p += 1 + b[p] * 4;
    const wort = w16(b, p) + w16(b, p + 2) * 65536, byte = w16(b, p + 4), fsw = w16(b, p + 6);
    p += 8; p += 1 + b[p]; p += 2;
    const maske = b[p++];
    p += 1 + b[p]; p += 1 + b[p];
    const werte = [];
    while (p < b.length - 6 && b[p + 2] === 0x10 && b[p + 3] === 0) {
      const psw = w16(b, p + 4); p += 6;
      if (b[p++]) { werte.push({ psw, daten: b[p + 1] }); p += 2; } else werte.push({ psw, daten: null });
    }
    if (werte.length && p <= b.length) r.push({ gruppe, fsw, wort, byte, maske, werte });
  }
  return r;
}
export const benenne = (modul, fsw, psw) => modul.map((f) => ({ ...f, name: fsw?.[f.fsw] ?? null, werte: f.werte.map((w) => ({ ...w, name: psw?.[w.psw] ?? null })) }));
