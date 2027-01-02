// FSW_PSW.TRC / .MAN von NCS Expert: lesbare Codierung, Funktionsname (FSW) und darunter eingerückt der Wert (PSW).
// Aufbau geprüft an den TRC-Dateien aus github.com/dzid26/BMW_coding (19 Dateien, keine unklare Zeile).
export function leseTrc(text) {
  const eintraege = [], unklar = [], da = new Map();
  let f = null;
  const fertig = () => { if (f) eintraege.push(f); };
  text.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((z, i) => {
    if (!z.trim()) return;
    const m = /^(\s*)([A-Za-z0-9_ÄÖÜäöüß./+-]+)\s*$/.exec(z);
    if (!m) { unklar.push({ zeile: i + 1, text: z.trim().slice(0, 120) }); return; }
    if (!m[1]) { fertig(); f = { name: m[2], werte: [] }; da.set(m[2], (da.get(m[2]) ?? 0) + 1); }
    else if (f) f.werte.push(m[2]);
    else unklar.push({ zeile: i + 1, text: z.trim().slice(0, 120) });
  });
  fertig();
  if (!eintraege.some((e) => e.werte.length)) throw new Error("Kein lesbarer FSW/PSW-Text");
  return { eintraege, unklar, doppelt: [...da].filter(([, n]) => n > 1).map(([n]) => n) };
}
export function vergleicheTrc(a, b) {
  const w = (t) => new Map(t.eintraege.map((e) => [e.name, e.werte.join(", ")])), x = w(a), y = w(b);
  return [...new Set([...x.keys(), ...y.keys()])].filter((n) => x.get(n) !== y.get(n)).map((name) => ({ name, von: x.get(name) ?? null, nach: y.get(name) ?? null }));
}
