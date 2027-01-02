// Genormte Live-Werte nach SAE J1979, Dienst 01. Nur lesen.
import { bytes } from "../kern/hex.js";
import { spannungOk } from "../kern/codierung.js";
import { KeineAntwort } from "../kern/elm.js";
export const PIDS = [
  ["0C", "Drehzahl", "1/min", 2, (a, b) => (a * 256 + b) / 4, 7000], ["0D", "Tempo", "km/h", 1, (a) => a, 260], ["0B", "Saugrohrdruck", "kPa", 1, (a) => a, 255],
  ["04", "Motorlast", "%", 1, (a) => (a * 100) / 255, 100], ["11", "Drosselklappe", "%", 1, (a) => (a * 100) / 255, 100], ["05", "Kühlmittel", "°C", 1, (a) => a - 40, 130],
  ["0F", "Ansaugluft", "°C", 1, (a) => a - 40, 80], ["10", "Luftmasse", "g/s", 2, (a, b) => (a * 256 + b) / 100, 300], ["42", "Bordspannung", "V", 2, (a, b) => (a * 256 + b) / 1000, 16],
].map(([pid, name, einheit, n, f, max]) => ({ pid, name, einheit, n, f, max }));

export function deute(text, pid, n) {
  if (/UNABLE|CAN ERROR|BUS|STOPPED/i.test(text)) throw new KeineAntwort("Auto antwortet nicht auf die OBD-Abfrage");
  for (const z of text.split("\r").map((x) => x.replace(/\s/g, ""))) if (z.startsWith("41" + pid) && z.length >= 4 + n * 2) return bytes(z.slice(4, 4 + n * 2));
  return null;
}
export async function liesPid(elm, p) { const b = deute(await elm.obd("01" + p.pid), p.pid, p.n); return b ? p.f(...b) : null; }

export async function pruefeZustand(elm, scan) {
  const r = [], rein = (titel, ok, text) => r.push({ titel, ok, text });
  const v = await elm.spannung(); rein("Bordspannung", spannungOk(v), `${v.toLocaleString("de")} V`);
  let m = null;
  try { m = deute(await elm.obd("0101"), "01", 4); } catch (e) { if (elm.tot) throw e; }
  rein("Motorkontrollleuchte", m ? !(m[0] & 128) : null, m ? (m[0] & 128 ? "An" : "Aus") : "Nicht lesbar");
  rein("Abgasrelevante Fehler", m ? !(m[0] & 127) : null, m ? String(m[0] & 127) : "Nicht lesbar");
  let k = null; try { k = await liesPid(elm, PIDS.find((p) => p.pid === "05")); } catch (e) { if (elm.tot) throw e; }
  rein("Kühlmittel", k === null ? null : k >= 70 && k <= 110, k === null ? "Nicht lesbar" : `${Math.round(k)} °C, warm ist 70 bis 110 °C`);
  const dme = scan?.find((s) => s.adresse === 0x12);
  rein("Fehlerspeicher Motorsteuerung", dme?.fehler ? !dme.fehler.length : null, dme?.fehler ? `${dme.fehler.length} Einträge` : "Erst Steuergeräte suchen");
  return r;
}
export const csv = (zeilen, pids) => ["Sekunde;" + pids.map((p) => `${p.name} (${p.einheit})`).join(";"), ...zeilen.map((z) => [z.t.toFixed(1), ...pids.map((p) => z[p.pid]?.toFixed(1) ?? "")].join(";").replace(/\./g, ","))].join("\r\n");
