// Kennfeld-Definitionen im TunerPro-Format (XDF). Kennfelder gibt es nur aus Dateien des Nutzers.
// Was die App nicht sicher deuten kann, lehnt sie ab, statt falsche Zahlen zu zeigen.
export function formel(t) {
  const s = String(t ?? "X").replace(/\s/g, "");
  let i = 0;
  const atom = () => {
    if (s[i] === "-") { i++; const a = atom(); return (x) => -a(x); }
    if (s[i] === "(") { i++; const a = summe(); if (s[i++] !== ")") throw new Error("Formel nicht lesbar"); return a; }
    if (/x/i.test(s[i] ?? "")) { i++; return (x) => x; }
    const m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i));
    if (!m) throw new Error("Formel nicht lesbar");
    i += m[0].length; return () => +m[0];
  };
  const kette = (unter, zeichen) => () => { let a = unter(); while (i < s.length && zeichen.includes(s[i])) { const z = s[i++], l = a, r = unter(); a = { "+": (x) => l(x) + r(x), "-": (x) => l(x) - r(x), "*": (x) => l(x) * r(x), "/": (x) => l(x) / r(x) }[z]; } return a; };
  const produkt = kette(atom, "*/"), summe = kette(produkt, "+-"), f = summe();
  if (i !== s.length) throw new Error("Formel nicht lesbar");
  return f;
}
export function liesZahl(b, adr, bits, flags) {
  if (![8, 16, 32].includes(bits) || flags & ~0x10007) throw new Error("Zahlenformat wird nicht unterstützt");
  if (adr < 0 || adr + bits / 8 > b.length) throw new Error("Adresse liegt außerhalb der Datei");
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), lsb = !!(flags & 2);
  if (flags & 0x10000) { if (bits !== 32) throw new Error("Zahlenformat wird nicht unterstützt"); return v.getFloat32(adr, lsb); }
  return v[`get${flags & 1 ? "Int" : "Uint"}${bits}`](adr, lsb);
}
const num = (t, e) => { const n = Number(t); if (t === null || t === undefined || t === "" || !Number.isFinite(n)) { if (e !== undefined) return e; throw new Error("Zahl fehlt in der Definition"); } return n; };
const txt = (e, n) => e.querySelector(`:scope > ${n}`)?.textContent.trim() ?? "";

export function leseXdf(doc) {
  const kopf = doc.querySelector("XDFHEADER");
  if (!kopf) throw new Error("Keine XDF-Datei");
  const bo = kopf.querySelector("BASEOFFSET"), basis = bo ? num(bo.getAttribute("offset"), 0) * (bo.getAttribute("subtract") === "1" ? -1 : 1) : 0;
  const kat = Object.fromEntries([...kopf.querySelectorAll("CATEGORY")].map((c) => [num(c.getAttribute("index"), -1), c.getAttribute("name") ?? ""]));
  return [...doc.querySelectorAll("XDFTABLE")].map((t) => {
    const achsen = Object.fromEntries([...t.querySelectorAll(":scope > XDFAXIS")].map((a) => [a.getAttribute("id"), a]));
    const achse = (a) => {
      if (!a) return null;
      const e = a.querySelector("EMBEDDEDDATA"), ad = e?.getAttribute("mmedaddress");
      return { anzahl: num(txt(a, "indexcount"), 1), einheit: txt(a, "units"), formel: a.querySelector("MATH")?.getAttribute("equation") ?? "X", marken: [...a.querySelectorAll("LABEL")].map((l) => l.getAttribute("value")),
        daten: ad ? { adr: num(ad) + basis, bits: num(e.getAttribute("mmedelementsizebits"), 8), flags: num(e.getAttribute("mmedtypeflags"), 0), schritt: [num(e.getAttribute("mmedmajorstridebits"), 0), num(e.getAttribute("mmedminorstridebits"), 0)] } : null };
    };
    const kategorien = [...t.querySelectorAll(":scope > CATEGORYMEM")].map((c) => kat[num(c.getAttribute("category"), 0) - 1]).filter(Boolean);
    return { titel: txt(t, "title") || "Ohne Namen", text: txt(t, "description"), kategorien, x: achse(achsen.x), y: achse(achsen.y), z: achse(achsen.z) };
  });
}
export function liesKennfeld(b, t) {
  if (!t.z?.daten) throw new Error("Kennfeld hat keine Adresse");
  const nx = t.x?.anzahl ?? 1, ny = t.y?.anzahl ?? 1;
  if (!(nx * ny > 0 && nx * ny <= 4096)) throw new Error("Kennfeld ist zu groß");
  const reihe = (a, n) => {
    if (!a) return Array.from({ length: n }, (_, i) => i);
    if (!a.daten) { const m = a.marken.map(Number); return m.length === n && m.every(Number.isFinite) ? m : Array.from({ length: n }, (_, i) => i); }
    if (a.daten.schritt.some(Boolean)) throw new Error("Achse mit Sonderabstand wird nicht unterstützt");
    const f = formel(a.formel); return Array.from({ length: n }, (_, i) => f(liesZahl(b, a.daten.adr + (i * a.daten.bits) / 8, a.daten.bits, a.daten.flags)));
  };
  const d = t.z.daten, f = formel(t.z.formel);
  if (d.schritt.some(Boolean)) throw new Error("Kennfeld mit Sonderabstand wird nicht unterstützt");
  const spalten = !!(d.flags & 4);
  return { x: reihe(t.x, nx), y: reihe(t.y, ny), xName: t.x?.einheit ?? "", yName: t.y?.einheit ?? "", zName: t.z.einheit ?? "",
    werte: Array.from({ length: ny }, (_, r) => Array.from({ length: nx }, (_, c) => f(liesZahl(b, d.adr + ((spalten ? c * ny + r : r * nx + c) * d.bits) / 8, d.bits, d.flags)))) };
}
// Motorschutz und Abgasreinigung bleiben immer schreibgeschützt.
const SCHUTZ = /\b(dtc|cdk|fault|fehler|diag|egr|agr|dpf|gpf|opf|scr|adblue|nox|cat|kat|katalysator|catalyst|lambda|o2|oxygen|sonde|knock|klopf|egt|abgas\w*|exhaust|limit\w*|begrenz\w*|max\w*|protect\w*|schutz|notlauf|limp|temp\w*|overboost|cutoff|readiness|misfire|immo|ews|checksum)/i;
export const geschuetzt = (t) => SCHUTZ.test([t.titel, t.text, ...(t.kategorien ?? [])].join(" ").replace(/[_\-/().,]/g, " "));
