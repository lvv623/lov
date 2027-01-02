// Liest EDIABAS-Dateien (PRG, GRP). Aufbau nach EdiabasNet.cs aus ediabaslib: Daten sind mit 0xF7 verknüpft,
// Zeiger stehen offen bei 0x7C (benutzte Dateien), 0x84 (Tabellen), 0x88 (Jobs), 0x90 (Texte), 0x94 (Version).
const CP = new TextDecoder("windows-1252"), SCHLUESSEL = 0xf7;
export const KENNUNG = "@EDIABAS OBJECT";

export function lesePrg(puffer) {
  const b = new Uint8Array(puffer), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 0x98 || CP.decode(b.subarray(0, KENNUNG.length)) !== KENNUNG) throw new Error("Keine EDIABAS-Datei");
  const klar = (o, n) => { if (o < 0 || o + n > b.length) throw new Error("Datei ist abgeschnitten"); return b.slice(o, o + n).map((x) => x ^ SCHLUESSEL); };
  const text = (o, n) => { const t = klar(o, n), e = t.indexOf(0); return CP.decode(e < 0 ? t : t.subarray(0, e)); };
  const zahl = (o) => { const t = klar(o, 4); return new DataView(t.buffer).getInt32(0, true); };
  const zeiger = (o) => v.getInt32(o, true);
  const anzahl = (n, max) => { if (n < 0 || n > max) throw new Error("Unplausible Anzahl in der Datei"); return n; };
  const offen = (o) => { if (o < 0 || o + 4 > b.length) throw new Error("Datei ist abgeschnitten"); return v.getInt32(o, true); };

  const r = { art: null, benutzt: [], jobs: [], tabellen: [], version: null, texte: [] };
  let o = zeiger(0x94);
  if (o >= 0) { const t = klar(o, 0x6c), d = new DataView(t.buffer); r.version = { revision: `${d.getInt16(6, true)}.${d.getInt16(4, true)}`, autor: text(o + 8, 0x40), stand: text(o + 0x48, 0x20), bip: [t[2], t[1], t[0]].join(".") }; }
  o = zeiger(0x7c);
  if (o >= 0) for (let i = 0, n = anzahl(offen(o), 1000); i < n; i++) r.benutzt.push(text(o + 4 + i * 0x100, 0x100));
  o = zeiger(0x88);
  if (o >= 0) for (let i = 0, n = anzahl(offen(o), 20000); i < n; i++) r.jobs.push({ name: text(o + 4 + i * 0x44, 0x40), texte: [] });
  o = zeiger(0x90);
  if (o >= 0) {
    const n = anzahl(offen(o), b.length);
    let job = null;
    for (const z of CP.decode(klar(o + 4, n)).split("\n")) {
      if (/^JOBNAME:/i.test(z)) { const name = z.slice(8).trim(); job = r.jobs.find((j) => j.name.toUpperCase() === name.toUpperCase()); continue; }
      if (z.trim()) (job?.texte ?? r.texte).push(z.trimEnd());
    }
  }
  o = zeiger(0x84);
  if (o >= 0) for (let i = 0, n = anzahl(zahl(o), 5000); i < n; i++) {
    const p = o + 4 + i * 0x50, spalten = anzahl(zahl(p + 0x48), 500), zeilen = anzahl(zahl(p + 0x4c), 200000), t = { name: text(p, 0x40), kopf: [], zeilen: [] };
    let q = zahl(p + 0x40);
    for (let j = 0; j <= zeilen; j++) {
      const reihe = [];
      for (let k = 0; k < spalten; k++) {
        let e = q;
        while (e < b.length && b[e] !== SCHLUESSEL) e++;
        if (e >= b.length || q < 0) throw new Error("Tabelle ist abgeschnitten");
        reihe.push(CP.decode(klar(q, e - q))); q = e + 1;
      }
      if (j) t.zeilen.push(reihe); else t.kopf = reihe;
    }
    r.tabellen.push(t);
  }
  return r;
}
