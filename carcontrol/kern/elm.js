// ELM327-Sprache für UniCarScan. Ablauf und Befehle nach EdElmInterface.cs aus ediabaslib.
import { hex, bytes, adr } from "./hex.js";
import { zerlege, freigabe, Empfaenger, TESTER } from "./isotp.js";

const START = ["ATE0", "ATSH6F1", "ATCF600", "ATCM700", "ATPBC001", "ATSPB", "ATAT0", "ATSTFF", "ATAL", "ATH1", "ATS0", "ATL0"];
const START_WAHL = ["ATCSM0", "ATCTM5"];
// Ältere WGSoft-Firmware (unter 2.4) zerlegt lange Nachrichten selbst.
const START_VOLL = ["ATSH6F1", "ATFCSH6F1", "ATPBC101", "ATBI"];
const OBD_START = ["ATE0", "ATL0", "ATS0", "ATH0", "ATSP6"];

export const NRC = {
  0x10: "allgemein abgelehnt", 0x11: "Dienst nicht unterstützt", 0x12: "Unterfunktion nicht unterstützt", 0x13: "falsche Länge",
  0x21: "beschäftigt", 0x22: "Bedingung nicht erfüllt", 0x31: "Wert außerhalb des Bereichs", 0x33: "Zugriff verweigert", 0x78: "Antwort folgt",
};
export class Abgelehnt extends Error {
  constructor(dienst, nrc) { super(`Steuergerät lehnt ab: ${NRC[nrc] ?? "Code " + adr(nrc)}`); this.dienst = dienst; this.nrc = nrc; }
}
export class KeineAntwort extends Error {}

// Auf echter Hardware gibt es nur diese Dienste. Schreiben, Zurücksetzen, Löschen und Flashen fehlen absichtlich.
export function nurLesen(d) {
  return (d[0] === 0x1a && d.length === 2) || (d[0] === 0x22 && d.length === 3) || (d[0] === 0x18 && d[1] === 0x02 && d.length === 4);
}

export class Elm {
  #schreibrecht; #schlange = Promise.resolve();
  // adapter: {sende(text), beiText(fn), beiEnde(fn)}. Schreibrecht hat nur der Simulator.
  constructor(adapter, { simulation = false } = {}) {
    this.adapter = adapter; this.#schreibrecht = simulation; this.puffer = ""; this.warter = null; this.modus = null; this.tot = false;
    adapter.beiText((t) => { this.puffer += t.replace(/\0/g, ""); this.warter?.(); });
    adapter.beiEnde?.(() => { this.tot = true; this.warter?.(); });
  }
  get simulation() { return this.#schreibrecht; }
  // Ein Adapter kann nur einen Befehl zugleich. Alles läuft hintereinander.
  #nacheinander(f) { const p = this.#schlange.then(f, f); this.#schlange = p.catch(() => {}); return p; }

  async #bis(pruefe, ms) {
    const ende = Date.now() + ms;
    for (;;) {
      if (this.tot) throw new Error("Verbindung zum Adapter verloren");
      const r = pruefe();
      if (r !== undefined) return r;
      const rest = ende - Date.now();
      if (rest <= 0) return null;
      await new Promise((ok) => { const t = setTimeout(ok, rest); this.warter = () => { clearTimeout(t); ok(); }; });
      this.warter = null;
    }
  }
  #bisZeichen(ms) {
    return this.#bis(() => { const i = this.puffer.indexOf(">"); if (i < 0) return; const t = this.puffer.slice(0, i); this.puffer = this.puffer.slice(i + 1); return t.replace(/\n/g, "").trim(); }, ms);
  }
  async #roh(text, ms = 2000) {
    this.puffer = "";
    await this.adapter.sende(text + "\r");
    const a = await this.#bisZeichen(ms);
    if (a === null) { this.modus = null; throw new KeineAntwort(`Adapter antwortet nicht auf ${text}`); }
    return a;
  }
  async #ok(text) { const a = await this.#roh(text); if (!a.includes("OK")) throw new Error(`Adapter lehnt ${text} ab: ${a || "leer"}`); }

  verbinde() {
    return this.#nacheinander(async () => {
      try { await this.#roh("ATD"); } catch { await this.#roh("ATD"); }
      await this.#ok("ATE0");
      const info = { elm: await this.#roh("ATI"), version: await this.#roh("AT@1"), hersteller: await this.#roh("AT#1") };
      this.info = info;
      this.voll = /WGSOFT/i.test(info.hersteller) && parseFloat(info.version) < 2.4;
      await this.#dcan();
      return info;
    });
  }
  async #dcan() {
    if (this.modus === "dcan") return;
    await this.#roh("ATD");
    for (const c of START) await this.#ok(c);
    for (const c of START_WAHL) await this.#roh(c);
    if (this.voll) for (const c of START_VOLL) await this.#ok(c);
    this.modus = "dcan";
  }
  // Für die Konsole: nur Abfragen, die am Adapter nichts verstellen.
  befehl(text) {
    if (!/^AT(I|@1|#1|RV|DPN?)$/.test(text)) return Promise.reject(new Error("Befehl ist gesperrt"));
    return this.#nacheinander(() => this.#roh(text));
  }
  spannung() {
    return this.#nacheinander(async () => {
      const m = /(\d+(?:\.\d+)?)\s*V/i.exec(await this.#roh("ATRV"));
      if (!m) throw new Error("Spannung nicht lesbar");
      return parseFloat(m[1]);
    });
  }

  // Sendet eine Diagnoseanfrage und liefert die Nutzdaten der Antwort.
  anfrage(ziel, daten, ms = 1500) {
    daten = Uint8Array.from(daten);
    if (!nurLesen(daten) && !(this.#schreibrecht && daten[0] === 0x2e)) return Promise.reject(new Error(`Dienst ${adr(daten[0])} ist gesperrt`));
    return this.#nacheinander(async () => {
      await this.#dcan();
      const a = this.voll ? await this.#anfrageVoll(ziel, daten, ms) : await this.#anfrageRoh(ziel, daten, ms);
      if (a[0] === 0x7f) throw new Abgelehnt(a[1], a[2]);
      if (a[0] !== daten[0] + 0x40) throw new Error("Antwort passt nicht zur Anfrage");
      return a;
    });
  }

  #rahmen(zeile, ziel) {
    const z = zeile.replace(/\s/g, "");
    if (/CAN ERROR|BUS|UNABLE|BUFFER FULL|DATA ERROR/i.test(zeile)) throw new Error(`Adapter meldet: ${zeile.trim()}`);
    if (!/^[0-9A-F]{7,19}$/i.test(z) || z.length % 2 === 0) return null;
    const f = bytes(z.slice(3));
    return parseInt(z.slice(0, 3), 16) === (0x600 | ziel) && f[0] === TESTER ? f : null;
  }
  async #stopp() {
    if (this.puffer.includes(">")) { this.puffer = ""; return; }
    await this.adapter.sende(" ");
    if (await this.#bisZeichen(1500) === null) { this.modus = null; throw new Error("Adapter reagiert nicht mehr"); }
    this.puffer = "";
  }
  async #schicke(f) { this.puffer = ""; await this.adapter.sende(hex(f) + "\r"); }
  #zeile(ms) {
    return this.#bis(() => {
      const i = this.puffer.search(/[\r>]/);
      if (i < 0) return;
      if (this.puffer[i] === ">") return ">";
      const t = this.puffer.slice(0, i); this.puffer = this.puffer.slice(i + 1); return t;
    }, ms);
  }
  async #naechster(ziel, ms, pruefe) {
    const ende = Date.now() + ms;
    for (;;) {
      const z = await this.#zeile(Math.max(0, ende - Date.now()));
      if (z === null || z === ">") { if (z === null) await this.#stopp(); throw new KeineAntwort(`Keine Antwort von ${adr(ziel)}`); }
      const f = this.#rahmen(z, ziel);
      if (f && (!pruefe || pruefe(f))) return f;
    }
  }
  async #anfrageRoh(ziel, daten, ms) {
    const r = zerlege(ziel, daten);
    await this.#schicke(r[0]);
    if (r.length > 1) {
      let i = 1;
      while (i < r.length) {
        let f;
        do f = await this.#naechster(ziel, ms, (x) => x[1] >> 4 === 3); while ((f[1] & 15) === 1);
        if (f[1] & 15) throw new Error("Steuergerät nimmt die Daten nicht an");
        const block = f[2] || r.length;
        for (let k = 0; k < block && i < r.length; k++, i++) { await this.#stopp(); await this.#schicke(r[i]); }
      }
    }
    for (let warten = 0; warten < 20; warten++) {
      const e = new Empfaenger(3);
      let t = {};
      while (!t.fertig) {
        t = e.nimm(await this.#naechster(ziel, warten ? 5000 : ms));
        if (t.freigabe) { await this.#stopp(); await this.#schicke(freigabe(ziel)); }
      }
      if (t.fertig[0] === 0x7f && t.fertig[2] === 0x78) continue;
      await this.#stopp();
      return t.fertig;
    }
    throw new KeineAntwort("Steuergerät wird nicht fertig");
  }
  async #anfrageVoll(ziel, daten, ms) {
    const z = adr(ziel).slice(2);
    await this.#ok(`ATFCSD${z}300000`); await this.#ok(`ATCEA${z}`); await this.#ok("ATFCSM1"); await this.#ok("ATST19");
    const e = new Empfaenger(0);
    for (const zeile of (await this.#roh(hex(daten), ms + 2500)).split("\r")) {
      const f = this.#rahmen(zeile, ziel);
      const t = f ? e.nimm(f) : {};
      if (t.fertig && !(t.fertig[0] === 0x7f && t.fertig[2] === 0x78)) return t.fertig;
    }
    throw new KeineAntwort(`Keine Antwort von ${adr(ziel)}`);
  }

  // Genormte Abgasdiagnose (SAE J1979): Dienst 01 = Live-Werte, 03 = Fehler lesen.
  obd(text) {
    if (!/^(01[0-9A-F]{2}|03)$/.test(text)) return Promise.reject(new Error("OBD-Dienst ist gesperrt"));
    return this.#nacheinander(async () => {
      if (this.modus !== "obd") { this.modus = null; await this.#roh("ATD"); for (const c of OBD_START) await this.#ok(c); this.modus = "obd"; }
      return this.#roh(text, 8000);
    });
  }
}
