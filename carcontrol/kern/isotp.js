// ISO 15765-2 mit erweiterter BMW-Adressierung: Byte 0 ist die Zieladresse, danach PCI und Daten.
export const TESTER = 0xf1;
const rahmen = (ziel, ...b) => Uint8Array.from({ length: 8 }, (_, i) => (i ? b[i - 1] ?? 0 : ziel));

export function zerlege(ziel, daten) {
  if (!daten.length || daten.length > 0xfff) throw new Error("Länge nicht erlaubt");
  if (daten.length <= 6) return [rahmen(ziel, daten.length, ...daten)];
  const r = [rahmen(ziel, 0x10 | (daten.length >> 8), daten.length & 0xff, ...daten.slice(0, 5))];
  for (let o = 5, n = 1; o < daten.length; o += 6, n++) r.push(rahmen(ziel, 0x20 | (n & 15), ...daten.slice(o, o + 6)));
  return r;
}
export const freigabe = (ziel, block = 3, pause = 0) => rahmen(ziel, 0x30, block, pause);

export class Empfaenger {
  constructor(block = 3) { this.block = block; this.daten = null; }
  // Liefert {fertig}, {freigabe:true} oder {}. Falsche Reihenfolge ist ein Fehler, nie ein Lückenfüller.
  nimm(f) {
    const art = f[1] >> 4;
    if (!this.daten) {
      if (art === 0) {
        const l = f[1] & 15;
        if (!l || l > f.length - 2) throw new Error("Einzelrahmen mit falscher Länge");
        return { fertig: f.slice(2, 2 + l) };
      }
      if (art !== 1) return {};
      this.laenge = ((f[1] & 15) << 8) | f[2];
      if (this.laenge < 7 || f.length < 8) throw new Error("Startrahmen ungültig");
      this.daten = [...f.slice(3, 8)]; this.nr = 1; this.offen = this.block;
      return { freigabe: true };
    }
    if (art !== 2) return {};
    if ((f[1] & 15) !== (this.nr & 15)) throw new Error("Datenrahmen fehlt");
    const rest = Math.min(6, this.laenge - this.daten.length);
    if (f.length < 2 + rest) throw new Error("Datenrahmen zu kurz");
    this.daten.push(...f.slice(2, 2 + rest)); this.nr++;
    if (this.daten.length >= this.laenge) return { fertig: Uint8Array.from(this.daten) };
    if (--this.offen === 0) { this.offen = this.block; return { freigabe: true }; }
    return {};
  }
}
