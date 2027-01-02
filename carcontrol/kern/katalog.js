// Sicht der App auf die Datenbank in daten/e9x.js.
import { STEUERGERAETE, PARAMETER } from "../daten/e9x.js";
export { STEUERGERAETE };
export const sg = (a) => STEUERGERAETE.find((s) => s.adresse === a) ?? { adresse: a, kurz: "Unbekannt", text: "", aufzeichnung: false, status: "unverifiziert", quellen: [] };
export const DIENST = { IDENT: [0x1a, 0x80], FG_KURZ: [0x1a, 0x90], FEHLER: [0x18, 0x02, 0xff, 0xff] };
// Am E61 gelesen, am E9x unbestätigt. Nur auf ausdrücklichen Wunsch lesen.
export const BLOCK_KANDIDATEN = [0x3000, 0x3005];
export const KATEGORIEN = [
  ["licht", "Beleuchtung"], ["komfort", "Komfort"], ["kombi", "Kombiinstrument"],
  ["zv", "Zentralverriegelung"], ["fahrzeug", "Fahrzeugeinstellungen"],
];
export const FUNKTIONEN = Object.fromEntries(PARAMETER.map((p) => [p.name, p]));
