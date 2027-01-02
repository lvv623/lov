import { h, rein, knopf, tabs, hinweis, feld, wahl, de, melde, frage, gib, punkt, zeit, eingebettet } from "./bau.js";
import { linien, instrument, karte3d, ton } from "./grafik.js";
import { brauchtVerbindung } from "./app.js";
import * as M from "../tuning/modell.js";
import { PIDS, liesPid, pruefeZustand, csv } from "../tuning/live.js";
import { vergleiche, erfasse, unversehrt } from "../tuning/datei.js";
import { leseXdf, liesKennfeld, geschuetzt } from "../tuning/xdf.js";
import { bedingungen } from "../tuning/flash.js";
import { adr, hex } from "../kern/hex.js";

const TABS = [["profil", "Profile"], ["karte", "Kennfeld"], ["datei", "ECU-Dateien"], ["live", "Live"], ["zustand", "Zustand"], ["flash", "Flashen"]];
const SERIE = "#4a90d9", PROFIL = "#e5484d";
let tab = "profil", profil = "s1", werte = { ...M.PROFILE[2].werte }, name = "Stage 1";
const historie = (app, titel, text) => app.speicher.lege("tuning", { id: crypto.randomUUID(), zeit: new Date().toISOString(), titel, text });
const still = (app, sitz = scrollY) => { app.neu(); scrollTo(0, sitz); };

export function baue(w, app) {
  rein(w, h("h1", "Tuning Studio"), tabs(TABS, tab, (t) => { tab = t; app.neu(); }));
  ({ profil: profile, karte, datei, live, zustand: zustandSeite, flash })[tab](w, app);
}

/* Profile */
function profile(w, app) {
  const m = app.motor, eigene = app.speicher.liste("profile"), charts = h("div"), zahlen = h("div");
  const nimm = (id, n, v) => { profil = id; name = n; werte = { ...M.begrenze(v) }; still(app); };
  const zeichne = () => {
    const a = M.kurve(m, M.PROFILE[0].werte), b = M.kurve(m, werte), sa = M.spitze(a), sb = M.spitze(b), gleich = profil === "s0";
    const paar = (f, g) => (gleich ? [{ name: "Serie", farbe: SERIE, punkte: f }] : [{ name: "Serie", farbe: SERIE, punkte: f }, { name, farbe: PROFIL, punkte: g }]);
    const x = Array.from({ length: 51 }, (_, i) => i / 50), sim = "simuliert";
    zahlen.replaceChildren(h("div.instrumente", [["Leistung", sb.ps, sa.ps, "PS"], ["Drehmoment", sb.nm, sa.nm, "Nm"], ["Leerlauf", M.leerlauf(m, werte), M.leerlauf(m, {}), "1/min"]].map(([t, n, o, e]) => h("div.instrument", h("div.klein.leise", t), h("div.wert", { style: "font-size:30px" }, `${de(n)} ${e}`), h("div.klein", Math.round(n) === Math.round(o) ? "wie Serie" : `+${de(Math.round(n) - Math.round(o))} ${e}`)))));
    charts.replaceChildren(h("div.raster.zwei",
      linien({ titel: "Leistung", hinweis: sim, xName: "1/min", yName: "PS", serien: paar(a.map((p) => [p.n, p.ps]), b.map((p) => [p.n, p.ps])) }),
      linien({ titel: "Drehmoment", hinweis: sim, xName: "1/min", yName: "Nm", serien: paar(a.map((p) => [p.n, p.nm]), b.map((p) => [p.n, p.nm])) }),
      linien({ titel: "Gaspedal", hinweis: sim, xName: "% Pedalweg", yName: "% Wunsch", serien: paar(x.map((v) => [v * 100, M.pedal(v, 50) * 100]), x.map((v) => [v * 100, M.pedal(v, werte.pedal) * 100])) }),
      linien({ titel: "Ladedruckaufbau", hinweis: sim, xName: "s", yName: "% Zieldruck", xStellen: 1, serien: paar(x.map((v) => [v * 3, M.ladedruck(v * 3, 50) * 100]), x.map((v) => [v * 3, M.ladedruck(v * 3, werte.ansprechen) * 100])) })));
  };
  const knoepfe = (l) => l.map((p) => h("button", { type: "button", "aria-pressed": String(p.id === profil), onclick: () => nimm(p.id, p.name, p.werte) }, h("b", p.name), h("span.klein.leise", p.kurz ?? "Eigenes Profil")));
  const akt = [...M.PROFILE, ...eigene].find((p) => p.id === profil) ?? M.PROFILE[2], frei = profil === "custom" || eigene.some((p) => p.id === profil);
  rein(w, hinweis("", "Rechenmodell zum Vergleichen. Die Prozentwerte sind Annahmen und landen in keinem Steuergerät."),
    feld("Motor", wahl(M.MOTOREN.map((x) => [x.id, `${x.name} ${x.motor}, ${de(x.kw * M.PS)} PS`]), m.id, (v) => { app.motor = M.MOTOREN.find((x) => x.id === v); app.speicher.lege("motor", { id: "wahl", motor: v }); app.neu(); })),
    m.geprueft !== true && h("p.klein.leise", m.geprueft ? "Werksdaten stimmen in mehreren Suchauszügen überein, darunter BMW-Pressedaten. Das Original ist nicht gelesen." : "Werksdaten dieses Motors sind nicht gegengeprüft."),
    h("div.profile", knoepfe(M.PROFILE), knoepfe(eigene)), h("p", akt.text ?? "Selbst angelegtes Profil."), zahlen);
  const regler = h("div", Object.entries(M.REGLER).map(([k, [t, min, max, e]]) => { const z = h("span.zahlen"), zeig = () => (z.textContent = `${["nm", "kw"].includes(k) ? "+" : ""}${de(werte[k])} ${e}`.trim()); zeig(); return h("label", h("span.zeile", h("span", t), z), h("input", { type: "range", min, max, step: k === "leerlauf" ? 10 : 1, value: werte[k], oninput: (ev) => { werte[k] = +ev.target.value; if (!frei) { profil = "custom"; name = "Custom Tune"; for (const b of w.querySelectorAll(".profile button")) b.setAttribute("aria-pressed", String(b.querySelector("b").textContent === "Custom Tune")); } zeig(); zeichne(); } })); }));
  const nameFeld = h("input", { type: "text", maxlength: 30, placeholder: "Name des Profils" });
  rein(w, h("div.raster.seite", h("div", h("h2", { style: "margin-top:0" }, "Einstellen"), regler, h("p.klein.leise", "Leerlauf lässt sich zum Schutz des Motors nur anheben."), feld("Als eigenes Profil speichern", nameFeld),
    h("div.reihe", knopf("Speichern", () => { const n = nameFeld.value.trim(); if (!n) { nameFeld.focus(); return melde("Gib dem Profil einen Namen", true); } const p = { id: crypto.randomUUID(), name: n, motor: m.id, werte: { ...werte } }; app.speicher.lege("profile", p); historie(app, `Profil „${n}“ gespeichert`, `${m.name} ${m.motor}`); nimm(p.id, n, p.werte); melde("Profil gespeichert"); }, "haupt"),
      eigene.some((p) => p.id === profil) && knopf("Profil löschen", async () => { if (await frage("Profil löschen?", name, "Löschen")) { app.speicher.entferne("profile", profil); nimm("s0", "Stage 0", M.PROFILE[0].werte); } }))), charts));
  zeichne();
}

/* Kennfeld */
const K = { quelle: "sim", karte: null, start: null, aus: new Set(), zurueck: [], xdf: null, xdfName: "", nr: 0, ecu: null, schluessel: "", sperre: false };
function ladeKarte(app) {
  const sl = [K.quelle, app.motor.id, JSON.stringify(werte), K.ecu, K.nr, K.xdfName].join("|");
  if (sl === K.schluessel) return;
  K.schluessel = sl; K.aus = new Set(); K.zurueck = []; K.fehler = null; K.karte = null; K.sperre = false;
  try {
    if (K.quelle === "sim") K.karte = { ...M.wunschmoment(app.motor, werte), titel: "Wunschmoment", stellen: 0 };
    else if (K.xdf && K.ecu) { const t = K.xdf[K.nr], b = app.ecu.find((x) => x.id === K.ecu); K.karte = { ...liesKennfeld(b.daten, t), titel: t.titel }; K.sperre = geschuetzt(t); const max = Math.max(...K.karte.werte.flat().map(Math.abs)); K.karte.stellen = max < 10 ? 2 : max < 100 ? 1 : 0; }
  } catch (e) { K.fehler = e.message; }
  if (K.karte) K.start = K.karte.werte.map((z) => [...z]);
}
function karte(w, app) {
  rein(w, h("p.leise", "Nur ansehen und durchrechnen. Die App speichert keine veränderte ECU-Datei, sondern eine Liste der Änderungen."),
    feld("Quelle", wahl([["sim", "Simuliertes Kennfeld aus dem Profil"], ["datei", "Eigene ECU-Datei mit XDF-Definition"]], K.quelle, (v) => { K.quelle = v; app.neu(); })));
  if (K.quelle === "datei") {
    if (!K.ecu || !app.ecu.some((x) => x.id === K.ecu)) K.ecu = app.ecu[0]?.id ?? null;
    rein(w, app.ecu.length ? feld("ECU-Datei", wahl(app.ecu.map((x) => [x.id, x.name]), K.ecu, (v) => { K.ecu = v; app.neu(); })) : h("div", h("p", "Zuerst deine ECU-Datei ablegen."), knopf("Zu den ECU-Dateien", () => { tab = "datei"; app.neu(); })),
      feld(K.xdf ? `Definition: ${K.xdfName}` : "XDF-Definition (TunerPro), passend zu genau dieser Software", h("input", { type: "file", accept: ".xdf,.xml", onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { const d = new DOMParser().parseFromString(await f.text(), "text/xml"); if (d.querySelector("parsererror")) throw new Error("XDF ist kein gültiges XML"); const l = leseXdf(d).filter((t) => t.z?.daten); if (!l.length) throw new Error("Keine Kennfelder in der Datei"); K.xdf = l; K.xdfName = f.name; K.nr = 0; still(app); } catch (x) { melde(x.message, true); } } })));
    if (K.xdf) rein(w, hinweis("", "Ob die Definition zu deiner Software passt, kann die App nicht prüfen. Unsinnige Zahlen heißen: falsche Definition."), feld("Kennfeld", wahl(K.xdf.map((t, i) => [i, `${geschuetzt(t) ? "🔒 " : ""}${t.titel}`]), K.nr, (v) => { K.nr = +v; app.neu(); })));
  }
  ladeKarte(app);
  if (K.fehler) return rein(w, hinweis("fehler", K.fehler));
  if (!K.karte) return;
  const k = K.karte, d3 = karte3d(() => ({ ...k, auswahl: K.aus })), tab2 = h("div.rollt"), stand = h("p.klein", { "aria-live": "polite" }), klemme = (r, c, v) => { const o = K.start[r][c], g = Math.abs(o) * 0.25; return Math.min(o + g, Math.max(o - g, v)); };
  let zellen, zieh = null;
  const faerbe = () => {
    const alle = k.werte.flat(), lo = Math.min(...alle), sp = Math.max(...alle) - lo || 1; let n = 0;
    zellen.forEach((z, r) => z.forEach((td, c) => { const v = k.werte[r][c], neu = Math.abs(v - K.start[r][c]) > 1e-9; if (neu) n++; td.textContent = de(v, k.stellen); td.classList.toggle("neu", neu); td.style.background = ton((v - lo) / sp); td.setAttribute("aria-selected", String(K.aus.has(`${r}/${c}`))); }));
    stand.textContent = `${K.aus.size} ausgewählt, ${n} geändert`; d3.male();
  };
  const aendere = (f) => { if (!K.aus.size) return melde("Tippe zuerst Zellen in der Tabelle an"); K.zurueck.push(k.werte.map((z) => [...z])); if (K.zurueck.length > 50) K.zurueck.shift(); const alt = k.werte.map((z) => [...z]); for (const a of K.aus) { const [r, c] = a.split("/").map(Number); k.werte[r][c] = klemme(r, c, f(alt[r][c], r, c, alt)); } faerbe(); };
  const glatt = (v, r, c, a) => { const n = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (a[r + i]?.[c + j] !== undefined) n.push(a[r + i][c + j]); return n.reduce((x, y) => x + y, 0) / n.length; };
  zellen = k.werte.map((z, r) => z.map((_, c) => h("td", { "data-z": `${r}/${c}`, role: "gridcell" })));
  const achse = (v) => de(v, v % 1 ? 1 : 0);
  tab2.append(h("table.kf", { role: "grid", "aria-multiselectable": "true", "aria-label": k.titel }, h("tr", h("th", { class: "klein" }, ""), k.x.map((x, c) => h("th", h("button", { type: "button", style: "min-height:36px;width:100%;padding:0 4px;border:0;background:none", title: "Spalte wählen", onclick: () => { zellen.forEach((_, r) => K.aus.add(`${r}/${c}`)); faerbe(); } }, achse(x))))), zellen.map((z, r) => h("tr", h("th", h("button", { type: "button", style: "min-height:36px;width:100%;padding:0 4px;border:0;background:none", title: "Zeile wählen", onclick: () => { z.forEach((_, c) => K.aus.add(`${r}/${c}`)); faerbe(); } }, achse(k.y[r]))), z))));
  // Maus: ziehen wählt mehrere. Finger: antippen, damit Scrollen frei bleibt.
  tab2.addEventListener("pointerdown", (e) => { const z = e.target.dataset?.z; if (z && e.pointerType === "mouse") { zieh = !K.aus.has(z); K.aus[zieh ? "add" : "delete"](z); faerbe(); } });
  tab2.addEventListener("pointerover", (e) => { const z = e.target.dataset?.z; if (z && zieh !== null && e.buttons) { K.aus[zieh ? "add" : "delete"](z); faerbe(); } });
  addEventListener("pointerup", () => (zieh = null), { once: false, signal: (app.halt = new AbortController()).signal }); app.beiStop = () => app.halt.abort();
  tab2.addEventListener("click", (e) => { const z = e.target.dataset?.z; if (z && e.pointerType !== "mouse") { K.aus.has(z) ? K.aus.delete(z) : K.aus.add(z); faerbe(); } });
  const ed = (t, f, eig) => knopf(t, f, "", { disabled: K.sperre, ...eig });
  rein(w, h("h2", `${k.titel}${K.quelle === "sim" ? " (simuliert)" : ""}`), K.sperre && hinweis("", "Gesperrt: Motorschutz und Abgasreinigung bleiben unverändert."), h("div.raster", d3.knoten,
    h("div", h("p.klein.leise", `Spalten: ${k.xName || "Nummer"}. Zeilen: ${k.yName || "Nummer"}. Werte: ${k.zName || "ohne Einheit"}. Je Zelle höchstens 25 % Abweichung.`),
      h("div.reihe", { style: "margin-bottom:10px" }, [-5, -1, 1, 5].map((p) => ed(`${p > 0 ? "+" : "−"}${Math.abs(p)} %`, () => aendere((v) => v * (1 + p / 100)))), ed("Glätten", () => aendere(glatt)), ed("Rückgängig", () => { const z = K.zurueck.pop(); if (!z) return melde("Nichts rückgängig zu machen"); k.werte = z; faerbe(); }), knopf("Auswahl leeren", () => { K.aus.clear(); faerbe(); })), stand, tab2,
      h("div.reihe", ed("Alles zurücksetzen", () => { K.zurueck.push(k.werte); k.werte = K.start.map((z) => [...z]); faerbe(); }), ed("Änderungsliste exportieren", () => {
        const l = k.werte.flatMap((z, r) => z.map((v, c) => [r, c, K.start[r][c], v])).filter(([, , a, b]) => Math.abs(a - b) > 1e-9);
        if (!l.length) return melde("Noch nichts geändert");
        gib("kennfeld-aenderungen.csv", [`${k.titel}${K.quelle === "sim" ? " (simuliert)" : ""}`, `${k.yName || "Zeile"};${k.xName || "Spalte"};Vorher;Nachher`, ...l.map(([r, c, a, b]) => [k.y[r], k.x[c], a.toFixed(k.stellen + 1), b.toFixed(k.stellen + 1)].join(";").replace(/\./g, ","))].join("\r\n")); historie(app, `Kennfeld „${k.titel}“ exportiert`, `${l.length} Zellen geändert${K.quelle === "sim" ? ", simuliert" : ""}`);
      })))));
  faerbe();
}

/* ECU-Dateien */
let dA = "", dB = "";
function datei(w, app) {
  rein(w, h("p.leise", "Leg hier die Originalsoftware deines Steuergeräts ab. Die App liest sie nur und bewahrt sie mit Prüfsumme auf."),
    feld("ECU-Datei (.bin), bis 16 MB", h("input", { type: "file", multiple: true, onchange: (e) => app.tu(async () => { for (const f of e.target.files) { if (f.size > 16 * 1048576) throw new Error("Datei ist größer als 16 MB"); const x = await erfasse(f.name, new Uint8Array(await f.arrayBuffer())); if (app.ecu.some((y) => y.sha === x.sha)) { melde(`${f.name} liegt schon hier`); continue; } await app.merke(x, "ecu"); historie(app, `Backup „${f.name}“ abgelegt`, `SHA-256 ${x.sha.slice(0, 16)}…`); } app.neu(); }) })));
  if (!app.ecu.length) return rein(w, h("p", "Noch keine Datei. Mit zwei Dateien kannst du vergleichen."));
  rein(w, h("ul.liste", app.ecu.map((x) => { const s = h("span", "…"); unversehrt(x).then((ok) => s.replaceWith(punkt(ok, ok ? "unversehrt" : "verändert"))); return h("li", h("div.zeile", h("div", h("h3", { style: "overflow-wrap:anywhere" }, x.name), h("div.klein.leise", { style: "overflow-wrap:anywhere" }, `${de(x.groesse / 1024)} KB, ${zeit(x.zeit)}. SHA-256 ${x.sha}`)), s), h("div.reihe", { style: "margin-top:10px" }, !eingebettet() && knopf("Herunterladen", () => { const u = URL.createObjectURL(new Blob([x.daten])); h("a", { href: u, download: x.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 9e3); }), knopf("Löschen", async () => { if (await frage("Backup löschen?", `${x.name} ist danach weg. Lösche es nur, wenn du eine Kopie hast.`, "Löschen")) { await app.vergiss(x); app.neu(); } }))); })));
  if (app.ecu.length < 2) return rein(w, h("p", "Leg eine zweite Datei ab, um zu vergleichen."));
  if (!app.ecu.some((x) => x.id === dA)) dA = app.ecu.at(-1).id; if (!app.ecu.some((x) => x.id === dB)) dB = app.ecu[0].id;
  const a = app.ecu.find((x) => x.id === dA), b = app.ecu.find((x) => x.id === dB), v = vergleiche(a.daten, b.daten), o = app.ecu.map((x) => [x.id, x.name]), max = Math.max(a.groesse, b.groesse);
  rein(w, h("h2", "Vergleich"), h("div.raster.zwei", feld("Original", wahl(o, dA, (x) => { dA = x; app.neu(); })), feld("Andere Datei", wahl(o, dB, (x) => { dB = x; app.neu(); }))),
    h("p", v.gleich ? "Beide Dateien sind gleich." : `Bytes verschieden: ${de(v.anzahl)}. Bereiche: ${de(v.bereiche.length)}.${v.gleichLang ? "" : " Die Dateien sind verschieden lang, verglichen wird der gemeinsame Teil."}`));
  if (v.bereiche.length) {
    const c = h("canvas", { width: 800, height: 28, style: "width:100%;height:28px;border-radius:4px;background:#191c21", role: "img", "aria-label": "Lage der Unterschiede in der Datei" }), g = c.getContext("2d"); g.fillStyle = PROFIL;
    for (const r of v.bereiche) g.fillRect((r.von / max) * 800, 0, Math.max(1.5, ((r.bis - r.von) / max) * 800), 28);
    rein(w, h("p.klein.leise", { style: "margin-bottom:4px" }, "Lage der Unterschiede vom Anfang bis zum Ende der Datei"), c, h("ul.liste", { style: "margin-top:12px" }, v.bereiche.slice(0, 100).map((r) => h("li", h("details", h("summary", `${adr(r.von, 6)} bis ${adr(r.bis, 6)}, ${r.bytes === 1 ? "1 Byte" : `${de(r.bytes)} Bytes`}`), h("pre.hex", `Original  ${hex(a.daten.slice(r.von, Math.min(r.bis + 1, r.von + 48)), " ")}\nAndere    ${hex(b.daten.slice(r.von, Math.min(r.bis + 1, r.von + 48)), " ")}`))))), v.bereiche.length > 100 && h("p.leise", "Gezeigt werden die ersten 100 Bereiche."));
  }
}

/* Live */
const L = { wahl: ["0C", "0D", "0B", "05"], zeilen: [], an: false };
function live(w, app) {
  if (!app.elm) return rein(w, h("p.leise", "Zeigt genormte Messwerte und zeichnet sie auf."), ...brauchtVerbindung());
  const pids = PIDS.filter((p) => L.wahl.includes(p.pid)), ins = Object.fromEntries(pids.map((p) => [p.pid, instrument(p.name, p.einheit, p.max, { stellen: ["10", "42"].includes(p.pid) ? 1 : 0, warn: p.pid === "0C" ? app.motor.max * 0.9 : p.pid === "05" ? 115 : null })])), charts = h("div"), info = h("p.klein", { "aria-live": "off" });
  const diagramme = () => { const z = L.zeilen.slice(-600); charts.replaceChildren(h("div.raster.zwei", pids.map((p) => linien({ titel: p.name, hinweis: L.sim ? "simuliert" : "", xName: "s", yName: p.einheit, xStellen: 1, stellen: 1, serien: [{ name: p.name, farbe: SERIE, punkte: z.filter((x) => Number.isFinite(x[p.pid])).map((x) => [x.t, x[p.pid]]) }] })))); };
  const lauf = async () => {
    if (app.beschaeftigt) return melde("Es läuft noch ein Vorgang", true);
    app.beschaeftigt = L.an = true; L.zeilen = []; L.sim = !!app.sim; app.faehrt = true; const t0 = performance.now(), elm = app.elm; let letzte = 0; kn.textContent = "Aufzeichnung stoppen"; const nix = {};
    try {
      while (L.an && app.elm === elm) {
        const z = { t: (performance.now() - t0) / 1000 };
        for (const p of pids) { if (!L.an) break; if (nix[p.pid] > 2) continue; const v = await liesPid(elm, p); if (v === null) nix[p.pid] = (nix[p.pid] ?? 0) + 1; else z[p.pid] = v; ins[p.pid].setze(v); }
        L.zeilen.push(z); if (L.zeilen.length >= 20000) { melde("Aufzeichnung ist voll"); break; }
        info.textContent = `${de(L.zeilen.length)} Messungen, ${de(L.zeilen.length / (z.t || 1), 1)} je Sekunde${Object.values(nix).some((n) => n > 2) ? ". Manche Werte liefert dieses Auto nicht" : ""}`;
        if (performance.now() - letzte > 1000) { diagramme(); letzte = performance.now(); }
        await new Promise((ok) => setTimeout(ok, app.sim ? 60 : 0));
      }
    } catch (e) { melde(e.message, true); }
    finally { L.an = false; app.faehrt = false; app.beschaeftigt = false; if (L.zeilen.length > 1) historie(app, `Aufzeichnung${L.sim ? " (simuliert)" : ""}`, `${de(L.zeilen.length)} Messungen in ${de(L.zeilen.at(-1).t)} s`); kn.textContent = "Aufzeichnung starten"; if (kn.isConnected) { diagramme(); unten(); } }
  };
  const kn = knopf("Aufzeichnung starten", () => (L.an ? (L.an = false) : lauf()), "haupt"), ex = h("div.reihe", { style: "margin-top:16px" });
  const unten = () => ex.replaceChildren(...(L.zeilen.length ? [knopf("Als CSV exportieren", () => gib("aufzeichnung.csv", csv(L.zeilen, pids)))] : []));
  app.beiStop = () => (L.an = false);
  rein(w, app.echt ? hinweis("fehler", "Lass beim Fahren jemand anderen das Handy bedienen.") : h("p.leise", "Simulierte Fahrt: beschleunigen, rollen, bremsen."), h("div.reihe", kn), h("div", { style: "height:12px" }), h("div.instrumente", pids.map((p) => ins[p.pid].knoten)), info,
    h("details", h("summary", "Messwerte auswählen"), h("p.klein.leise", "Weniger Werte werden öfter gemessen."), PIDS.map((p) => h("label.reihe", { style: "min-height:44px" }, h("input", { type: "checkbox", checked: L.wahl.includes(p.pid), onchange: (e) => { L.wahl = e.target.checked ? [...L.wahl, p.pid] : L.wahl.filter((x) => x !== p.pid); L.zeilen = []; still(app); } }), h("span", `${p.name} (${p.einheit})`)))), charts, ex);
  if (L.zeilen.length) diagramme(); unten();
}

/* Zustand und Flashen */
function zustandSeite(w, app) {
  if (!app.elm) return rein(w, h("p.leise", "Prüft Spannung, Motorleuchte, Fehler und Motortemperatur."), ...brauchtVerbindung());
  rein(w, h("p.leise", "Prüft Spannung, Motorleuchte, Fehler und Motortemperatur. Die Grenzen sind eigene Vorsichtswerte der App."), knopf(app.zustand ? "Nochmal prüfen" : "Zustand prüfen", () => app.tu(async () => { const r = await pruefeZustand(app.elm, app.scan); app.zustand = { r, zeit: new Date().toISOString(), sim: !!app.sim }; historie(app, `Zustand geprüft${app.sim ? " (simuliert)" : ""}`, `${r.filter((x) => x.ok).length} von ${r.length} Punkten gut`); app.neu(); }), "haupt"));
  const zustand = app.zustand;
  if (!zustand) return;
  const z = zustand.r, ok = z.every((x) => x.ok);
  rein(w, h("h2", ok ? "Alles gut" : "Nicht alles ist gut"), h("p.klein.leise", `${zeit(zustand.zeit)}${zustand.sim ? ", Simulator" : ""}`), h("ul.liste", z.map((x) => h("li", h("div.zeile", h("div", h("h3", x.titel), h("span.klein.leise", x.text)), punkt(x.ok, x.ok === true ? "gut" : x.ok === false ? "prüfen" : "offen"))))));
}
function flash(w, app) {
  rein(w, hinweis("fehler", "Echtes Flashen gibt es in CarControl nicht.", "Ein Fehler dabei kann das Motorsteuergerät zerstören. Solange Hardware, Datei und Rettungsweg nicht belegt sind, enthält die App keinen Befehl dafür."), h("h2", "Was dafür erfüllt sein müsste"));
  const l = h("ul.liste"); rein(w, l);
  Promise.all(app.ecu.map(unversehrt)).then((u) => l.append(...bedingungen({ original: u.some(Boolean), zustand: app.zustand && !app.zustand.sim ? app.zustand.r.every((x) => x.ok) : null }).map((b) => h("li", h("div.zeile", h("div", h("h3", b.titel), h("span.klein.leise", b.text)), punkt(b.ok, b.ok ? "erfüllt" : "fehlt"))))));
}
