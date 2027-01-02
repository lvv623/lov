import test from "node:test";
import assert from "node:assert/strict";
import { Elm } from "../kern/elm.js";
import { SimAdapter } from "../kern/sim.js";
import { Mitschnitt, konsole, pruefeVerbindung } from "../kern/debug.js";
import { verbindeBle, KANAELE } from "../kern/adapter.js";

const auf = async (simulation = false) => { const s = new SimAdapter(), m = new Mitschnitt(s), e = new Elm(m, { simulation }); await e.verbinde(); return { s, m, e }; };

test("Mitschnitt zeigt beide Richtungen und bleibt begrenzt", async () => {
  const s = new SimAdapter(), m = new Mitschnitt(s, { max: 10 }), e = new Elm(m);
  await e.verbinde(); await e.spannung();
  assert.equal(m.zeilen.length, 10);
  assert.ok(m.alsText().includes("TX ATRV") && m.alsText().includes("13.1V"));
});
test("Konsole liest und lehnt alles andere ab, ohne es zu senden", async () => {
  const { m, e } = await auf(true);
  assert.match(await konsole(e, "ATRV"), /13\.1V/);
  assert.match(await konsole(e, "12 1a80"), /^5A 80/);
  const vorher = m.zeilen.length;
  for (const x of ["ATZ", "ATPP 01 ON", "AT@3 X", "12 2E300000", "12 1101", "12 14FFFF", "12 3101", "12 3400", "", "foo"]) await assert.rejects(konsole(e, x), undefined, x);
  assert.equal(m.zeilen.length, vorher);
  await assert.rejects(e.befehl("ATZ"));
});
test("Verbindungsprüfung: gut, Auto stumm, Adapter stumm", async () => {
  const a = await auf();
  assert.deepEqual(await pruefeVerbindung(a.e), [true, true, true, true]);
  const text = [];
  const f = { info: a.e.info, spannung: () => a.e.spannung(), anfrage: async () => a.e.anfrage(0x16, [0x1a, 0x80], 50) };
  assert.deepEqual(await pruefeVerbindung(f, (i, s, t) => text.push([i, s, t])), [true, true, false]);
  assert.match(text.at(-1)[2], /März 2007/);
});

const merkmal = (uuid, p) => ({ uuid, properties: p, addEventListener(_, f) { this.f = f; }, startNotifications: async () => {}, geschrieben: [], async writeValueWithResponse(b) { this.geschrieben.push(b); }, async writeValueWithoutResponse(b) { this.geschrieben.push(b); } });
const bt = (dienste) => { const g = { name: "UniCarScan", addEventListener() {}, getrennt: 0, gatt: { connect: async () => ({ getPrimaryServices: async () => dienste }), disconnect() { g.getrennt++; } } }; return { g, requestDevice: async () => g }; };
const K = KANAELE[0];
test("BLE: belegter Kanal wird benutzt, Text in Stücken zu 20 Byte", async () => {
  const ein = merkmal(K.ein, { notify: true }), aus = merkmal(K.aus, { writeWithoutResponse: true }), s = [];
  const a = await verbindeBle({ bluetooth: bt([{ uuid: K.dienst, getCharacteristics: async () => [ein, aus] }]), beiSchritt: (i, z) => s.push(`${i}${z}`) });
  await a.sende("A".repeat(45));
  assert.deepEqual(aus.geschrieben.map((b) => b.length), [20, 20, 5]);
  let t; a.beiText((x) => (t = x)); ein.f({ target: { value: new TextEncoder().encode("OK\r>") } });
  assert.equal(t, "OK\r>"); assert.equal(s.at(-1), "4ok");
});
test("BLE: fremder Kanal wird nicht geraten, Verbindung wird getrennt", async () => {
  const b = bt([{ uuid: "0000ffe0-0000-1000-8000-00805f9b34fb" }]), s = [];
  await assert.rejects(verbindeBle({ bluetooth: b, beiSchritt: (i, z) => s.push(`${i}${z}`) }), /nicht geraten/);
  assert.equal(b.g.getrennt, 1); assert.equal(s.at(-1), "3fehler");
});
