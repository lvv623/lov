import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { MOTOREN, PROFILE, kurve, spitze, PS, begrenze, wunschmoment, pedal, fahrt } from "../tuning/modell.js";
import { vergleiche, erfasse, unversehrt } from "../tuning/datei.js";
import { formel, liesZahl, liesKennfeld, geschuetzt } from "../tuning/xdf.js";
import { PIDS, deute, liesPid, pruefeZustand } from "../tuning/live.js";
import { bedingungen, flashErlaubt } from "../tuning/flash.js";
import { leseSwt, leseCxx, benenne } from "../import/spdaten.js";
import { Elm } from "../kern/elm.js";
import { SimAdapter } from "../kern/sim.js";

test("Serienkurve trifft die Angaben jedes Motors, Stage 0 ändert nichts", () => {
  for (const m of MOTOREN) { const s = spitze(kurve(m, PROFILE[0].werte)); assert.ok(Math.abs(s.ps - m.kw * PS) < 2, `${m.id} ${s.ps}`); assert.ok(Math.abs(s.nm - m.nm) < 1, m.id); }
});
test("316d mit 116 PS ist dabei", () => {
  const m = MOTOREN.find((x) => x.id === "316d N47"); assert.equal(Math.round(m.kw * PS), 116); assert.equal(m.nm, 260);
});
test("Regler bleiben in den Grenzen, Leerlauf nie unter Serie", () => {
  const w = begrenze({ nm: 900, leerlauf: -500, pedal: "x" }); assert.equal(w.nm, 25); assert.equal(w.leerlauf, 0); assert.equal(w.pedal, 50);
});
test("Modell liefert endliche Werte", () => {
  for (const m of MOTOREN) for (const p of PROFILE) { const k = wunschmoment(m, p.werte); assert.equal(k.werte.length, k.y.length); assert.ok(k.werte.flat().every((v) => Number.isFinite(v) && v >= 0)); }
  for (let t = 0; t < 48; t += 0.1) assert.ok(Object.values(fahrt(MOTOREN[1], t)).every(Number.isFinite));
  assert.ok(pedal(0.5, 80) > 0.5 && pedal(0.5, 20) < 0.5);
});
test("Dateivergleich fasst nahe Unterschiede zusammen", async () => {
  const a = new Uint8Array(1000), b = a.slice(); b[10] = 1; b[20] = 1; b[500] = 1;
  const v = vergleiche(a, b); assert.equal(v.anzahl, 3); assert.deepEqual(v.bereiche.map((x) => [x.von, x.bis]), [[10, 20], [500, 500]]);
  const d = await erfasse("x.bin", a); assert.ok(await unversehrt(d)); d.daten = b; assert.equal(await unversehrt(d), false);
});
test("XDF: Formeln, Zahlenformate, Unbekanntes wird abgelehnt", () => {
  assert.equal(formel("(X*0.5)-40")(100), 10); assert.equal(formel("-X+2*3")(1), 5); assert.equal(formel("10-3-2")(0), 5);
  for (const f of ["alert(1)", "X;1", "", "(X"]) assert.throws(() => formel(f === "" ? "(" : f));
  const b = Uint8Array.of(0xff, 0xfe, 1, 0); assert.equal(liesZahl(b, 0, 16, 1), -2); assert.equal(liesZahl(b, 2, 16, 2), 1);
  assert.throws(() => liesZahl(b, 3, 16, 0)); assert.throws(() => liesZahl(b, 0, 16, 0x40)); assert.throws(() => liesZahl(b, 0, 12, 0));
  const ax = (anzahl) => ({ anzahl, einheit: "", formel: "X", marken: [], daten: null }), t = { x: ax(2), y: ax(2), z: { formel: "X/2", einheit: "Nm", daten: { adr: 0, bits: 8, flags: 0, schritt: [0, 0] } } };
  assert.deepEqual(liesKennfeld(Uint8Array.of(2, 4, 6, 8), t).werte, [[1, 2], [3, 4]]); t.z.daten.flags = 4; assert.deepEqual(liesKennfeld(Uint8Array.of(2, 4, 6, 8), t).werte, [[1, 3], [2, 4]]);
});
test("Motorschutz und Abgasreinigung sind geschützt", () => {
  for (const titel of ["EGR Flow", "DPF Regeneration", "KF_Lambda_Soll", "Torque Limiter", "Knock Control", "CDK_P0420", "Cat Heating", "Max Boost", "Abgastemperatur", "Immo"]) assert.ok(geschuetzt({ titel }), titel);
  for (const titel of ["Driver Demand", "Pedal Map", "Idle Target"]) assert.equal(geschuetzt({ titel }), false, titel);
});
test("Live-Werte über den simulierten Adapter, Wechsel zu D-CAN und zurück", async () => {
  const elm = new Elm(new SimAdapter()); await elm.verbinde();
  assert.equal(await liesPid(elm, PIDS[0]), 780); assert.equal(await liesPid(elm, PIDS.find((p) => p.pid === "05")), 88);
  assert.equal((await elm.anfrage(0x12, [0x1a, 0x80]))[0], 0x5a); assert.equal(await liesPid(elm, PIDS[1]), 0);
  assert.equal(deute("NO DATA", "0C", 2), null); assert.throws(() => deute("UNABLE TO CONNECT", "0C", 2));
  const z = await pruefeZustand(elm, null); assert.deepEqual(z.map((x) => x.ok), [true, true, true, true, null]);
});
test("Flashen ist unmöglich, auch wenn alles andere stimmt", () => {
  assert.equal(flashErlaubt(), false); assert.ok(bedingungen({ original: true, zustand: true }).filter((b) => !b.ok).length >= 4);
  // Im ganzen Quelltext darf kein Dienst zum Löschen, Anfordern oder Übertragen auftauchen.
  for (const d of ["kern", "tuning"]) for (const f of readdirSync(d)) assert.doesNotMatch(readFileSync(`${d}/${f}`, "utf8"), /anfrage\([^)]*\[\s*0x(34|36|37|31|27|11|14)\b/, f);
});
test("SP-Daten: nachgebaute Module werden benannt", () => {
  const e = (s) => [...new TextEncoder().encode(s), 0], swt = (id, n) => [0, 0, 1, 0, id, 0, ...e(n)];
  const fsw = leseSwt(Uint8Array.from([...swt(7, "TEST_FSW"), ...new Array(8).fill(0)])), psw = leseSwt(Uint8Array.from([...swt(1, "aktiv"), ...swt(2, "nicht_aktiv"), ...new Array(8).fill(0)]));
  const w = (id, d) => [0, 0, 0x10, 0, id, 0, 1, 0, d];
  const m = leseCxx(Uint8Array.from([0, 0, 0x12, 0, 0, 5, 0, 0, 0, 1, 0, 7, 0, 0, 1, 0, 0x04, 0, 0, ...w(1, 4), ...w(2, 0), ...new Array(24).fill(0)]));
  assert.equal(m.length, 1);
  const [f] = benenne(m, fsw, psw); assert.equal(f.name, "TEST_FSW"); assert.equal(f.block, 0); assert.equal(f.stelle, 5); assert.deepEqual(f.maske, [4]); assert.deepEqual(f.werte.map((x) => [x.name, x.daten]), [["aktiv", [4]], ["nicht_aktiv", [0]]]);
});
