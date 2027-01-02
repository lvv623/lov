// Nimmt Dateien an, die der Nutzer rechtmäßig besitzt. Alles bleibt auf dem Gerät.
import { sha256, hex } from "../kern/hex.js";
import { lesePrg } from "./prg.js";
import { leseTrc } from "./trc.js";
import { leseSwt, leseCxx, leseNettodat } from "./spdaten.js";
import { pruefeDefinition } from "../kern/definition.js";

const modulName = (basis) => /(?:^|-)([A-Z0-9_]+)\.(C[0-9A-F]{2})/.exec(basis)?.slice(1, 3).join(".") ?? null;
export async function importiere(name, puffer) {
  const b = new Uint8Array(puffer), endung = (/\.([^.]+)$/.exec(name)?.[1] ?? "").toUpperCase(), basis = name.split(/[\\/]/).pop().toUpperCase();
  const r = { id: crypto.randomUUID(), name, groesse: b.length, sha: await sha256(b), art: "unbekannt", status: "unverifiziert", hinweis: "" };
  try {
    if (!b.length) throw new Error("Datei ist leer");
    if (endung === "PRG" || endung === "GRP") {
      r.daten = lesePrg(b); r.art = endung; r.status = "belegt";
      r.hinweis = "Nur gelesen. Jobs werden nicht ausgeführt.";
    } else if (basis.includes("NETTODAT")) {
      r.art = "NETTODAT"; r.daten = leseNettodat(new TextDecoder("windows-1252").decode(b)); r.modul = modulName(basis); r.status = "belegt";
      r.hinweis = `Abbild des Codierspeichers, ${r.daten.speicher.size} Byte.${r.daten.unklar.length ? ` ${r.daten.unklar.length} Zeilen sind unklar.` : ""}`;
    } else if (endung === "TRC" || endung === "MAN") {
      r.daten = leseTrc(new TextDecoder("windows-1252").decode(b)); r.art = "FSW_PSW"; r.status = "belegt"; r.modul = modulName(basis);
      r.hinweis = "Lesbare Codierung. Zeigt Werte, aber keine Bitlage.";
    } else if (endung === "JSON") {
      const d = JSON.parse(new TextDecoder().decode(b)), f = pruefeDefinition(d);
      if (f.length) throw new Error(f.slice(0, 3).join(". "));
      if (d.simulation) throw new Error("Simulator-Definition gehört nicht in den Import");
      r.art = "Definition"; r.daten = d; r.hinweis = "Aufbau gültig. Die Herkunft hast du selbst angegeben.";
    } else if (/^SWT(FSW|PSW).*\.DAT$/.test(basis)) {
      r.daten = leseSwt(b); r.art = basis.slice(0, 6); r.status = "sekundär"; r.hinweis = "Wörterbuch der Namen.";
      if (!Object.keys(r.daten).length) throw new Error("Keine Namen gefunden");
    } else if (/^C[0-9A-F]{2}$/.test(endung)) {
      r.daten = leseCxx(b); r.art = "Modul"; r.modul = basis; r.status = "sekundär"; r.hinweis = "Lage der Funktionen nach BimmerDaten und NCS-Dummy-Handbuch. Nur Anzeige, keine Schreibfreigabe.";
      if (!r.daten.length) throw new Error("Keine Funktionen gefunden");
    } else if (["DAT", "ASC", "IPO", "PFL"].includes(endung)) {
      r.art = "SP-Daten"; r.hinweis = "Erkannt und gesichert, aber nicht ausgewertet. Der Binäraufbau ist in keiner zugänglichen Quelle belegt."; r.roh = hex(b.slice(0, 256), " ");
    } else throw new Error("Dateityp wird nicht unterstützt");
  } catch (e) { r.fehler = e.message; }
  return r;
}
