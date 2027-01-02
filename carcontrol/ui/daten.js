import { h, rein, knopf, tabs, status, hinweis, feld, wahl, de, frage, melde, gib } from "./bau.js";
import * as db from "../daten/e9x.js";
import { sg, KATEGORIEN } from "../kern/katalog.js";
import { importiere } from "../import/importer.js";
import { vergleicheTrc } from "../import/trc.js";
import { benenne, adresseVon, deuteSpeicher } from "../import/spdaten.js";
import { adr, hex } from "../kern/hex.js";

let tab = "db", art = "sg", suche = "", nur = "", auf = null, vA = "", vB = "";
const kopf = (titel, unter, x) => h("li", h("div.zeile", h("div", h("h3", { style: "overflow-wrap:anywhere" }, titel), unter && h("div.klein.leise", unter)), status(x.status)), h("div.klein", "Quelle: ", x.quellen.map((q, i) => [i ? ", " : "", h("a", { href: db.QUELLEN[q][1], target: "_blank", rel: "noopener" }, db.QUELLEN[q][0]), db.QUELLEN[q][2] === "gelesen" ? "" : ` (${db.QUELLEN[q][2]})`])));
const ARTEN = {
  sg: ["Steuergeräte", db.STEUERGERAETE, (x) => [`${adr(x.adresse)} ${x.kurz}`, `${x.text}${x.aufzeichnung ? ". Antwortet in der Aufzeichnung eines E90" : ""}`]],
  ohne: ["Geräte ohne bekannte Adresse", db.OHNE_ADRESSE, (x) => [x.kurz, `${x.text}. Wird nicht abgefragt`]],
  format: ["Codierformate", db.FORMATE, (x) => [x.merkmal, x.wert]],
  dienst: ["Diagnosedienste", db.DIENSTE, (x) => [x.telegramm, `${x.text}. ${x.name}`]],
  job: ["EDIABAS-Jobs", db.JOBS, (x) => [`${x.gruppe}: ${x.job}`, `${x.text}. Ergebnis ${x.ergebnis}`]],
  par: ["Codierparameter", db.PARAMETER, (x) => [x.name, `${x.titel}. ${sg(x.adresse).kurz}, ${KATEGORIEN.find(([k]) => k === x.kategorie)[1]}. Werte: ${Object.entries(x.werte).map(([k, t]) => `${k} (${t}${k === x.gesehen || x.werteStatus === "belegt" ? ", belegt" : ", abgeleitet"})`).join(", ")}. ${x.module.length ? `Laut BimmerCode mit ${x.module.join(", ")}. ` : ""}Lage im Speicher unbekannt`]],
  stand: ["Codierstände", db.CODIERSTAENDE, (x) => [`${x.modul}.${x.index}`, x.adresse === null ? "Keinem Steuergerät zugeordnet" : sg(x.adresse).kurz]],
  sw: ["Softwarestände", db.SOFTWARESTAENDE, (x) => [`${sg(x.adresse).kurz}: ${x.teilenummer}`, `Stand ${x.datum}, aufgezeichnet an einem E90`]],
  ad: ["Adapter", db.ADAPTER, (x) => [x.merkmal, x.wert]],
};
export function baue(w, app) {
  rein(w, h("h1", "Daten"), tabs([["db", "Datenbank"], ["imp", "Import"], ["quellen", "Quellen"]], tab, (t) => { tab = t; app.neu(); }));
  ({ db: datenbank, imp: importe, quellen })[tab](w, app);
}
function datenbank(w) {
  const aus = h("div");
  const zeig = () => {
    const [, l, f] = ARTEN[art], t = suche.trim().toLowerCase(), r = l.filter((x) => (!nur || x.status === nur) && (!t || f(x).join(" ").toLowerCase().includes(t)));
    aus.replaceChildren(h("p.klein.leise", `${r.length} von ${l.length} Einträgen`), r.length ? h("ul.liste", r.map((x) => kopf(...f(x), x))) : h("p", "Nichts gefunden."));
  };
  rein(w, h("p.leise", "Belegt heißt: in Quellcode, Hersteller- oder Programmdokumentation oder einer echten Aufzeichnung nachgewiesen. Unverifiziertes benutzt die App nie von selbst."),
    feld("Bereich", wahl(Object.entries(ARTEN).map(([k, v]) => [k, v[0]]), art, (v) => { art = v; zeig(); })),
    h("div.raster.zwei", feld("Suchen", h("input", { type: "search", value: suche, oninput: (e) => { suche = e.target.value; zeig(); } })), feld("Status", wahl([["", "Alle"], ["belegt", "Belegt"], ["sekundär", "Sekundär"], ["unverifiziert", "Unverifiziert"]], nur, (v) => { nur = v; zeig(); }))), aus,
    knopf("Datenbank exportieren", () => gib("e9x-datenbank.json", JSON.stringify({ quellen: db.QUELLEN, steuergeraete: db.STEUERGERAETE, dienste: db.DIENSTE, jobs: db.JOBS, parameter: db.PARAMETER, formate: db.FORMATE, ohneAdresse: db.OHNE_ADRESSE, codierstaende: db.CODIERSTAENDE, softwarestaende: db.SOFTWARESTAENDE, adapter: db.ADAPTER }, null, 1))));
  zeig();
}
function importe(w, app) {
  rein(w, h("p.leise", "Nimm nur Dateien, die du rechtmäßig besitzt. Sie bleiben auf diesem Gerät."),
    feld("PRG, GRP, FSW_PSW und NETTODAT (.TRC, .MAN), SP-Daten (.Cxx, SWTFSW, SWTPSW) oder Definition (.json)", h("input", { type: "file", multiple: true, onchange: (e) => app.tu(async () => {
      let gut = 0; const schlecht = [];
      for (const f of e.target.files) { if (f.size > 64 * 1048576) { schlecht.push(`${f.name}: größer als 64 MB`); continue; } const r = await importiere(f.name, await f.arrayBuffer()); if (r.fehler) { schlecht.push(`${f.name}: ${r.fehler}`); continue; } if (app.importe.some((x) => x.sha === r.sha)) { schlecht.push(`${f.name}: schon vorhanden`); continue; } await app.merke(r, "import"); gut++; }
      app.cod = {}; app.auswahl = {}; app.neu();
      melde([gut && `${gut} gelesen`, ...schlecht].filter(Boolean).join(". "), !!schlecht.length);
    }) })));
  if (!app.importe.length) return rein(w, h("p", "Noch keine Dateien."));
  rein(w, h("ul.liste", app.importe.map((x) => h("li", h("div.zeile", h("div", h("h3", { style: "overflow-wrap:anywhere" }, x.name), h("div.klein.leise", `${x.art}, ${de(x.groesse / 1024, 1)} KB. ${x.hinweis}`)), status(x.status)),
    h("div.reihe", { style: "margin-top:10px" }, knopf(auf === x.id ? "Schließen" : "Ansehen", () => { auf = auf === x.id ? null : x.id; const y = scrollY; app.neu(); scrollTo(0, y); }), knopf("Entfernen", async () => { if (await frage("Datei entfernen?", `${x.name} wird aus der App gelöscht. Dein Original bleibt.`, "Entfernen")) { await app.vergiss(x); app.neu(); } })), auf === x.id && inhalt(x, app)))));
  const trc = app.importe.filter((x) => x.art === "FSW_PSW");
  if (trc.length > 1) {
    if (!trc.some((x) => x.id === vA)) vA = trc[1].id; if (!trc.some((x) => x.id === vB)) vB = trc[0].id;
    const d = vergleicheTrc(trc.find((x) => x.id === vA).daten, trc.find((x) => x.id === vB).daten), o = trc.map((x) => [x.id, x.name]);
    rein(w, h("h2", "TRC-Dateien vergleichen"), h("div.raster.zwei", feld("Vorher", wahl(o, vA, (v) => { vA = v; app.neu(); })), feld("Nachher", wahl(o, vB, (v) => { vB = v; app.neu(); }))), h("p", d.length ? `${d.length} Unterschiede` : "Kein Unterschied"),
      h("ul.liste", d.slice(0, 300).map((x) => h("li", h("h3", { style: "overflow-wrap:anywhere" }, x.name), h("span.klein", `${x.von ?? "fehlt"} → ${x.nach ?? "fehlt"}`)))));
  }
}
function suchliste(l, zeile, name) {
  const aus = h("ul.liste"), z = h("p.klein.leise"), zeig = (t = "") => { const r = l.filter((x) => zeile(x).join(" ").toLowerCase().includes(t.toLowerCase())); z.textContent = `${r.length} ${name}${r.length > 200 ? ", die ersten 200 werden gezeigt" : ""}`; aus.replaceChildren(...r.slice(0, 200).map((x) => { const [a, ...b] = zeile(x); return h("li", h("div", { style: "overflow-wrap:anywhere" }, a), b.filter(Boolean).map((y) => h("div.klein.leise", { style: "overflow-wrap:anywhere" }, y))); })); };
  zeig(); return h("div", { style: "margin-top:12px" }, feld("Suchen", h("input", { type: "search", oninput: (e) => zeig(e.target.value) })), z, aus);
}
const buch = (app, art) => Object.assign({}, ...app.importe.filter((y) => y.art === art).map((y) => y.daten));
const benannt = (app, x) => benenne(x.daten, buch(app, "SWTFSW"), buch(app, "SWTPSW"));
const ohneNamen = (app) => (app.importe.some((y) => y.art === "SWTFSW") && app.importe.some((y) => y.art === "SWTPSW") ? null : hinweis("", "Lies auch SWTFSW und SWTPSW ein, dann stehen hier Namen statt Nummern."));
function rohZeilen(sp) { const k = [...sp.keys()].sort((a, b) => a - b), z = []; for (const a of k) { const l = z.at(-1); if (l && a === l.a + l.b.length && l.b.length < 8) l.b.push(sp.get(a)); else z.push({ a, b: [sp.get(a)] }); } return z.map((l) => `${adr(l.a, 8)}  ${hex(l.b, " ")}`).join("\n"); }
// Deutet ein Speicherabbild mit einer eingelesenen Moduldatei. Auch von der Codierseite benutzt.
export function gedeutet(app, speicher, vorgabe) {
  const m = app.importe.filter((y) => y.art === "Modul"), aus = h("div");
  if (!m.length) return hinweis("info", "Zum Deuten fehlt die Moduldatei aus deinen SP-Daten, zum Beispiel FRM3_E89.C33.");
  let wahlM = m.find((y) => y.modul === vorgabe) ?? m[0];
  const zeig = () => { const l = deuteSpeicher(benannt(app, wahlM), speicher), da = l.filter((e) => e.zustand !== "fehlt"); aus.replaceChildren(h("p.klein", `${da.length} von ${l.length} Funktionen liegen in diesen Daten.`), suchliste(da, (e) => [e.name ?? `Funktion ${e.fsw}`, e.zustand === "gelesen" ? (e.wert.name ?? `Wert ${e.wert.psw}`) : e.zustand === "unklar" ? "Nicht sicher deutbar" : `Wert ${hex(e.ist)} ohne Namen`, `${adr(adresseVon(e), 8)}, Maske ${hex(e.maske)}, roh ${hex(e.roh)}`], "Funktionen")); };
  zeig();
  return h("div", { style: "margin-top:12px" }, ohneNamen(app), feld("Moduldatei. Name und Index müssen zum Steuergerät passen", wahl(m.map((y) => [y.id, y.name]), wahlM.id, (v) => { wahlM = m.find((y) => y.id === v); zeig(); })), aus);
}
function inhalt(x, app) {
  if (x.art === "PRG" || x.art === "GRP") return h("div", h("p.klein", { style: "margin-top:12px" }, x.daten.version ? `Revision ${x.daten.version.revision}, ${x.daten.version.stand}` : ""), suchliste(x.daten.jobs, (j) => [j.name, j.texte.slice(0, 6).join(" ")], "Jobs"), h("details", h("summary", `${x.daten.tabellen.length} Tabellen`), x.daten.tabellen.map((t) => h("details", h("summary", `${t.name}, ${t.zeilen.length} Zeilen`), h("div.rollt", h("table", h("tr", t.kopf.map((k) => h("th", k))), t.zeilen.slice(0, 200).map((z) => h("tr", z.map((c) => h("td", c))))))))));
  if (x.art === "FSW_PSW") return suchliste(x.daten.eintraege, (e) => [e.name, e.werte.join(", "), db.PARAMETER.find((p) => p.name === e.name)?.titel], "Funktionen");
  if (x.art === "Modul") return h("div", ohneNamen(app), suchliste(benannt(app, x), (e) => [e.name ?? `Funktion ${e.fsw}`, `Block ${adr(e.block, 4)}, Stelle ${adr(e.stelle)}, Maske ${hex(e.maske)}`, e.werte.map((v) => `${v.name ?? v.psw}${v.daten ? ` = ${hex(v.daten)}` : ""}`).join(", ")], "Funktionen"));
  if (x.art === "NETTODAT") return h("div", gedeutet(app, x.daten.speicher, x.modul), h("details", h("summary", "Rohdaten"), h("pre.hex", rohZeilen(x.daten.speicher))));
  if (x.art === "SWTFSW" || x.art === "SWTPSW") return suchliste(Object.entries(x.daten), ([n, t]) => [t, `Nummer ${n}`], "Namen");
  if (x.art === "Definition") return suchliste(x.daten.funktionen, (f) => [f.name, `Block ${adr(f.did, 4)}, Byte ${f.byte}, Maske ${f.maske}`, `Quelle: ${x.daten.quelle}`], "Funktionen");
  return h("pre.hex.um", { style: "margin-top:12px" }, x.roh ?? "");
}
function quellen(w) {
  rein(w, h("ul.liste", Object.values(db.QUELLEN).map(([t, u, z]) => h("li.zeile", h("a", { href: u, target: "_blank", rel: "noopener" }, t), h("span.klein.leise", z)))), h("p.klein.leise", "CarControl steht unter der GPL-3.0. Teile folgen ediabaslib (Ulrich Holeschak) und BimmerDaten (Filip Dzitko), beide GPL-3.0."));
}
