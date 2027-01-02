import test from "node:test";
import assert from "node:assert/strict";
import { zerlege, Empfaenger } from "../kern/isotp.js";
import { Elm, nurLesen, KeineAntwort, Abgelehnt } from "../kern/elm.js";
import { SimAdapter, SIM_DEFINITIONEN, SIM_BLOCK } from "../kern/sim.js";
import { scanne, deuteIdent, leseKandidaten, fahrzeugKennung } from "../kern/fahrzeug.js";
import { pruefeDefinition, leseWert, setzeWert } from "../kern/definition.js";
import { leseCodierung, codiere, stelleWiederHer, vergleiche, freigabe, backupOk, sichere } from "../kern/codierung.js";
import { leseAlles, kurzfassung, alsText, fehlerZahl } from "../kern/auslesen.js";
import { macheSpeicher } from "../kern/speicher.js";
import { hex, bytes } from "../kern/hex.js";

const lager = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const aufbau = async (o, simulation = true) => {
  const sim = new SimAdapter(o), elm = new Elm(sim, { simulation });
  await elm.verbinde();
  return { sim, elm, speicher: macheSpeicher(lager()) };
};
const cas = SIM_DEFINITIONEN.find((d) => d.adresse === 0x40);

test("ISO-TP: Hin und zurück für alle Längen bis 255", () => {
  for (let n = 1; n <= 255; n++) {
    const d = Uint8Array.from({ length: n }, (_, i) => i & 255), e = new Empfaenger(3);
    let r; for (const f of zerlege(0x40, d)) r = e.nimm(f);
    assert.deepEqual(r.fertig, d);
  }
});
test("ISO-TP: fehlender Rahmen ist ein Fehler", () => {
  const f = zerlege(0x40, new Uint8Array(30)), e = new Empfaenger();
  e.nimm(f[0]); e.nimm(f[1]); assert.throws(() => e.nimm(f[3]), /fehlt/);
});
for (const version of ["2.4", "2.1"]) test(`Scan findet alle aufgezeichneten Steuergeräte, Firmware ${version}`, async () => {
  const { elm } = await aufbau({ version });
  assert.equal(elm.voll, version === "2.1");
  const orig = elm.anfrage.bind(elm); elm.anfrage = (z, d) => orig(z, d, 60);
  const f = await scanne(elm);
  assert.equal(f.length, 15);
  const dme = f.find((x) => x.adresse === 0x12);
  assert.equal(dme.ident.teilenummer, "7809000"); assert.equal(dme.fehler.length, 3); assert.equal(dme.fehler[0].code, "4A5E");
  assert.equal(await fahrzeugKennung(elm), "SIM0E90");
});
test("Antwort folgt (0x78) wird abgewartet", async () => {
  const { sim, elm } = await aufbau(); sim.stoer.wartet = 1;
  assert.equal(deuteIdent(await elm.anfrage(0x60, [0x1a, 0x80])).teilenummer, "9166864");
});
test("Steuergerät, das fehlt, blockiert den Adapter nicht", async () => {
  const { elm } = await aufbau();
  await assert.rejects(elm.anfrage(0x18, [0x1a, 0x80], 50), KeineAntwort);
  assert.equal(await elm.spannung(), 13.1);
});
test("Echte Hardware: nur Lesedienste gehen durch", async () => {
  const { sim, elm } = await aufbau({}, false);
  for (const d of [[0x2e, 0x30, 0, 1], [0x14, 0xff, 0xff], [0x11, 1], [0x31, 1], [0x27, 1], [0x34, 0], [0x36, 0], [0x3b, 0], [0x10, 0x85], [0x30, 1, 1]]) {
    assert.equal(nurLesen(Uint8Array.from(d)), false);
    await assert.rejects(elm.anfrage(0x40, d), /gesperrt/);
  }
  await assert.rejects(elm.obd("04"), /gesperrt/);
  assert.equal(sim.protokollZahl, 0);
  const { bloecke } = await leseCodierung(elm, cas);
  await assert.rejects(codiere({ elm, d: cas, basis: bloecke, auswahl: { KOMFORTSCHLIESSUNG_FB: "nicht_aktiv" }, speicher: macheSpeicher(lager()) }), /freigegeben/);
  assert.equal(sim.protokollZahl, 0);
});
test("Codieren: Backup, nur gewählte Bits, Gegenlesen, Historie, Wiederherstellung", async () => {
  const { sim, elm, speicher } = await aufbau(), vor = hex(sim.bloecke[0x40]), { bloecke } = await leseCodierung(elm, cas);
  const r = await codiere({ elm, d: cas, basis: bloecke, auswahl: { KOMFORTSCHLIESSUNG_FB: "nicht_aktiv", KOMFORTSTART: "nicht_aktiv" }, speicher });
  assert.equal(r.eintrag.ergebnis, "verifiziert"); 
  const erwartet = bytes(vor); for (const n of ["KOMFORTSCHLIESSUNG_FB", "KOMFORTSTART"]) { const x = cas.funktionen.find((f) => f.name === n); erwartet[x.byte] &= ~parseInt(x.maske, 16); }
  assert.notEqual(hex(erwartet), vor); assert.equal(hex(sim.bloecke[0x40]), hex(erwartet));
  const [b] = speicher.liste("backups"); assert.ok(await backupOk(b)); assert.equal(b.bloecke[SIM_BLOCK], vor);
  await stelleWiederHer({ elm, d: cas, backup: b, speicher });
  assert.equal(hex(sim.bloecke[0x40]), vor); assert.equal(speicher.liste("verlauf").length, 2);
});
test("Codieren mit alter Firmware (lange Nachrichten)", async () => {
  const { elm, speicher } = await aufbau({ version: "2.1" }), { bloecke } = await leseCodierung(elm, cas);
  assert.equal((await codiere({ elm, d: cas, basis: bloecke, auswahl: { "VERRIEGELN_XKM/H_SENDER_1": "nicht_aktiv" }, speicher })).eintrag.ergebnis, "verifiziert");
});
test("Falsch gespeicherte Daten werden erkannt und zurückgesetzt", async () => {
  const { sim, elm, speicher } = await aufbau(), vor = hex(sim.bloecke[0x40]), { bloecke } = await leseCodierung(elm, cas);
  sim.stoer.verfaelschen = 1;
  await assert.rejects(codiere({ elm, d: cas, basis: bloecke, auswahl: { KOMFORTSCHLIESSUNG_FB: "nicht_aktiv" }, speicher }), /Gegenlesen/);
  assert.equal(hex(sim.bloecke[0x40]), vor); assert.equal(speicher.liste("verlauf")[0].ergebnis, "zurückgesetzt");
});
test("Spannung zu niedrig, zu hoch oder veraltete Daten: nichts wird geschrieben", async () => {
  const { sim, elm, speicher } = await aufbau(), { bloecke } = await leseCodierung(elm, cas), auswahl = { KOMFORTSCHLIESSUNG_FB: "nicht_aktiv" };
  for (const v of [11.9, 15.4]) { sim.volt = v; await assert.rejects(codiere({ elm, d: cas, basis: bloecke, auswahl, speicher }), /Spannung/); }
  sim.volt = 13; sim.bloecke[0x40][9] = 1;
  await assert.rejects(codiere({ elm, d: cas, basis: bloecke, auswahl, speicher }), /neu lesen/);
  assert.equal(sim.protokollZahl, 0);
});
test("Spannung bricht beim Schreiben ein: offene Wiederherstellung wird ehrlich gemeldet", async () => {
  const { sim, elm, speicher } = await aufbau(), { bloecke } = await leseCodierung(elm, cas);
  sim.stoer = { verfaelschen: 1, spannungDanach: 11 };
  await assert.rejects(codiere({ elm, d: cas, basis: bloecke, auswahl: { KOMFORTSCHLIESSUNG_FB: "nicht_aktiv" }, speicher }), /Zurücksetzen fehlgeschlagen/);
  assert.equal(speicher.liste("verlauf")[0].ergebnis, "Wiederherstellung offen");
});
test("Fremdes oder verändertes Backup wird abgelehnt", async () => {
  const { elm, speicher } = await aufbau(), { ident, bloecke } = await leseCodierung(elm, cas);
  const b = await sichere(speicher, { adresse: 0x40, kennung: ident.kennung, bloecke, simulation: true });
  await assert.rejects(stelleWiederHer({ elm, d: cas, backup: { ...b, bloecke: { [SIM_BLOCK]: "00".repeat(16) } }, speicher }), /beschädigt/);
  await assert.rejects(stelleWiederHer({ elm, d: SIM_DEFINITIONEN.find((d) => d.adresse === 0x72), backup: b, speicher }), /anderen Steuergerät/);
  const c = await sichere(speicher, { adresse: 0x40, kennung: ident.kennung, bloecke, fahrzeug: "AAAAAAA", simulation: true });
  await assert.rejects(stelleWiederHer({ elm, d: cas, backup: c, speicher, fahrzeug: "BBBBBBB" }), /anderen Fahrzeug/);
});
test("Definitionen: Simulator gültig, Fehler werden gefunden", () => {
  for (const d of SIM_DEFINITIONEN) assert.deepEqual(pruefeDefinition(d), []);
  const mit = (x) => pruefeDefinition({ ...cas, ...x }), fn = cas.funktionen[0];
  assert.ok(mit({ adresse: 0x99 }).length); assert.ok(mit({ quelle: "" }).length); assert.ok(mit({ kennung: "5A80" }).length);
  assert.ok(mit({ funktionen: [fn, { ...fn, name: "ZWEI" }] })[0].includes("überschneidet"));
  assert.ok(mit({ funktionen: [{ ...fn, byte: 16 }] })[0].includes("außerhalb"));
  assert.ok(mit({ funktionen: [{ ...fn, werte: { a: "00", b: "02" } }] })[0].includes("Maske"));
});
test("Maskieren ändert keine Nachbarbits", () => {
  const x = cas.funktionen[2], b = bytes("FF".repeat(16)), n = setzeWert(x, b, "nicht_aktiv");
  assert.equal(hex(n), "FB" + "FF".repeat(15)); assert.equal(leseWert(x, n).wert, "nicht_aktiv");
  assert.equal(vergleiche(cas, { [SIM_BLOCK]: n }, { [x.name]: "nicht_aktiv" }).liste.length, 0);
});
test("Unbekannte Blöcke: Ablehnung des Steuergeräts wird angezeigt", async () => {
  const { elm } = await aufbau(); const r = await leseKandidaten(elm, 0x40);
  assert.equal(r[0].daten.length, 16); assert.match(r[1].fehler, /außerhalb/);
  await assert.rejects(elm.anfrage(0x64, [0x22, 0x30, 0]), Abgelehnt);
});
test("Verbindungsabbruch beendet die laufende Anfrage", async () => {
  const { sim, elm } = await aufbau(); sim.stoer.stumm = true;
  const p = elm.spannung(); setTimeout(() => sim.trenne(), 10);
  await assert.rejects(p, /verloren/);
});
test("Freigabeliste nennt auf echter Hardware die Sperre", async () => {
  const { elm } = await aufbau({}, false), { ident } = await leseCodierung(elm, cas);
  assert.deepEqual(freigabe({ elm, d: cas, ident, volt: 13 }).map((p) => p.ok), [true, true, true, false]);
});

const schnell = (elm) => { const o = elm.anfrage.bind(elm); elm.anfrage = (z, d) => o(z, d, 40); return elm; };
test("Alles auslesen: Geräte, Zustand, Messwerte, auch ohne Schreibrecht und ohne Fahrgestellnummer im Bericht", async () => {
  const { sim, elm } = await aufbau({}, false), schritte = []; schnell(elm);
  const r = await leseAlles(elm, { beiSchritt: (i, n) => schritte.push([i, n]) }), b = kurzfassung(r);
  assert.equal(r.scan.length, 15); assert.equal(r.zustand.length, 5); assert.equal(r.werte.length, 9); assert.equal(r.abgebrochen, false); assert.ok(fehlerZahl(b) >= 3);
  assert.ok(schritte.every(([i, n], k) => i < n && (!k || i >= schritte[k - 1][0]))); assert.equal(sim.protokollZahl, 0);
  assert.match(alsText(b), /4A5E/); assert.doesNotMatch(JSON.stringify(b) + alsText(b), /SIM0E90/);
});
test("Alles auslesen: Abbruch behält Gelesenes, stummes OBD stoppt nur die Messwerte", async () => {
  const { elm } = await aufbau(); schnell(elm); let n = 0;
  const r = await leseAlles(elm, { abbruch: () => ++n > 3 }); assert.equal(r.abgebrochen, true); assert.equal(r.werte.length, 0); assert.ok(r.scan.length > 0 && r.scan.length < 15);
  let m = 0; elm.obd = async () => { m++; throw new KeineAntwort("x"); };
  const q = await leseAlles(elm); assert.equal(q.scan.length, 15); assert.match(q.hinweis, /antwortet nicht/); assert.equal(m, 3);
});
