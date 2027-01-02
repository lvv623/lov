import test from "node:test";
import assert from "node:assert/strict";
import { lesePrg } from "../import/prg.js";
import { leseTrc, vergleicheTrc } from "../import/trc.js";
import { importiere } from "../import/importer.js";
import { STEUERGERAETE, DIENSTE, JOBS, PARAMETER, ADAPTER, SOFTWARESTAENDE, QUELLEN } from "../daten/e9x.js";

// Selbst gebaute Mini-PRG, damit keine fremde Datei im Repo liegt.
export function bauePrg() {
  const b = new Uint8Array(0x600), v = new DataView(b.buffer), enc = new TextEncoder();
  const offen = (o, n) => v.setInt32(o, n, true);
  const x = (o, d) => d.forEach((y, i) => { b[o + i] = y ^ 0xf7; });
  const text = (o, n, t) => { const f = new Uint8Array(n); f.set(enc.encode(t)); x(o, f); };
  const zahl = (o, n) => x(o, new Uint8Array(Int32Array.of(n).buffer));
  b.set(enc.encode("@EDIABAS OBJECT"));
  offen(0x7c, -1); offen(0x84, 0x300); offen(0x88, 0xa0); offen(0x90, 0x200); offen(0x94, -1);
  offen(0xa0, 2); text(0xa4, 0x40, "INFO"); text(0xe8, 0x40, "FS_LESEN");
  const k = "ECU:Test\nJOBNAME:FS_LESEN\nJOBCOMMENT:Fehler lesen\n"; offen(0x200, k.length); x(0x204, enc.encode(k));
  zahl(0x300, 1); text(0x304, 0x40, "ORTE"); zahl(0x344, 0x400); zahl(0x348, 0); zahl(0x34c, 2); zahl(0x350, 1);
  x(0x400, enc.encode("ORT\0TEXT\0" + "0x10\0Sensor\0"));
  return b;
}
test("PRG: Jobs, Texte und Tabellen", () => {
  const r = lesePrg(bauePrg());
  assert.deepEqual(r.jobs.map((j) => j.name), ["INFO", "FS_LESEN"]); assert.equal(r.jobs[1].texte[0], "JOBCOMMENT:Fehler lesen");
  assert.deepEqual(r.tabellen[0], { name: "ORTE", kopf: ["ORT", "TEXT"], zeilen: [["0x10", "Sensor"]] });
});
test("PRG: fremde, kurze und kaputte Dateien", () => {
  assert.throws(() => lesePrg(new Uint8Array(10)), /Keine EDIABAS/);
  assert.throws(() => lesePrg(bauePrg().slice(0, 0x310)), /abgeschnitten/);
  const b = bauePrg(); new DataView(b.buffer).setInt32(0xa0, 9999999, true); assert.throws(() => lesePrg(b), /Unplausibel|Unplausible/);
});
test("TRC lesen und vergleichen, Unklares melden", () => {
  const a = leseTrc("KOMFORTSCHLIESSUNG_FB\r\n\taktiv\r\nANDERE\r\n\twert_01\r\n"), b = leseTrc("KOMFORTSCHLIESSUNG_FB\n\tnicht_aktiv\nANDERE\n\twert_01\n?? = 1\n");
  assert.deepEqual(vergleicheTrc(a, b), [{ name: "KOMFORTSCHLIESSUNG_FB", von: "aktiv", nach: "nicht_aktiv" }]); assert.equal(b.unklar.length, 1);
  assert.throws(() => leseTrc("nur eine Zeile"));
});
test("Importer ordnet Dateien ein und wertet Unbelegtes nicht aus", async () => {
  const art = async (n, b) => { const r = await importiere(n, b); return [r.art, r.status, !!r.fehler]; };
  assert.deepEqual(await art("x/FRM.PRG", bauePrg()), ["PRG", "belegt", false]);
  assert.deepEqual(await art("E89SGFAM.DAT", Uint8Array.of(1, 2)), ["SP-Daten", "unverifiziert", false]);
  assert.deepEqual(await art("NETTODAT.TRC", Uint8Array.of(1, 2)), ["NETTODAT", "unverifiziert", false]);
  assert.deepEqual(await art("a.exe", Uint8Array.of(1, 2)), ["unbekannt", "unverifiziert", true]);
  assert.deepEqual(await art("leer.prg", new Uint8Array()), ["unbekannt", "unverifiziert", true]);
});
test("Datenbank: jeder Eintrag hat Quelle und Status, keine Bitlage ohne Beleg", () => {
  const nurNachgelesen = new Set(Object.entries(QUELLEN).filter(([, q]) => q[2] === "gelesen").map(([k]) => k));
  for (const e of [...STEUERGERAETE, ...DIENSTE, ...JOBS, ...PARAMETER, ...ADAPTER, ...SOFTWARESTAENDE]) {
    assert.ok(e.quellen.length && e.quellen.every((q) => QUELLEN[q])); assert.ok(["belegt", "sekundär", "unverifiziert"].includes(e.status));
    if (e.status === "belegt") assert.ok(e.quellen.some((q) => nurNachgelesen.has(q)), JSON.stringify(e));
  }
  assert.ok(PARAMETER.every((p) => p.lage === null && Object.hasOwn(p.werte, p.gesehen)));
  assert.equal(new Set(STEUERGERAETE.map((s) => s.adresse)).size, STEUERGERAETE.length);
  assert.ok(SOFTWARESTAENDE.every((s) => /^\d{2}\.\d{2}\.20\d\d$/.test(s.datum)));
});
