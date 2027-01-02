// Nur lesen und vergleichen. Die App speichert keine veränderte ECU-Datei.
import { sha256 } from "../kern/hex.js";
export function vergleiche(a, b, luecke = 16) {
  const r = [], n = Math.min(a.length, b.length);
  let anzahl = 0;
  for (let i = 0; i < n; i++) {
    if (a[i] === b[i]) continue;
    anzahl++;
    const l = r.at(-1);
    if (l && i - l.bis <= luecke) { l.bis = i; l.bytes++; } else r.push({ von: i, bis: i, bytes: 1 });
  }
  return { gleichLang: a.length === b.length, anzahl, bereiche: r, gleich: !anzahl && a.length === b.length };
}
export async function erfasse(name, b) {
  if (!b.length) throw new Error("Datei ist leer");
  if (b.length > 16 * 1048576) throw new Error("Datei ist größer als 16 MB");
  return { id: crypto.randomUUID(), name, zeit: new Date().toISOString(), groesse: b.length, sha: await sha256(b), daten: b };
}
export const unversehrt = async (d) => d.sha === (await sha256(d.daten));
