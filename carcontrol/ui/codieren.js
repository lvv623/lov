import { h, rein, knopf, hinweis, punkt, tabs, melde, blatt, de, wahl, feld } from "./bau.js";
import { brauchtVerbindung } from "./app.js";
import { KATEGORIEN, sg } from "../kern/katalog.js";
import { PARAMETER } from "../daten/e9x.js";
import { passt, beschreibe, leseWert } from "../kern/definition.js";
import { leseCodierung, vergleiche, byteUnterschiede, freigabe, codiere, sichere } from "../kern/codierung.js";
import { leseKandidaten } from "../kern/fahrzeug.js";
import { hex, adr } from "../kern/hex.js";
import { blockeVon } from "../import/spdaten.js";
import { gedeutet } from "./daten.js";

let modus = "basic", kat = "licht", ziel = null, modul = "", roh = {};
export const ladeCodierung = async (app, d) => { const c = await leseCodierung(app.elm, d); app.cod[d.adresse] = { d, basis: c.bloecke, ident: c.ident }; app.auswahl[d.adresse] = {}; };
const offen = (app) => Object.values(app.cod).map((c) => ({ c, ...vergleiche(c.d, c.basis, app.auswahl[c.d.adresse] ?? {}) })).filter((x) => x.liste.length);

export function baue(w, app) {
  rein(w, h("h1", "Codieren"));
  if (!app.elm) return rein(w, h("p.leise", "Im Simulator kannst du alles gefahrlos ausprobieren. Am echten Auto liest die App nur."), ...brauchtVerbindung(), katalog());
  if (!app.scan) return rein(w, h("p.leise", "Zuerst müssen die Steuergeräte bekannt sein."), knopf("Zur Suche", () => app.geh("start"), "haupt"));
  rein(w, tabs([["basic", "Basic"], ["expert", "Expert"]], modus, (m) => { modus = m; app.neu(); }));
  if (app.sim) rein(w, hinweis("", "Simulator: Namen der Funktionen sind original, ihre Lage im Speicher ist erfunden."));
  const defs = app.definitionen().filter((d) => app.scan.some((x) => passt(d, x.adresse, x.ident)));
  const fehlend = defs.filter((d) => !app.cod[d.adresse]);
  if (fehlend.length && !app.leseFehler) {
    rein(w, h("p", "Codierdaten werden zweimal gelesen und verglichen …"), h("progress"));
    if (app.laedt) return; // läuft schon, zum Beispiel nach einem Reiterwechsel
    if (app.beschaeftigt) { setTimeout(() => app.seite === "codieren" && app.neu(), 300); return; }
    app.laedt = true;
    app.tu(async () => { try { for (const d of fehlend) await ladeCodierung(app, d); } catch (e) { app.leseFehler = e.message; throw e; } finally { app.laedt = false; if (app.seite === "codieren") app.neu(); } });
    return;
  }
  if (app.leseFehler) rein(w, hinweis("fehler", `Lesen fehlgeschlagen: ${app.leseFehler}`, knopf("Nochmal lesen", () => { app.leseFehler = null; app.neu(); })));
  modus === "basic" ? basic(w, app) : expert(w, app);
  const o = offen(app), n = o.reduce((a, x) => a + x.liste.length, 0);
  if (n) rein(w, h("div.leiste.zeile", h("b", n === 1 ? "1 Änderung" : `${n} Änderungen`), h("div.reihe", knopf("Verwerfen", () => { for (const k of Object.keys(app.auswahl)) app.auswahl[k] = {}; app.neu(); }), knopf("Prüfen", () => pruefe(app, o), "haupt"))));
}
function regler(app, c, x) {
  const b = beschreibe(x), jetzt = leseWert(x, c.basis[x.did]), a = app.auswahl[c.d.adresse], w = a[x.name] ?? jetzt.wert, ge = x.name in a && a[x.name] !== jetzt.wert;
  const setze = (v) => { if (v === jetzt.wert) delete a[x.name]; else a[x.name] = v; const y = scrollY; app.neu(); scrollTo(0, y); };
  const opt = Object.keys(x.werte).map((k) => [k, b.wertText(k)]);
  const el = wahl(jetzt.wert === null && !ge ? [["", `Unbekannt (${jetzt.roh})`], ...opt] : opt, w ?? "", setze);
  el.setAttribute("aria-label", b.titel);
  return { b, el, ge, jetzt };
}
function basic(w, app) {
  rein(w, tabs(KATEGORIEN, kat, (k) => { kat = k; app.neu(); }));
  const l = Object.values(app.cod).flatMap((c) => c.d.funktionen.filter((x) => beschreibe(x).kategorie === kat).map((x) => [c, x]));
  if (!l.length) {
    rein(w, app.sim ? h("p.leise", "Hier gibt es im Simulator nichts.") : hinweis("info", "Für deine Steuergeräte fehlt eine geprüfte Definition.", "BMW veröffentlicht die Lage der Codierfunktionen nicht. Sie steht in den SP-Daten, die du unter „Daten“ einlesen kannst. Die App rät nichts."));
    if (app.echt) rein(w, katalog(kat));
    return;
  }
  rein(w, h("ul.liste", l.map(([c, x]) => { const r = regler(app, c, x); return h("li", h("div.zeile", h("div", h("h3", r.b.titel), h("span.klein.leise", r.b.text), r.ge && h("div.klein", `Vorher: ${r.jetzt.wert ? r.b.wertText(r.jetzt.wert) : r.jetzt.roh}`)), r.el)); })));
}
function hexAnsicht(alt, neu) {
  const p = h("pre.hex");
  for (let i = 0; i < neu.length; i += 8) { p.append(`${adr(i)}  `); for (let j = i; j < Math.min(i + 8, neu.length); j++) { const t = hex([neu[j]]); p.append(alt[j] !== neu[j] ? h("mark", { title: `vorher ${hex([alt[j]])}` }, t) : t, " "); } p.append("\n"); }
  return p;
}
function expert(w, app) {
  ziel = app.scan.some((x) => x.adresse === ziel) ? ziel : (Object.values(app.cod)[0]?.d.adresse ?? app.scan[0]?.adresse);
  const x = app.scan.find((y) => y.adresse === ziel), c = app.cod[ziel];
  if (!x) return rein(w, h("p", "Kein Steuergerät gefunden."));
  rein(w, feld("Steuergerät", wahl(app.scan.map((y) => [y.adresse, `${y.kurz} ${adr(y.adresse)}${app.cod[y.adresse] ? "" : ", ohne Definition"}`]), ziel, (v) => { ziel = +v; app.neu(); })),
    h("ul.liste", h("li.zeile", h("span", "Teilenummer"), h("span.zahlen", x.ident?.teilenummer ?? "–")), h("li.zeile", h("span", "Datum"), h("span.zahlen", x.ident?.datum ?? "–")), h("li", h("div", "Kennung (Antwort auf 1A 80)"), h("span.zahlen.klein.leise", { style: "overflow-wrap:anywhere" }, x.ident?.kennung ?? "–"))));
  if (c) {
    const { neu } = vergleiche(c.d, c.basis, app.auswahl[ziel]);
    rein(w, h("h2", "Funktionen"), h("ul.liste", c.d.funktionen.map((f) => { const r = regler(app, c, f); return h("li", h("div.zeile", h("div", h("h3", { style: "overflow-wrap:anywhere" }, f.name), h("span.klein.leise", `${r.b.titel}. Block ${adr(f.did, 4)}, Byte ${f.byte}, Maske ${f.maske}`)), r.el)); })),
      h("h2", "Codierdaten"), ...c.d.bloecke.flatMap((b) => [h("p.klein.leise", `Block ${adr(b.did, 4)}, ${b.laenge} Byte${byteUnterschiede(c.basis[b.did], neu[b.did]).length ? ". Rot: wird geändert" : ""}`), hexAnsicht(c.basis[b.did], neu[b.did])]),
      knopf("Backup jetzt anlegen", () => app.tu(async () => { await sichere(app.speicher, { adresse: ziel, kennung: c.ident.kennung, bloecke: c.basis, fahrzeug: app.fahrzeug, anlass: "Von Hand", simulation: app.elm.simulation }); melde("Backup liegt unter Verlauf"); })));
  } else {
    const r = roh[ziel], mod = app.importe.filter((y) => y.art === "Modul"), m = mod.find((y) => y.id === modul) ?? null, dids = m ? blockeVon(m.daten).filter((b) => b > 0) : undefined;
    const lies = () => app.tu(async () => { roh[ziel] = { modul: m?.modul, l: await leseKandidaten(app.elm, ziel, dids) }; app.neu(); });
    rein(w, h("p", "Für dieses Steuergerät gibt es keine geprüfte Definition. Du kannst die Rohdaten lesen und mit deinen SP-Daten deuten."),
      mod.length ? feld("Blöcke aus Moduldatei", wahl([["", "Keine, nur 0x3000 und 0x3005 versuchen"], ...mod.map((y) => [y.id, `${y.name}, ${blockeVon(y.daten).length} Blöcke`])], modul, (v) => { modul = v; app.neu(); })) : null,
      h("p.klein.leise", "Nur lesen. Dass die Blocknummer beim E9x auch die Diagnosekennung ist, ist abgeleitet und nicht bestätigt."),
      knopf("Rohdaten lesen", lies),
      r && [h("h2", "Gelesen"), h("ul.liste", r.l.map((b) => h("li", h("b", adr(b.did, 4)), b.daten ? h("pre.hex.um", hex(b.daten, " ")) : h("div.leise", b.fehler)))), r.l.some((b) => b.daten) && gedeutet(app, new Map(r.l.filter((b) => b.daten).flatMap((b) => Array.from(b.daten, (v, k) => [b.did * 256 + k, v]))), r.modul)]);
  }
}
function pruefe(app, o) {
  const inhalt = h("div"), b = blatt("Änderungen prüfen", inhalt);
  const liste = o.flatMap(({ c, liste }) => liste.map((x) => { const f = beschreibe(c.d.funktionen.find((y) => y.name === x.name)); return h("li", h("h3", f.titel), h("div", `${f.wertText(x.von)} → ${f.wertText(x.nach)}`), h("span.klein.leise", `${sg(c.d.adresse).kurz}, ${x.name}`)); }));
  const diff = o.flatMap(({ c, neu }) => c.d.bloecke.flatMap((k) => byteUnterschiede(c.basis[k.did], neu[k.did]).map((u) => `${sg(c.d.adresse).kurz}  Block ${adr(k.did, 4)}  Byte ${String(u.byte).padStart(2)}  ${hex([u.von])} → ${hex([u.nach])}`)));
  app.tu(async () => {
    const volt = await app.elm.spannung(); app.setzeVolt(volt);
    const fl = o.map(({ c }) => freigabe({ elm: app.elm, d: c.d, ident: c.ident, volt })), zeilen = fl[0].map((z, i) => ({ text: z.text, ok: fl.every((l) => l[i].ok) })), ok = zeilen.every((z) => z.ok);
    inhalt.replaceChildren(h("ul.liste", liste), h("details", h("summary", "Geänderte Bytes"), h("pre.hex", diff.join("\n"))), h("h2", "Freigabe"), h("ul.liste", zeilen.map((z) => h("li.zeile", h("span", z.text), punkt(z.ok, z.ok ? "erfüllt" : "fehlt")))),
      h("p.klein.leise", `Gemessen: ${de(volt, 1)} V. Vor dem Schreiben legt die App ein Backup an, danach liest sie alles neu aus.`),
      h("div.reihe", knopf("Zurück", () => b.zu()), knopf(app.sim ? "In den Simulator schreiben" : "Schreiben gesperrt", () => schreibe(app, o, b, inhalt), "haupt", { disabled: !ok })));
  });
}
function schreibe(app, o, b, inhalt) {
  return app.tu(async () => {
    const l = h("ol.liste"), ende = h("div");
    b.d.oncancel = (e) => e.preventDefault();
    inhalt.replaceChildren(l, ende);
    const fertig = (...k) => { b.d.oncancel = null; ende.append(...k, knopf("Fertig", () => { b.zu(); app.neu(); }, "haupt")); };
    let gut = 0;
    try {
      for (const { c, liste } of o) {
        const a = c.d.adresse, r = await codiere({ elm: app.elm, d: c.d, basis: c.basis, auswahl: app.auswahl[a], speicher: app.speicher, fahrzeug: app.fahrzeug, beiSchritt: (t) => l.append(h("li", `${sg(a).kurz}: ${t}`)) });
        app.cod[a].basis = r.bloecke; app.auswahl[a] = {}; gut += liste.length;
      }
      fertig(hinweis("info", `${gut === 1 ? "Die Änderung ist" : `${gut} Änderungen sind`} geschrieben und durch erneutes Auslesen bestätigt.`));
    } catch (e) {
      app.cod = {}; app.auswahl = {};
      fertig(hinweis("fehler", e.message, { "zurückgesetzt": "Der Ausgangszustand ist wiederhergestellt und geprüft.", "Wiederherstellung offen": "Der Ausgangszustand ist nicht bestätigt. Stell unter Verlauf das Backup wieder her." }[e.eintrag?.ergebnis] ?? "Es wurde nichts geschrieben."));
    }
  });
}
function katalog(nur) {
  return h("div", KATEGORIEN.filter(([k]) => !nur || k === nur).map(([k, t]) => [h("h2", t), h("ul.liste", PARAMETER.filter((p) => p.kategorie === k).map((p) => h("li", h("h3", p.titel), h("span.klein.leise", `${p.text} ${sg(p.adresse).kurz}, ${p.name}`))))]));
}
