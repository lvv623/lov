// Alles auf einmal lesen: Steuergeräte mit Fehlern, Zustand, Messwerte. Nur belegte Lesedienste (1A 80, 18 02, OBD 01).
// Rohe Codierblöcke gehören nicht dazu: Ihre Kennung ist am E9x nicht bestätigt, das bleibt ein eigener Knopf.
import { scanne } from "./fahrzeug.js";
import { KeineAntwort } from "./elm.js";
import { adr } from "./hex.js";
import { PIDS, liesPid, pruefeZustand } from "../tuning/live.js";

// beiSchritt(i, n, text). Nach einem Abbruch bleibt alles, was schon gelesen ist.
export async function leseAlles(elm, { beiSchritt = () => {}, abbruch = () => false } = {}) {
  let n = 0;
  const scan = await scanne(elm, { abbruch, beiSchritt: (i, m, s) => { n = m + PIDS.length + 1; if (s) beiSchritt(i, n, `Steuergerät ${i + 1} von ${m}: ${s.kurz}`); } });
  const r = { zeit: new Date().toISOString(), simulation: elm.simulation, scan, zustand: null, werte: [], hinweis: null, abgebrochen: false };
  const halt = () => (r.abgebrochen ||= abbruch());
  if (halt()) return r;
  beiSchritt(n - PIDS.length - 1, n, "Zustand");
  r.zustand = await pruefeZustand(elm, scan);
  for (const [i, p] of PIDS.entries()) {
    if (halt()) break;
    beiSchritt(n - PIDS.length + i, n, `Messwert: ${p.name}`);
    try { const wert = await liesPid(elm, p); if (wert !== null) r.werte.push({ pid: p.pid, name: p.name, einheit: p.einheit, wert }); }
    catch (e) { if (elm.tot || !(e instanceof KeineAntwort)) throw e; r.hinweis = "Das Auto antwortet nicht auf die Abfrage der Messwerte."; break; }
  }
  return r;
}
// Für Speicher und Export. Die Fahrgestellnummer kommt absichtlich nicht hinein.
export const kurzfassung = (r) => ({ zeit: r.zeit, simulation: r.simulation, abgebrochen: r.abgebrochen, zustand: r.zustand, werte: r.werte,
  geraete: r.scan.map((s) => ({ adresse: s.adresse, kurz: s.kurz, teil: s.ident?.teilenummer ?? null, datum: s.ident?.datum ?? null, fehler: s.fehler?.map((f) => f.code) ?? null })) });
export const fehlerZahl = (b) => b.geraete.reduce((a, g) => a + (g.fehler?.length ?? 0), 0);
export const alsText = (b) => [`CarControl, ausgelesen am ${new Date(b.zeit).toLocaleString("de")}${b.simulation ? " (Simulator)" : ""}${b.abgebrochen ? ", abgebrochen" : ""}`, "",
  `Steuergeräte: ${b.geraete.length}`, ...b.geraete.map((g) => `${adr(g.adresse)} ${g.kurz}; Teil ${g.teil ?? "unbekannt"}; ${g.datum ?? "ohne Datum"}; ${g.fehler ? (g.fehler.length ? `Fehler ${g.fehler.join(", ")}` : "kein Fehler") : "Fehler unlesbar"}`),
  "", "Zustand", ...(b.zustand ?? []).map((z) => `${z.titel}: ${z.text}`), "", "Messwerte", ...b.werte.map((w) => `${w.name}: ${w.wert.toLocaleString("de", { maximumFractionDigits: 1 })} ${w.einheit}`)].join("\r\n");
