// Rahmen: Zustand, Navigation, Verbindung. Jede Seite baut sich aus dem gemeinsamen Zustand neu.
import { h, s, melde, de, knopf, eingebettet } from "./bau.js";
import { Elm } from "../kern/elm.js";
import { SimAdapter, SIM_DEFINITIONEN } from "../kern/sim.js";
import { Mitschnitt } from "../kern/debug.js";
import { verbindeBle, verbindeSeriell } from "../kern/adapter.js";
import { macheSpeicher, dateien } from "../kern/speicher.js";
import { fahrzeugKennung } from "../kern/fahrzeug.js";
import { MOTOREN, fahrt } from "../tuning/modell.js";
import * as start from "./start.js";
import * as codieren from "./codieren.js";
import * as tuning from "./tuning.js";
import * as daten from "./daten.js";
import * as verlauf from "./verlauf.js";

const SEITEN = [
  ["start", "Start", start, "M4 15a8 8 0 1 1 16 0M12 15l4-5"], ["codieren", "Codieren", codieren, "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"],
  ["tuning", "Tuning", tuning, "M4 19V5M4 19h16M7 15c4 0 4-8 12-9"], ["daten", "Daten", daten, "M4 6c0-3 16-3 16 0v12c0 3-16 3-16 0zM4 6c0 3 16 3 16 0M4 12c0 3 16 3 16 0"],
  ["verlauf", "Verlauf", verlauf, "M4 12a8 8 0 1 0 3-6M4 4v4h4M12 8v4l3 2"],
];
export const app = {
  seite: "start", elm: null, mit: null, sim: null, volt: null, scan: null, fahrzeug: null, beschaeftigt: false, bericht: null, lese: null, autoAus: false,
  speicher: macheSpeicher(), importe: [], ecu: [], cod: {}, auswahl: {}, schritte: [], motor: MOTOREN[0],
  get echt() { return !!this.elm && !this.sim; },
  definitionen() { return this.sim ? SIM_DEFINITIONEN : this.importe.filter((x) => x.art === "Definition" && x.daten).map((x) => x.daten); },
  neu() { zeichne(); },
  geh(seite) { this.seite = seite; zeichne(); scrollTo(0, 0); document.getElementById("seite").focus({ preventScroll: true }); },
  setzeVolt(v) { this.volt = v; lage(); this.beiVolt?.(v); },
  trenne() { const e = this.mit; this.aufraeumen(); e?.trenne(); zeichne(); },
  aufraeumen() { clearInterval(this.takt); this.beiStop?.(); Object.assign(this, { elm: null, mit: null, sim: null, volt: null, scan: null, fahrzeug: null, cod: {}, auswahl: {}, beschaeftigt: false, bericht: null, lese: null, autoAus: false }); },
  async verbinde(art, beiSchritt) {
    if (this.elm) this.trenne();
    const roh = art === "sim" ? new SimAdapter({ verzoegerung: 4 }) : art === "ble" ? await verbindeBle({ beiSchritt }) : await verbindeSeriell();
    const mit = new Mitschnitt(roh), elm = new Elm(mit, { simulation: art === "sim" });
    try { await elm.verbinde(); } catch (e) { this.altesLog = mit; try { roh.trenne(); } catch { /* schon getrennt */ } throw e; }
    Object.assign(this, { elm, mit, sim: art === "sim" ? roh : null, altesLog: mit });
    if (this.sim) { const t0 = performance.now(); roh.fahrt = () => (this.faehrt ? fahrt(this.motor, (performance.now() - t0) / 1000) : { ...fahrt(this.motor, 0) }); }
    this.setzeVolt(await elm.spannung().catch(() => null));
    this.fahrzeug = await fahrzeugKennung(elm);
    this.takt = setInterval(async () => {
      if (this.elm !== elm) return;
      if (elm.tot) { this.aufraeumen(); melde("Verbindung zum Adapter verloren", true); zeichne(); return; }
      if (this.beschaeftigt || this.misst || document.hidden) return;
      this.misst = true;
      try { const v = await elm.spannung(); if (this.elm === elm) this.setzeVolt(v); } catch { /* nächster Takt */ } finally { this.misst = false; }
    }, 3000);
    zeichne();
  },
  // Lange Vorgänge: sperrt die Oberfläche gegen Doppelstart und zeigt Fehler.
  async tu(f) {
    if (this.beschaeftigt) return melde("Es läuft noch ein Vorgang", true);
    this.beschaeftigt = true;
    try { return await f(); } catch (e) { melde(e.message, true); } finally { this.beschaeftigt = false; }
  },
  async ladeDateien() { try { const a = await dateien.alle(); this.importe = a.filter((x) => x.lager === "import"); this.ecu = a.filter((x) => x.lager === "ecu"); } catch { this.ohneDateien = true; } },
  async merke(x, lager) { const y = { ...x, lager }; (lager === "ecu" ? this.ecu : this.importe).unshift(y); try { await dateien.lege(y); } catch { this.ohneDateien = true; melde("Datei gilt nur, solange die Seite offen ist", true); } return y; },
  async vergiss(x) { this.importe = this.importe.filter((y) => y.id !== x.id); this.ecu = this.ecu.filter((y) => y.id !== x.id); await dateien.entferne(x.id).catch(() => {}); },
};
function lage() {
  const e = document.getElementById("lage");
  e.className = app.sim ? "sim" : ""; e.textContent = app.elm ? `${app.sim ? "Simulator" : "Verbunden, nur lesen"}  ${app.volt ? de(app.volt, 1) + " V" : ""}` : "Nicht verbunden";
}
function zeichne() {
  lage(); app.beiVolt = null; app.beiStop?.(); app.beiStop = null;
  document.getElementById("nav").replaceChildren(...SEITEN.map(([id, t, , pfad]) => h("button", { type: "button", "aria-current": id === app.seite ? "page" : null, onclick: () => app.geh(id) }, s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: pfad })), h("span", t))));
  const m = document.getElementById("seite"), w = h("div");
  m.replaceChildren(w);
  SEITEN.find(([id]) => id === app.seite)[2].baue(w, app);
}
export const brauchtVerbindung = () => [h("p.leise", "Dafür braucht die App eine Verbindung."), h("div.reihe", knopf("Simulator starten", () => app.tu(() => app.verbinde("sim")), "haupt"), knopf("Verbindung wählen", () => app.geh("start")))];
app.motor = MOTOREN.find((m) => m.id === app.speicher.liste("motor")[0]?.motor) ?? app.motor;
addEventListener("unhandledrejection", (e) => melde(e.reason?.message ?? "Unerwarteter Fehler", true));
zeichne();
app.ladeDateien().then(() => { if (app.importe.length || app.ecu.length) zeichne(); });
if (!eingebettet() && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
globalThis.carcontrol = app;
