// Eine Definition sagt, wo eine Codierfunktion liegt. Sie kommt aus BMW-Daten des Nutzers, nie aus der App.
import { bytes, hex } from "./hex.js";
import { FUNKTIONEN, KATEGORIEN, STEUERGERAETE } from "./katalog.js";

const ganz = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
export function pruefeDefinition(d) {
  const f = [];
  if (!d || d.format !== 1) return ["Format ist nicht 1"];
  if (!STEUERGERAETE.some((s) => s.adresse === d.adresse)) f.push("Steuergeräteadresse ist nicht belegt");
  if (typeof d.quelle !== "string" || d.quelle.trim().length < 5) f.push("Quelle fehlt");
  if (!/^[0-9A-F]{38,}$/i.test(d.kennung ?? "") || d.kennung.length % 2) f.push("Kennung (Antwort auf 1A 80) fehlt");
  if (!Array.isArray(d.bloecke) || !d.bloecke.length) return [...f, "Keine Datenblöcke"];
  const bl = new Map();
  for (const b of d.bloecke) { if (!ganz(b.did, 0, 0xffff) || !ganz(b.laenge, 1, 250) || bl.has(b.did)) f.push("Datenblock ungültig"); else bl.set(b.did, b.laenge); }
  const belegt = new Map(), namen = new Set();
  if (!Array.isArray(d.funktionen) || !d.funktionen.length) f.push("Keine Funktionen");
  for (const x of d.funktionen ?? []) {
    const n = String(x.name ?? "?");
    if (!/^[A-Z0-9_./+&-]+$/.test(n) || namen.has(n)) { f.push(`${n}: Name ungültig oder doppelt`); continue; }
    namen.add(n);
    let m;
    try { m = bytes(x.maske); } catch { f.push(`${n}: Maske ungültig`); continue; }
    if (!bl.has(x.did) || !ganz(x.byte, 0, 249) || !m.length || x.byte + m.length > bl.get(x.did) || !m.some(Boolean)) { f.push(`${n}: liegt außerhalb des Blocks`); continue; }
    m.forEach((v, i) => { const k = `${x.did}/${x.byte + i}`, alt = belegt.get(k) ?? 0; if (alt & v) f.push(`${n}: überschneidet sich mit einer anderen Funktion`); belegt.set(k, alt | v); });
    const gesehen = new Set();
    for (const [w, h] of Object.entries(x.werte ?? {})) {
      let b; try { b = bytes(h); } catch { b = []; }
      if (b.length !== m.length || b.some((v, i) => v & ~m[i]) || gesehen.has(hex(b))) f.push(`${n}: Wert ${w} passt nicht zur Maske`);
      gesehen.add(hex(b));
    }
    if (gesehen.size < 2) f.push(`${n}: braucht mindestens zwei Werte`);
    if (x.kategorie && !KATEGORIEN.some(([k]) => k === x.kategorie)) f.push(`${n}: Kategorie unbekannt`);
  }
  return [...new Set(f)];
}
// Passt nur bei exakt gleicher Identifikation: Teilenummer allein reicht nicht.
export const passt = (d, adresse, ident) => d.adresse === adresse && !!ident && d.kennung.toUpperCase() === ident.kennung;

export function leseWert(x, block) {
  const m = bytes(x.maske), b = m.map((v, i) => block[x.byte + i] & v), h = hex(b);
  const treffer = Object.entries(x.werte).find(([, w]) => hex(bytes(w)) === h);
  return { wert: treffer?.[0] ?? null, roh: h };
}
export function setzeWert(x, block, wert) {
  if (!Object.hasOwn(x.werte, wert)) throw new Error(`${x.name}: Wert ${wert} ist nicht definiert`);
  const neu = Uint8Array.from(block), m = bytes(x.maske), w = bytes(x.werte[wert]);
  m.forEach((v, i) => { neu[x.byte + i] = (neu[x.byte + i] & ~v) | w[i]; });
  return neu;
}
export function beschreibe(x) {
  const k = FUNKTIONEN[x.name];
  return { titel: x.titel ?? k?.titel ?? x.name, text: x.text ?? k?.text ?? "", kategorie: x.kategorie ?? k?.kategorie ?? "fahrzeug", wertText: (w) => x.wertTexte?.[w] ?? k?.werte?.[w] ?? w };
}
