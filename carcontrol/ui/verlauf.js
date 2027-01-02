import { h, rein, knopf, tabs, zeit, frage, gib, melde, punkt, blatt, hinweis } from "./bau.js";
import { sg } from "../kern/katalog.js";
import { backupOk, stelleWiederHer } from "../kern/codierung.js";
import { beschreibe } from "../kern/definition.js";
import { adr } from "../kern/hex.js";
import { alsText, fehlerZahl } from "../kern/auslesen.js";
let tab = "backups";
export function baue(w, app) {
  rein(w, h("h1", "Verlauf"), tabs([["backups", "Backups"], ["berichte", "Auslesen"], ["verlauf", "Codierungen"], ["tuning", "Tuning"]], tab, (t) => { tab = t; app.neu(); }));
  if (!app.speicher.dauerhaft) rein(w, hinweis("", "Dieser Browser speichert nichts dauerhaft. Exportiere wichtige Backups."));
  const l = app.speicher.liste(tab);
  if (!l.length) return rein(w, h("p.leise", { backups: "Noch keine Backups. Vor jeder Codierung entsteht eins automatisch.", berichte: "Noch nichts ausgelesen. Nach dem Verbinden passiert es von selbst.", verlauf: "Noch nichts codiert.", tuning: "Noch nichts gespeichert." }[tab]));
  rein(w, h("ul.liste", l.map((x) => (tab === "backups" ? backup(x, app) : tab === "berichte" ? bericht(x, app) : tab === "verlauf" ? eintrag(x) : h("li", h("h3", x.titel), h("div", x.text), h("span.klein.leise", zeit(x.zeit)))))));
}
function bericht(x, app) {
  const n = fehlerZahl(x);
  return h("li", h("h3", zeit(x.zeit)), h("div", `${x.geraete.length} Steuergeräte, ${n ? `${n} Fehlercodes` : "keine Fehlercodes"}${x.simulation ? ", Simulator" : ""}${x.abgebrochen ? ", abgebrochen" : ""}`), h("details", h("summary", "Ansehen"), h("pre.hex.um", alsText(x))),
    h("div.reihe", { style: "margin-top:10px" }, knopf("Exportieren", () => gib(`carcontrol-bericht-${x.zeit.slice(0, 10)}.txt`, alsText(x))), knopf("Löschen", () => { app.speicher.entferne("berichte", x.id); melde("Bericht gelöscht"); app.neu(); })));
}
function eintrag(x) {
  return h("li", h("div.zeile", h("div", h("h3", `${sg(x.adresse).kurz}: ${x.anlass}`), h("span.klein.leise", `${zeit(x.zeit)}${x.simulation ? ", Simulator" : ""}`)), punkt(x.ergebnis === "verifiziert" ? true : x.ergebnis === "Wiederherstellung offen" ? false : null, x.ergebnis)),
    h("div.klein", x.aenderungen.map((a) => { const b = beschreibe(a); return h("div", `${b.titel}: ${b.wertText(a.von)} → ${b.wertText(a.nach)}`); })), x.fehler && h("p.klein.leise", x.fehler));
}
function backup(x, app) {
  const s = h("span", "…");
  backupOk(x).then((ok) => s.replaceWith(punkt(ok, ok ? "unversehrt" : "beschädigt")));
  const zurueck = () => app.tu(async () => {
    const d = app.definitionen().find((y) => y.adresse === x.adresse && y.kennung.toUpperCase() === x.kennung.toUpperCase());
    if (!app.elm) throw new Error("Zuerst verbinden");
    if (!d) throw new Error("Keine passende Definition für dieses Steuergerät");
    if (!app.sim) throw new Error("Schreiben ist am echten Auto gesperrt");
    app.beschaeftigt = false;
    if (!(await frage("Backup wiederherstellen?", `${sg(x.adresse).kurz} bekommt den Stand vom ${zeit(x.zeit)}.`, "Wiederherstellen"))) return;
    app.beschaeftigt = true;
    const l = h("ol.liste"), b = blatt("Wiederherstellen", l); let m;
    try { await stelleWiederHer({ elm: app.elm, d, backup: x, speicher: app.speicher, fahrzeug: app.fahrzeug, beiSchritt: (t) => l.append(h("li", t)) }); m = hinweis("info", "Backup ist zurückgeschrieben und durch erneutes Auslesen bestätigt."); }
    catch (e) { m = hinweis("fehler", e.message); }
    app.cod = {}; app.auswahl = {};
    l.after(m, knopf("Fertig", () => { b.zu(); app.neu(); }, "haupt"));
  });
  return h("li", h("div.zeile", h("div", h("h3", `${sg(x.adresse).kurz} ${adr(x.adresse)}`), h("span.klein.leise", `${zeit(x.zeit)}, ${x.anlass}${x.simulation ? ", Simulator" : ""}`)), s),
    h("div.reihe", { style: "margin-top:10px" }, knopf("Wiederherstellen", zurueck), knopf("Exportieren", () => gib(`backup-${sg(x.adresse).kurz.replace(/\W+/g, "")}-${x.zeit.slice(0, 10)}.json`, JSON.stringify(x, null, 1))),
      knopf("Löschen", async () => { if (await frage("Backup löschen?", "Der Stand ist danach nicht mehr wiederherstellbar.", "Löschen")) { app.speicher.entferne("backups", x.id); melde("Backup gelöscht"); app.neu(); } })));
}
