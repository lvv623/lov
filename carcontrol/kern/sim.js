// Simulierter UniCarScan mit E90 dahinter. Spricht dieselbe Sprache wie der echte Adapter,
// damit App und Tests denselben Weg gehen. Identifikation und Fehler sind aufgezeichnet, Codierdaten erfunden.
import { bytes, hex } from "./hex.js";
import { zerlege, Empfaenger, freigabe, TESTER } from "./isotp.js";
import { AUFZEICHNUNG } from "../daten/aufzeichnung.js";
import { PARAMETER } from "../daten/e9x.js";

export const SIM_BLOCK = 0x3000;
// Namen sind original, die Bitlage hier ist ausgedacht und gilt nur im Simulator.
const lage = { 0x72: [], 0x60: [], 0x40: [] };
for (const p of PARAMETER) if (Object.keys(p.werte).length === 2) lage[p.adresse].push(p);
const START = { 0x40: new Uint8Array(16), 0x60: new Uint8Array(16), 0x72: new Uint8Array(16) };
export const SIM_DEFINITIONEN = Object.entries(lage).map(([a, l]) => {
  const adresse = Number(a);
  return {
    format: 1, simulation: true, quelle: "CarControl-Simulator, Lage erfunden", adresse, kennung: AUFZEICHNUNG.find(([x]) => x === adresse)[1],
    bloecke: [{ did: SIM_BLOCK, laenge: 16 }],
    funktionen: l.map((p, n) => {
      const byte = n >> 2, bit = 1 << (n & 3), w = Object.keys(p.werte);
      if (w.indexOf(p.gesehen) === 1) START[a][byte] |= bit;
      return { name: p.name, did: SIM_BLOCK, byte, maske: hex([bit]), werte: { [w[0]]: "00", [w[1]]: hex([bit]) } };
    }),
  };
});
for (const b of Object.values(START)) { b[14] = 0xa5; b[15] = 0x5a; } // fremde Bytes, die nie verändert werden dürfen

export class SimAdapter {
  constructor({ version = "2.4", verzoegerung = 0 } = {}) {
    this.name = "Simulator"; this.version = version; this.ms = verzoegerung; this.volt = 13.1; this.protokollZahl = 0;
    this.bloecke = Object.fromEntries(Object.entries(START).map(([a, b]) => [a, Uint8Array.from(b)]));
    this.stoer = {}; this.fahrt = null; this.ablage = null; this.fn = () => {}; this.ende = () => {}; this.obdAn = false; this.bcaf = false;
  }
  beiText(f) { this.fn = f; } beiEnde(f) { this.ende = f; }
  trenne() { this.ende(); }
  #sag(t) { setTimeout(() => this.fn(t), this.ms); }
  async sende(t) {
    if (t.trim() === "") { this.#sag("STOPPED\r\r>"); return; }
    for (const c of t.split("\r").filter(Boolean)) this.#befehl(c.trim());
  }
  #befehl(c) {
    const ok = () => this.#sag("OK\r\r>");
    if (this.stoer.stumm) return;
    if (c === "ATRV") return this.#sag(`${this.volt.toFixed(1)}V\r\r>`);
    if (c === "ATI") return this.#sag("ELM327 v1.4\r\r>");
    if (c === "AT@1") return this.#sag(`${this.version}\r\r>`);
    if (c === "AT#1") return this.#sag("WGSOFT SIMULATOR\r\r>");
    if (c === "ATDP") return this.#sag("USER1 (CAN 11/500)\r\r>");
    if (c === "ATDPN") return this.#sag("B\r\r>");
    if (c === "ATD") { this.obdAn = false; this.voll = false; return ok(); }
    if (c === "ATSP6") { this.obdAn = true; return ok(); }
    if (c === "ATPBC101") { this.voll = true; return ok(); }
    if (c.startsWith("ATCEA")) { this.ziel = parseInt(c.slice(5), 16); return ok(); }
    if (c.startsWith("AT")) return ok();
    if (this.obdAn) return this.#sag(this.#obd(c) + "\r\r>");
    if (!/^[0-9A-F]+$/.test(c)) return this.#sag("?\r\r>");
    if (this.voll) {
      const a = this.#dienst(this.ziel, bytes(c));
      return this.#sag(a ? zerlege(TESTER, a).map((f) => this.#kopf(this.ziel) + hex(f)).join("\r") + "\r\r>" : "NO DATA\r\r>");
    }
    this.#can(bytes(c));
  }
  #kopf(a) { return (0x600 | a).toString(16).toUpperCase(); }
  #can(f) {
    const a = f[0], art = f[1] >> 4, raus = (...x) => this.#sag(x.map((y) => this.#kopf(a) + hex(y) + "\r").join(""));
    if (!this.#da(a)) return; // wie im Auto: niemand antwortet
    if (art === 3) { if (!this.rest?.length) return; return raus(...this.rest.splice(0, f[2] || 99)); }
    if (art === 0 || art === 1) this.ein = new Empfaenger(0);
    if (!this.ein) return;
    const t = this.ein.nimm(f);
    if (t.freigabe) { this.ein.offen = -1; return raus(freigabe(TESTER, 0)); }
    if (!t.fertig) return;
    this.ein = null;
    const r = this.#dienst(a, t.fertig);
    if (!r) return;
    const alle = zerlege(TESTER, r); this.rest = alle.slice(1);
    if (this.stoer.wartet) { this.stoer.wartet--; raus(...zerlege(TESTER, [0x7f, t.fertig[0], 0x78])); }
    raus(alle[0]);
  }
  #da(a) { return AUFZEICHNUNG.some(([x]) => x === a); }
  #dienst(a, d) {
    const e = AUFZEICHNUNG.find(([x]) => x === a);
    if (!e) return null;
    const nein = (c) => Uint8Array.from([0x7f, d[0], c]);
    if (d[0] === 0x1a) return d[1] === 0x80 ? bytes(e[1]) : d[1] === 0x90 ? Uint8Array.from([0x5a, 0x90, ...new TextEncoder().encode("SIM0E90")]) : nein(0x12);
    if (d[0] === 0x18) return e[2] ? bytes(e[2]) : nein(0x12);
    const did = (d[1] << 8) | d[2], b = did === SIM_BLOCK ? this.bloecke[a] : null;
    if (d[0] === 0x22) return b ? Uint8Array.from([0x62, d[1], d[2], ...b]) : nein(0x31);
    if (d[0] === 0x2e) {
      if (!b || d.length !== b.length + 3) return nein(0x13);
      this.protokollZahl++;
      if (this.stoer.ablehnen) return nein(0x22);
      const n = Uint8Array.from(d.slice(3));
      if (this.stoer.verfaelschen) { this.stoer.verfaelschen--; n[5] ^= 0x10; }
      this.bloecke[a] = n;
      if (this.stoer.spannungDanach) { this.volt = this.stoer.spannungDanach; }
      return Uint8Array.from([0x6e, d[1], d[2]]);
    }
    return nein(0x11);
  }
  #obd(c) {
    const f = this.fahrt?.() ?? { rpm: 780, last: 18, kmh: 0, kuehl: 88, lade: 101, ansaug: 24, luft: 6, pedal: 15 };
    const h = (n, l = 1) => Math.max(0, Math.min(256 ** l - 1, Math.round(n))).toString(16).toUpperCase().padStart(l * 2, "0");
    const w = { "0101": "00076500", "0104": h(f.last * 2.55), "0105": h(f.kuehl + 40), "010B": h(f.lade), "010C": h(f.rpm * 4, 2), "010D": h(f.kmh), "010F": h(f.ansaug + 40), "0110": h(f.luft * 100, 2), "0111": h(f.pedal * 2.55), "0142": h(this.volt * 1000, 2) }[c];
    return w ? "41" + c.slice(2) + w : c === "03" ? "4300" : "NO DATA";
  }
}
