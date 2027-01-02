// Bluetooth-Debugger: Mitschnitt des Verkehrs, Schritt-für-Schritt-Prüfung, lesende Konsole.
import { hex, bytes, adr } from "./hex.js";
import { nurLesen, KeineAntwort } from "./elm.js";
import { deuteIdent } from "./fahrzeug.js";
import { deuteFehler } from "./adapter.js";

// Legt sich zwischen Elm und Adapter und schreibt jede Zeile mit Zeit mit.
export class Mitschnitt {
  constructor(adapter, { max = 2000, uhr = () => Date.now() } = {}) {
    this.adapter = adapter; this.zeilen = []; this.max = max; this.uhr = uhr; this.start = uhr(); this.beiZeile = null;
  }
  get name() { return this.adapter.name; }
  notiz(art, text) {
    this.zeilen.push({ t: (this.uhr() - this.start) / 1000, art, text });
    if (this.zeilen.length > this.max) this.zeilen.splice(0, this.zeilen.length - this.max);
    this.beiZeile?.();
  }
  sende(t) { this.notiz("TX", zeig(t)); return Promise.resolve(this.adapter.sende(t)).catch((e) => { const k = deuteFehler(e); this.notiz("!", k); throw new Error(k, { cause: e }); }); }
  beiText(f) { this.adapter.beiText((t) => { this.notiz("RX", zeig(t)); f(t); }); }
  beiEnde(f) { this.adapter.beiEnde((...a) => { this.notiz("!", "Verbindung beendet"); f(...a); }); }
  trenne() { return this.adapter.trenne(); }
  // Achtung beim Weitergeben: Antworten auf 1A 90 enthalten einen Teil der Fahrgestellnummer.
  alsText() { return this.zeilen.map((z) => `${z.t.toFixed(3).padStart(9)} ${z.art} ${z.text}`).join("\n"); }
}
const zeig = (t) => t.replace(/\r/g, "␍").replace(/\n/g, "␊").replace(/^ $/, "␠ (Abbruch)");

const NUR_LESEND = ["ATI", "AT@1", "AT#1", "ATRV", "ATDP", "ATDPN"];
export const KONSOLE_HILFE = `${NUR_LESEND.join(", ")} oder Adresse und Dienst, zum Beispiel 12 1A80`;
// Alles andere wird abgelehnt, bevor es den Adapter erreicht.
export async function konsole(elm, eingabe) {
  const t = eingabe.trim().toUpperCase();
  if (NUR_LESEND.includes(t.replace(/\s/g, ""))) return (await elm.befehl(t.replace(/\s/g, ""))) || "(leer)";
  const m = /^(?:0X)?([0-9A-F]{2})[\s:]+([0-9A-F\s]+)$/.exec(t);
  if (!m) throw new Error(`Erlaubt sind ${KONSOLE_HILFE}`);
  const d = bytes(m[2]);
  if (!nurLesen(d)) throw new Error("Nur lesende Dienste sind erlaubt: 1A, 18 02, 22");
  return hex(await elm.anfrage(parseInt(m[1], 16), d), " ");
}
export const PRUEFUNGEN = ["Adapter meldet sich", "Bordspannung", "Fahrzeug über D-CAN", "Identifikation lesbar"];
export async function pruefeVerbindung(elm, beiSchritt = () => {}) {
  const ok = [];
  const lauf = async (i, f) => { beiSchritt(i, "laeuft", ""); try { beiSchritt(i, "ok", await f()); ok.push(true); } catch (e) { beiSchritt(i, "fehler", e.message); ok.push(false); } };
  await lauf(0, async () => { const i = elm.info ?? (await elm.verbinde()); return `${i.elm}, Firmware ${i.version}, ${i.hersteller}${elm.voll ? ". Alte Firmware, Vollmodus" : ""}`; });
  if (!ok[0]) return ok;
  await lauf(1, async () => `${(await elm.spannung()).toLocaleString("de")} V`);
  let a;
  await lauf(2, async () => {
    try { a = await elm.anfrage(0x12, [0x1a, 0x80]); } catch (e) { throw e instanceof KeineAntwort ? new Error("Motorsteuerung 0x12 schweigt. Zündung an? D-CAN gibt es erst ab März 2007") : e; }
    return `${adr(0x12)} antwortet mit ${a.length} Byte`;
  });
  if (ok[2]) await lauf(3, async () => { const i = deuteIdent(a); return `Teilenummer ${i.teilenummer}${i.datum ? `, ${i.datum}` : ""}`; });
  return ok;
}
