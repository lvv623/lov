// Lesen, Sichern, Prüfen, Schreiben, Gegenlesen. Reihenfolge ist Absicht und durch Tests belegt.
import { bytes, hex, gleich, sha256, adr } from "./hex.js";
import { identifiziere, leseBlock } from "./fahrzeug.js";
import { passt, pruefeDefinition, leseWert, setzeWert } from "./definition.js";

// Eigene Sicherheitsgrenzen der App, keine BMW-Vorgabe.
export const SPANNUNG_MIN = 12.5, SPANNUNG_MAX = 15.0;
export const spannungOk = (v) => Number.isFinite(v) && v >= SPANNUNG_MIN && v <= SPANNUNG_MAX;

const vorlage = (b) => JSON.stringify([b.zeit, b.fahrzeug, b.adresse, b.kennung, Object.entries(b.bloecke).sort()]);
const pruefsumme = (b) => sha256(new TextEncoder().encode(vorlage(b)));
export const backupOk = async (b) => { try { return !!b && b.sha === (await pruefsumme(b)); } catch { return false; } };

export async function leseCodierung(elm, d) {
  const fehler = pruefeDefinition(d);
  if (fehler.length) throw new Error(fehler[0]);
  const ident = await identifiziere(elm, d.adresse);
  if (!passt(d, d.adresse, ident)) throw new Error("Definition gehört nicht zu diesem Steuergerät");
  const bloecke = {};
  for (const b of d.bloecke) {
    const a = await leseBlock(elm, d.adresse, b.did), z = await leseBlock(elm, d.adresse, b.did);
    if (!gleich(a, z)) throw new Error("Zwei Lesevorgänge liefern verschiedene Daten");
    if (a.length !== b.laenge) throw new Error("Blocklänge weicht von der Definition ab");
    bloecke[b.did] = a;
  }
  return { ident, bloecke };
}
export const werte = (d, bloecke) => Object.fromEntries(d.funktionen.map((x) => [x.name, leseWert(x, bloecke[x.did])]));

export function vergleiche(d, bloecke, auswahl) {
  const neu = Object.fromEntries(Object.entries(bloecke).map(([k, v]) => [k, Uint8Array.from(v)])), liste = [];
  for (const [n, wert] of Object.entries(auswahl)) {
    const x = d.funktionen.find((f) => f.name === n);
    if (!x) throw new Error(`${n} ist nicht definiert`);
    const alt = leseWert(x, bloecke[x.did]);
    if (alt.wert === wert) continue;
    neu[x.did] = setzeWert(x, neu[x.did], wert);
    liste.push({ name: n, von: alt.wert ?? alt.roh, nach: wert, did: x.did, byte: x.byte });
  }
  return { neu, liste };
}
export function byteUnterschiede(a, b) {
  const r = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) r.push({ byte: i, von: a[i], nach: b[i] });
  return r;
}
export async function sichere(speicher, { adresse, kennung, bloecke, fahrzeug, anlass, simulation }) {
  const b = { id: crypto.randomUUID(), zeit: new Date().toISOString(), fahrzeug: fahrzeug ?? null, adresse, kennung, anlass, simulation, bloecke: Object.fromEntries(Object.entries(bloecke).map(([k, v]) => [k, hex(v)])) };
  b.sha = await pruefsumme(b);
  speicher.lege("backups", b);
  const z = speicher.liste("backups").find((x) => x.id === b.id);
  if (!speicher.dauerhaft && !simulation) throw new Error("Backup kann auf diesem Gerät nicht dauerhaft gespeichert werden");
  if (!(await backupOk(z))) throw new Error("Backup ließ sich nicht zurücklesen");
  return b;
}

// Welche Bedingungen fehlen noch? Echte Hardware scheitert immer an der letzten Zeile.
export function freigabe({ elm, d, ident, volt }) {
  return [
    ["Definition geprüft", !pruefeDefinition(d).length],
    ["Steuergerät passt exakt zur Definition", passt(d, d.adresse, ident)],
    [`Spannung zwischen ${SPANNUNG_MIN.toLocaleString("de")} und ${SPANNUNG_MAX.toLocaleString("de")} V`, spannungOk(volt)],
    ["Schreiben für diese Verbindung freigegeben", elm.simulation && d.simulation === true],
  ].map(([text, ok]) => ({ text, ok }));
}

async function uebertrage({ elm, d, basis, ziel, speicher, fahrzeug, anlass, aenderungen, beiSchritt = () => {} }) {
  const eintrag = { id: crypto.randomUUID(), zeit: new Date().toISOString(), adresse: d.adresse, anlass, aenderungen, simulation: elm.simulation, ergebnis: "abgebrochen" };
  let begonnen = false, ist;
  const schreibe = async (did, daten) => {
    const volt = await elm.spannung();
    if (!spannungOk(volt)) throw new Error(`Spannung ${volt.toLocaleString("de")} V ist außerhalb der Grenze`);
    begonnen = true;
    const a = await elm.anfrage(d.adresse, [0x2e, did >> 8, did & 255, ...daten], 5000);
    if (a[1] !== did >> 8 || a[2] !== (did & 255)) throw new Error("Schreiben nicht bestätigt");
  };
  try {
    beiSchritt("Kompatibilität und Spannung prüfen");
    ist = await leseCodierung(elm, d);
    const fehlt = freigabe({ elm, d, ident: ist.ident, volt: await elm.spannung() }).find((p) => !p.ok);
    if (fehlt) throw new Error(`Nicht erfüllt: ${fehlt.text}`);
    for (const b of d.bloecke) {
      if (!gleich(ist.bloecke[b.did], basis[b.did])) throw new Error("Steuergerät wurde inzwischen geändert. Bitte neu lesen");
      if (ziel[b.did].length !== b.laenge) throw new Error("Zielblock hat die falsche Länge");
    }
    beiSchritt("Backup anlegen");
    eintrag.backup = (await sichere(speicher, { adresse: d.adresse, kennung: ist.ident.kennung, bloecke: ist.bloecke, fahrzeug, anlass: "Automatisch vor dem Schreiben", simulation: elm.simulation })).id;
    for (const b of d.bloecke) {
      if (gleich(ist.bloecke[b.did], ziel[b.did])) continue;
      beiSchritt(`Block ${adr(b.did, 4)} schreiben`);
      await schreibe(b.did, ziel[b.did]);
    }
    beiSchritt("Erneut auslesen und vergleichen");
    const nach = await leseCodierung(elm, d);
    for (const b of d.bloecke) if (!gleich(nach.bloecke[b.did], ziel[b.did])) throw new Error("Gegenlesen zeigt andere Daten");
    eintrag.ergebnis = "verifiziert";
    return { eintrag, bloecke: nach.bloecke };
  } catch (e) {
    eintrag.fehler = e.message;
    if (begonnen) {
      beiSchritt("Fehler: Ausgangszustand wiederherstellen");
      try {
        for (const b of d.bloecke) if (!gleich(await leseBlock(elm, d.adresse, b.did), ist.bloecke[b.did])) await schreibe(b.did, ist.bloecke[b.did]);
        const nach = await leseCodierung(elm, d);
        if (d.bloecke.some((b) => !gleich(nach.bloecke[b.did], ist.bloecke[b.did]))) throw new Error("Daten weichen ab");
        eintrag.ergebnis = "zurückgesetzt";
      } catch (r) { eintrag.ergebnis = "Wiederherstellung offen"; eintrag.fehler += `. Zurücksetzen fehlgeschlagen: ${r.message}`; }
    }
    throw Object.assign(new Error(eintrag.fehler), { eintrag });
  } finally { speicher.lege("verlauf", eintrag); }
}

export function codiere({ elm, d, basis, auswahl, ...rest }) {
  const { neu, liste } = vergleiche(d, basis, auswahl);
  if (!liste.length) return Promise.reject(new Error("Keine Änderung ausgewählt"));
  return uebertrage({ elm, d, basis, ziel: neu, aenderungen: liste, anlass: "Codierung", ...rest });
}
export async function stelleWiederHer({ elm, d, backup, ...rest }) {
  if (!(await backupOk(backup))) throw new Error("Backup ist beschädigt");
  if (backup.adresse !== d.adresse || backup.kennung.toUpperCase() !== d.kennung.toUpperCase()) throw new Error("Backup gehört zu einem anderen Steuergerät");
  const { bloecke: basis } = await leseCodierung(elm, d);
  if (rest.fahrzeug && backup.fahrzeug && rest.fahrzeug !== backup.fahrzeug) throw new Error("Backup gehört zu einem anderen Fahrzeug");
  const ziel = Object.fromEntries(d.bloecke.map((b) => { if (!backup.bloecke[b.did]) throw new Error("Backup ist unvollständig"); return [b.did, bytes(backup.bloecke[b.did])]; }));
  const vor = werte(d, basis), nach = werte(d, ziel);
  const aenderungen = d.funktionen.filter((x) => vor[x.name].roh !== nach[x.name].roh).map((x) => ({ name: x.name, von: vor[x.name].wert ?? vor[x.name].roh, nach: nach[x.name].wert ?? nach[x.name].roh, did: x.did, byte: x.byte }));
  if (d.bloecke.every((b) => gleich(basis[b.did], ziel[b.did]))) throw new Error("Steuergerät entspricht schon diesem Backup");
  return uebertrage({ elm, d, basis, ziel, aenderungen, anlass: "Wiederherstellung", ...rest });
}
