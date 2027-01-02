import { h, rein, knopf, hinweis, punkt, melde, de, gib, feld } from "./bau.js";
import { instrument } from "./grafik.js";
import { kannBle, kannSeriell, SCHRITTE } from "../kern/adapter.js";
import { PRUEFUNGEN, pruefeVerbindung, konsole, KONSOLE_HILFE } from "../kern/debug.js";
import { SPANNUNG_MIN, SPANNUNG_MAX, spannungOk } from "../kern/codierung.js";
import { leseAlles, kurzfassung, fehlerZahl, alsText } from "../kern/auslesen.js";
import { adr } from "../kern/hex.js";

let debug = false, kOut = [];
export function baue(w, app) { if (debug) return baueDebug(w, app); app.elm ? verbunden(w, app) : wahl(w, app); }

const leereSchritte = () => SCHRITTE.map((t) => ({ t, zustand: "offen", text: "" }));
function schrittListe(l) { return h("ol.liste", l.map((x) => h("li", h("div.zeile", h("span", x.t), punkt(x.zustand === "ok" ? true : x.zustand === "fehler" ? false : null, { offen: "offen", laeuft: "läuft", ok: "gut", fehler: "Fehler" }[x.zustand])), x.text && h("p.klein.leise", { style: "white-space:pre-wrap;margin:4px 0 0;overflow-wrap:anywhere" }, x.text)))); }

async function bluetooth(app, danach) {
  app.schritte = leereSchritte();
  await app.verbinde("ble", (i, zustand, text) => { Object.assign(app.schritte[i], { zustand, text }); danach?.(); });
}
function wahl(w, app) {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  rein(w, h("h1", "Womit verbinden?"), h("p.leise", "Im Auto liest CarControl nur. Codieren kannst du im Simulator ausprobieren."),
    h("div.reihe", { style: "margin:18px 0" }, knopf("Simulator starten", () => app.tu(() => app.verbinde("sim")), "haupt"),
      knopf("UniCarScan über Bluetooth", () => app.tu(async () => { try { await bluetooth(app); } catch (e) { debug = true; app.neu(); throw e; } }), "", { disabled: !kannBle() }),
      kannSeriell() && knopf("Bluetooth-Anschluss am Computer", () => app.tu(() => app.verbinde("seriell")))),
    !kannBle() && hinweis("", ios ? "Safari auf dem iPhone kann kein Web Bluetooth. Mit einem Browser wie Bluefy oder mit Chrome auf Android geht es." : "Dieser Browser kann kein Web Bluetooth. Chrome oder Edge auf Android und Computer können es."),
    h("p.klein.leise", "Nach dem Verbinden liest die App von selbst: Steuergeräte, Fehler, Zustand und Messwerte."), h("h2", "Vor dem Verbinden im Auto"), h("ul.liste", ["Auto steht, Zündung ist an", "BMW E9x ab März 2007 (D-CAN)", "Keine andere App ist mit dem Adapter verbunden"].map((t) => h("li", t))),
    knopf("Adapter prüfen", () => { debug = true; app.neu(); }));
}
function lies(app) {
  return app.tu(async () => {
    const elm = app.elm, l = app.lese = { i: 0, n: 1, text: "", halt: false, zeig: null };
    if (app.seite === "start") app.neu();
    try {
      const r = await leseAlles(elm, { abbruch: () => l.halt || app.elm !== elm, beiSchritt: (i, n, text) => { Object.assign(l, { i, n, text }); l.zeig?.(); } });
      if (app.elm !== elm) return;
      Object.assign(app, { scan: r.scan, bericht: r, cod: {}, auswahl: {}, leseFehler: null });
      if (r.zustand) app.zustand = { r: r.zustand, zeit: r.zeit, sim: r.simulation };
      const alt = app.speicher.liste("berichte"); alt.slice(19).forEach((x) => app.speicher.entferne("berichte", x.id));
      app.speicher.lege("berichte", { id: crypto.randomUUID(), ...kurzfassung(r) });
    } catch (e) { if (app.elm !== elm) return; app.autoAus = true; throw e; }
    finally { if (app.lese === l) app.lese = null; if (app.elm === elm) { app.beschaeftigt = false; app.neu(); } }
  });
}
function ergebnis(w, r) {
  const b = kurzfassung(r), n = fehlerZahl(b);
  rein(w, h("h2", r.abgebrochen ? "Auslesen abgebrochen" : "Auto ist ausgelesen"), r.abgebrochen && h("p", "Gezeigt wird, was bis dahin gelesen wurde."), h("p", n ? `${n} Fehlercodes in ${b.geraete.filter((g) => g.fehler?.length).length} Steuergeräten.` : "Keine Fehlercodes gefunden."),
    r.zustand && h("details", h("summary", `Zustand: ${r.zustand.filter((x) => x.ok).length} von ${r.zustand.length} Punkten gut`), h("ul.liste", r.zustand.map((x) => h("li.zeile", h("div", h("b", x.titel), h("div.klein.leise", x.text)), punkt(x.ok, x.ok === true ? "gut" : x.ok === false ? "prüfen" : "offen"))))),
    r.werte.length > 0 && h("details", { open: true }, h("summary", "Messwerte"), h("ul.liste", r.werte.map((x) => h("li.zeile", h("span", x.name), h("span.zahlen", `${de(x.wert, x.einheit === "V" ? 1 : 0)} ${x.einheit}`))))), r.hinweis && h("p.leise", r.hinweis),
    h("div.reihe", knopf("Bericht exportieren", () => gib(`carcontrol-bericht-${r.zeit.slice(0, 10)}.txt`, alsText(b)))), h("p.klein.leise", "Der Bericht enthält keine Fahrgestellnummer. Er liegt auch unter Verlauf."));
}
function verbunden(w, app) {
  const u = instrument("Bordspannung", "Volt", 16, { min: 8, stellen: 1, warn: SPANNUNG_MAX }), satz = h("p");
  const zeigU = (v) => { u.setze(v); satz.textContent = spannungOk(v) ? "Spannung reicht zum Codieren." : `Zum Codieren braucht es ${de(SPANNUNG_MIN, 1)} bis ${de(SPANNUNG_MAX, 1)} V. Schließ ein Ladegerät an.`; };
  const neben = h("div"), ablauf = h("div", { "aria-live": "polite" });
  app.beiVolt = zeigU; requestAnimationFrame(() => zeigU(app.volt));
  rein(neben, h("h1", app.sim ? "Simulierter E90" : app.mit.name), satz, h("p.leise", app.sim ? "Die Identifikation stammt aus einem echten E90. Codierdaten und Fahrt sind erfunden." : "Verbunden. Die App liest nur und ändert nichts."),
    h("p.klein.leise", `${app.elm.info.elm}, Firmware ${app.elm.info.version}${app.fahrzeug ? `, Fahrgestellnummer endet auf ${app.fahrzeug}` : ""}`),
    h("div.reihe", knopf(app.scan ? "Neu auslesen" : "Auto auslesen", () => lies(app), app.scan ? "" : "haupt", { disabled: !!app.lese }), knopf("Adapter prüfen", () => { debug = true; app.neu(); }), knopf("Trennen", () => app.trenne())));
  rein(w, h("div.raster.seite", u.knoten, neben), ablauf);
  const zeigLauf = () => { const l = app.lese; if (!l) return ablauf.replaceChildren(); ablauf.replaceChildren(h("h2", "Auto wird ausgelesen"), h("progress", { max: l.n, value: l.i }), h("p.leise", l.text), knopf("Abbrechen", () => { l.halt = true; })); };
  if (app.lese) app.lese.zeig = zeigLauf;
  zeigLauf();
  // Startet nach jedem Verbinden einmal von selbst. Ist noch etwas im Gang, kommt es danach dran.
  if (!app.bericht && !app.lese && !app.autoAus) { const elm = app.elm; setTimeout(() => { if (app.elm === elm && app.seite === "start" && !debug && !app.bericht && !app.lese) app.beschaeftigt ? app.neu() : lies(app); }, 150); }
  if (!app.scan) return;
  if (app.bericht) ergebnis(w, app.bericht);
  rein(w, h("h2", `${app.scan.length} Steuergeräte gefunden`), h("ul.liste", app.scan.map((x) => h("li", h("div.zeile",
    h("div", h("h3", x.text || x.kurz), h("span.klein.leise", `${x.kurz}, ${adr(x.adresse)}${x.ident ? `, Teil ${x.ident.teilenummer}, ${x.ident.datum ?? "ohne Datum"}` : `, ${x.hinweis}`}`), x.fehler?.length ? h("details", h("summary", "Fehlercodes"), h("p.zahlen.klein", x.fehler.map((f) => f.code).join(", ")), h("p.klein.leise", "Klartext steht nur in den PRG-Dateien von BMW.")) : null),
    punkt(x.fehler ? !x.fehler.length : null, x.fehler ? (x.fehler.length ? `${x.fehler.length} Fehler` : "kein Fehler") : "Fehler unlesbar"))))),
    knopf("Weiter zum Codieren", () => app.geh("codieren"), "haupt"));
}

function baueDebug(w, app) {
  const liste = h("div"), log = h("pre.hex.log", { tabindex: 0, "aria-label": "Mitschnitt" }), aus = h("pre.hex.um", kOut.join("\n") || "Noch keine Anfrage"), q = app.mit ?? app.altesLog;
  const pr = PRUEFUNGEN.map((t) => ({ t, zustand: "offen", text: "" }));
  const zeig = () => liste.replaceChildren(...(app.sim ? [] : [h("h2", "Bluetooth"), schrittListe(app.schritte.length ? app.schritte : leereSchritte())]), ...(app.elm ? [h("h2", "Adapter und Auto"), schrittListe(pr)] : []));
  const zeigLog = () => { const unten = log.scrollHeight - log.scrollTop - log.clientHeight < 40; log.textContent = q?.zeilen.length ? q.zeilen.slice(-300).map((z) => `${z.t.toFixed(3).padStart(8)} ${z.art} ${z.text}`).join("\n") : "Noch kein Verkehr"; if (unten) log.scrollTop = log.scrollHeight; };
  let bald; if (q) { q.beiZeile = () => { bald ??= requestAnimationFrame(() => { bald = null; zeigLog(); }); }; app.beiStop = () => (q.beiZeile = null); }
  zeig(); zeigLog();
  rein(w, knopf("Zurück", () => { debug = false; app.neu(); }), h("h1", { style: "margin-top:16px" }, "Adapter prüfen"), h("p.leise", "Zeigt Schritt für Schritt, wo eine Verbindung hängt. Benutzt nur Bluetooth-Kanäle, die im Quellcode von ediabaslib stehen."),
    h("div.reihe", app.elm ? knopf("Prüfung starten", () => app.tu(async () => { await pruefeVerbindung(app.elm, (i, zustand, text) => { Object.assign(pr[i], { zustand, text }); zeig(); }); }), "haupt") : [knopf("Mit Bluetooth verbinden", () => app.tu(async () => { try { await bluetooth(app, zeig); } catch (e) { app.neu(); throw e; } }), "haupt", { disabled: !kannBle() }), knopf("Simulator starten", () => app.tu(() => app.verbinde("sim")))]),
    !app.elm && !kannBle() && hinweis("", "Dieser Browser kann kein Web Bluetooth."), liste);
  if (app.mit?.adapter.infos && Object.keys(app.mit.adapter.infos).length) rein(w, h("p.klein", Object.entries(app.mit.adapter.infos).map(([k, v]) => `${k}: ${v}`).join(", ")));
  if (app.elm) {
    const ein = h("input", { type: "text", autocapitalize: "characters", autocomplete: "off", spellcheck: "false", placeholder: "12 1A80" });
    const los = (e) => { e.preventDefault(); const t = ein.value; app.tu(async () => { let r; try { r = await konsole(app.elm, t); } catch (f) { r = "✕ " + f.message; } kOut = [...kOut, `› ${t}`, r].slice(-40); aus.textContent = kOut.join("\n"); ein.select(); }); };
    rein(w, h("h2", "Konsole, nur lesend"), h("form", { onsubmit: los }, feld(`Erlaubt: ${KONSOLE_HILFE}`, ein), h("button", { type: "submit" }, "Senden")), h("div", { style: "height:12px" }), aus);
  }
  rein(w, h("h2", "Mitschnitt"), h("p.klein.leise", "TX geht zum Adapter, RX kommt zurück."), log, h("div.reihe", knopf("Exportieren", () => { if (!q?.zeilen.length) return melde("Noch kein Verkehr"); gib("carcontrol-mitschnitt.txt", q.alsText()); melde("Achtung: Kann Teile der Fahrgestellnummer enthalten"); })));
}
