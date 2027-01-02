// Echte Verbindungen. Die BLE-Kanäle stehen so in ediabaslib (BtLeGattSppAndroid.cs). Andere werden nicht geraten.
export const KANAELE = [
  { name: "UniCarScan (WgSoft)", dienst: "0000fff0-0000-1000-8000-00805f9b34fb", ein: "0000fff1-0000-1000-8000-00805f9b34fb", aus: "0000fff2-0000-1000-8000-00805f9b34fb" },
];
// Genormte Dienste der Bluetooth SIG, nur zur Anzeige im Debugger.
const INFO = "0000180a-0000-1000-8000-00805f9b34fb";
const INFOS = { "00002a29": "Hersteller", "00002a24": "Modell", "00002a26": "Firmware", "00002a27": "Hardware", "00002a28": "Software" };
export const SCHRITTE = ["Gerät wählen", "Bluetooth verbinden", "Dienste suchen", "Kanal prüfen", "Empfang einschalten"];

export const kannBle = () => !!globalThis.navigator?.bluetooth, kannSeriell = () => !!globalThis.navigator?.serial;

export class Basis {
  #text = () => {}; #ende = () => {};
  beiText(f) { this.#text = f; } beiEnde(f) { this.#ende = f; }
  text(t) { this.#text(t); } ende() { this.#ende(); }
}
export function deuteFehler(e) {
  const m = { NotFoundError: "Kein Gerät gewählt oder Dienst nicht vorhanden", SecurityError: "Der Browser erlaubt Bluetooth auf dieser Seite nicht", NotAllowedError: "Bluetooth-Zugriff wurde abgelehnt",
    NetworkError: "Gerät nicht erreichbar. Steckt der Adapter, ist die Zündung an und keine andere App verbunden?", InvalidStateError: "Verbindung wurde unterbrochen", NotSupportedError: "Das Gerät unterstützt diesen Zugriff nicht", TimeoutError: "Zeit abgelaufen" }[e?.name];
  return m ? `${m} (${e.name})` : e?.message || String(e);
}
// beiSchritt(nummer, "laeuft"|"ok"|"fehler", text). bluetooth ist für Tests austauschbar.
export async function verbindeBle({ beiSchritt = () => {}, bluetooth = globalThis.navigator?.bluetooth } = {}) {
  let n = 0, g;
  const schritt = async (i, f) => { n = i; beiSchritt(i, "laeuft", ""); const [r, t] = await f(); beiSchritt(i, "ok", t); return r; };
  const a = new Basis();
  try {
    if (!bluetooth) throw new Error("Dieser Browser kann kein Web Bluetooth");
    g = await schritt(0, async () => { const x = await bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [...KANAELE.map((k) => k.dienst), INFO] }); return [x, x.name || "Gerät ohne Namen"]; });
    const s = await schritt(1, async () => [await g.gatt.connect(), "GATT verbunden"]);
    const dienste = await schritt(2, async () => { const d = await s.getPrimaryServices(); return [d, d.map((x) => x.uuid.toUpperCase()).join("\n")]; });
    const [ein, aus] = await schritt(3, async () => {
      const k = KANAELE.find((x) => dienste.some((d) => d.uuid === x.dienst));
      if (!k) throw new Error("Kein belegter UniCarScan-Kanal. Andere Kanäle werden nicht geraten");
      const d = dienste.find((x) => x.uuid === k.dienst), m = await d.getCharacteristics();
      const text = m.map((c) => `${c.uuid.slice(4, 8).toUpperCase()}: ${["read", "write", "writeWithoutResponse", "notify", "indicate"].filter((p) => c.properties[p]).join(", ")}`).join("\n");
      const e = m.find((c) => c.uuid === k.ein), w = m.find((c) => c.uuid === k.aus);
      if (!e || !w) throw new Error(`Kanal unvollständig\n${text}`);
      if (!e.properties.notify && !e.properties.indicate) throw new Error(`FFF1 kann nicht von selbst senden\n${text}`);
      if (!w.properties.write && !w.properties.writeWithoutResponse) throw new Error(`FFF2 nimmt keine Daten an\n${text}`);
      return [[e, w], `${k.name}\n${text}`];
    });
    const dek = new TextDecoder(), kod = new TextEncoder();
    ein.addEventListener("characteristicvaluechanged", (e) => a.text(dek.decode(e.target.value)));
    await schritt(4, async () => [await ein.startNotifications(), "Adapter kann antworten"]);
    g.addEventListener("gattserverdisconnected", () => a.ende());
    const ohne = !aus.properties.write;
    a.sende = async (t) => { const b = kod.encode(t); for (let i = 0; i < b.length; i += 20) await (ohne ? aus.writeValueWithoutResponse(b.slice(i, i + 20)) : aus.writeValueWithResponse(b.slice(i, i + 20))); };
    a.trenne = () => g.gatt.disconnect();
    a.name = g.name || "Bluetooth-Adapter";
    a.infos = {};
    const inf = dienste.find((d) => d.uuid === INFO);
    if (inf) for (const c of await inf.getCharacteristics().catch(() => [])) { const k = INFOS[c.uuid.slice(0, 8)]; if (k && c.properties.read) try { a.infos[k] = dek.decode(await c.readValue()).replace(/\0/g, ""); } catch { /* freiwillige Angabe */ } }
    return a;
  } catch (e) { const t = deuteFehler(e); beiSchritt(n, "fehler", t); try { g?.gatt?.disconnect(); } catch { /* war nie verbunden */ } throw new Error(t, { cause: e }); }
}
export async function verbindeSeriell() {
  const p = await navigator.serial.requestPort();
  await p.open({ baudRate: 115200 });
  const a = new Basis(), l = p.readable.getReader(), s = p.writable.getWriter(), dek = new TextDecoder(), kod = new TextEncoder();
  (async () => { try { for (;;) { const { value, done } = await l.read(); if (done) break; a.text(dek.decode(value)); } } catch { /* Kabel gezogen */ } a.ende(); })();
  a.sende = (t) => s.write(kod.encode(t));
  a.trenne = async () => { await l.cancel().catch(() => {}); l.releaseLock(); s.releaseLock(); await p.close().catch(() => {}); };
  a.name = "Bluetooth-Anschluss am Computer";
  return a;
}
