// Strukturierte E9x-Datenbank. Jeder Eintrag nennt Quelle(n) und Status.
// belegt        = im Quellcode, in einer Norm oder in der Aufzeichnung eines E90 nachgewiesen
// sekundär      = nur aus Listen, Händlerangaben oder Foren
// unverifiziert = nicht bestätigt, darf nirgends automatisch benutzt werden
import { AUFZEICHNUNG } from "./aufzeichnung.js";

const GH = "https://github.com/uholeschak/ediabaslib/blob/master/";
export const QUELLEN = {
  elm: ["ediabaslib, EdElmInterface.cs", GH + "EdiabasLib/EdiabasLib/EdElmInterface.cs", "gelesen"],
  obd: ["ediabaslib, EdInterfaceObd.cs", GH + "EdiabasLib/EdiabasLib/EdInterfaceObd.cs", "gelesen"],
  ble: ["ediabaslib, BtLeGattSppAndroid.cs", GH + "EdiabasLib/EdiabasLib/BtLeGattSppAndroid.cs", "gelesen"],
  net: ["ediabaslib, EdiabasNet.cs", GH + "EdiabasLib/EdiabasLib/EdiabasNet.cs", "gelesen"],
  sim90: ["ediabaslib, Aufzeichnung eines E90", GH + "BmwDeepObd/Xml/E90/obd.sim", "gelesen"],
  sim61: ["ediabaslib, Aufzeichnung eines E61", GH + "BmwDeepObd/Xml/E61/obd.sim", "gelesen"],
  job: ["ediabaslib, DetectVehicleBmwBase.cs", GH + "EdiabasLib/BmwFileReader/DetectVehicleBmwBase.cs", "gelesen"],
  adapter: ["ediabaslib, AdapterTypes.md", GH + "docs/AdapterTypes.md", "gelesen"],
  kcan: ["BMW E90 KCAN Notes, Adressliste", "https://gist.github.com/MorGuux/1f4567374fc3075ececb2e7c5acdc342", "gelesen"],
  tool32: ["node-bmw-ref, e90-tool32-ids.csv", "https://github.com/kmalinich/node-bmw-ref/blob/master/canbus/e90-tool32-ids.csv", "gelesen"],
  kwp: ["ISO 14230-3 (KWP2000), Dienstnamen", "https://www.iso.org/standard/23921.html", "nicht gelesen"],
  anleitung: ["UniCarScan UCSI-2100, Bedienungsanleitung", "https://m.media-amazon.com/images/I/71eobt7pgsL.pdf", "nur Suchauszug"],
  haendler: ["diagnosetechnik.com, UCSI-2100", "https://diagnosetechnik.com/ucsi-2100", "nur Suchauszug"],
  trc: ["BMW_coding (dzid26), TRC-Dateien aus E89-Daten, Fahrzeug E82", "https://github.com/dzid26/BMW_coding", "gelesen"],
  bdaten: ["BimmerDaten, daten_parser.py (GPL-3.0)", "https://github.com/zer02dev/BimmerDaten/blob/main/daten_parser.py", "gelesen"],
  wgsoft: ["UniCarScan-Hersteller WGSoft", "https://www.wgsoft.de/unicarscan-ucsi-2100", "nicht erreichbar"],
  revtor: ["NCS Dummy, Handbuch", "https://revtor.be/ncsdummy/ncsdummy.pdf", "nicht erreichbar"],
  obdtester: ["OBDTester BimCOM, Steuergeräteliste E90", "https://obdtester.com/bimcom-eculist/bmw/3/2006_e90_e91_e92_e93", "nicht erreichbar"],
  bimmercode: ["BimmerCode, E90-Seite", "https://bimmercode.app/de/fahrzeuge/e90/", "nicht erreichbar"],
};

const S = (adresse, kurz, text) => {
  const a = AUFZEICHNUNG.some(([x]) => x === adresse);
  return { adresse, kurz, text, aufzeichnung: a, status: a ? "belegt" : "sekundär", quellen: [...(a ? ["sim90"] : []), "kcan", "tool32"] };
};
// "belegt" gilt für die Adresse. Die Namen stammen aus den beiden Listen.
export const STEUERGERAETE = [
  S(0x00, "KGM / JBE", "Karosserie-Gateway"), S(0x01, "ACSM", "Airbag und Crash-Sicherheit"), S(0x02, "SZL", "Schaltzentrum Lenksäule"),
  S(0x12, "DME / DDE", "Motorsteuerung"), S(0x16, "AFS", "Aktivlenkung"), S(0x17, "EKP", "Kraftstoffpumpe"), S(0x18, "EGS", "Getriebesteuerung"),
  S(0x20, "RDC", "Reifendruck-Kontrolle"), S(0x21, "ACC", "Aktive Geschwindigkeitsregelung"), S(0x24, "CVM", "Cabrio-Verdeck"), S(0x29, "DSC", "Stabilitätskontrolle"),
  S(0x36, "TEL", "Telefon"), S(0x37, "AMPT", "HiFi-Verstärker"), S(0x40, "CAS", "Zugang, Schlüssel, Verriegelung"), S(0x41, "DWA", "Diebstahlwarnanlage"),
  S(0x44, "SHD", "Schiebedach"), S(0x45, "RLS", "Regen-Licht-Sensor"), S(0x55, "ULF", "Freisprechen und Laden"), S(0x60, "KOMBI", "Kombiinstrument"),
  S(0x62, "Radio / MOST", "Radio und Gateway"), S(0x63, "Bildschirm", "iDrive-Rechner"), S(0x64, "PDC", "Einparkhilfe"), S(0x65, "SZM", "Schaltzentrum Mittelkonsole"),
  S(0x67, "CON", "iDrive-Controller"), S(0x6d, "SMFA", "Sitz Fahrer"), S(0x6e, "SMBF", "Sitz Beifahrer"), S(0x71, "AHM", "Anhänger"),
  S(0x72, "KBM / FRM", "Licht, Fenster, Spiegel"), S(0x73, "CID", "Zentrales Display"), S(0x78, "IHKA", "Klimaautomatik"),
  // In der Aufzeichnung antworten diese beiden, in den Adresslisten fehlen sie.
  { adresse: 0x30, kurz: "EPS", text: "Elektrische Lenkung, Zuordnung unbestätigt", aufzeichnung: true, status: "unverifiziert", quellen: ["sim90"] },
  { adresse: 0x56, kurz: "FZD", text: "Funktionszentrum Dach, Zuordnung unbestätigt", aufzeichnung: true, status: "unverifiziert", quellen: ["sim90"] },
].sort((a, b) => a.adresse - b.adresse);

const D = (telegramm, name, text, art, status, quellen) => ({ telegramm, name, text, art, status, quellen });
export const DIENSTE = [
  D("1A 80", "readEcuIdentification", "Teilenummer, Datum und Kennung", "lesen", "belegt", ["sim90", "kwp"]),
  D("1A 87", "readEcuIdentification", "Weitere Teilenummern", "lesen", "belegt", ["sim90", "kwp"]),
  D("1A 89", "readEcuIdentification", "Seriennummer, Deutung unbestätigt", "lesen", "belegt", ["sim90", "kwp"]),
  D("1A 90", "readEcuIdentification", "Letzte sieben Zeichen der Fahrgestellnummer", "lesen", "belegt", ["sim90", "kwp"]),
  D("18 02 FF FF", "readDiagnosticTroubleCodesByStatus", "Fehlerspeicher", "lesen", "belegt", ["sim90", "kwp"]),
  D("22 20 00", "readDataByCommonIdentifier", "Fehlerdetails, Aufbau unbekannt", "lesen", "belegt", ["sim90", "kwp"]),
  D("22 25 02", "readDataByCommonIdentifier", "Programmierstand als Text, Deutung unbestätigt", "lesen", "belegt", ["sim90", "kwp"]),
  D("22 3F 00 bis 07", "readDataByCommonIdentifier", "Nur CAS 0x40. Vermutlich Fahrzeugauftrag, Aufbau unbekannt", "lesen", "belegt", ["sim90", "kwp"]),
  D("22 30 00", "readDataByCommonIdentifier", "Vermuteter Codierblock. Nur am E61 gesehen (PDC)", "lesen", "unverifiziert", ["sim61"]),
  D("22 30 05", "readDataByCommonIdentifier", "Vermuteter Codierblock. Nur am E61 gesehen (CAS, DSC)", "lesen", "unverifiziert", ["sim61"]),
  D("2E 30 05", "writeDataByCommonIdentifier", "Schreiben. Nur am E61 gesehen (CAS). In der App gesperrt", "schreiben", "unverifiziert", ["sim61", "kwp"]),
];
const J = (gruppe, job, ergebnis, text) => ({ gruppe, job, ergebnis, text, status: "belegt", quellen: ["job"] });
// Job-Namen aus EDIABAS. Welche Telegramme ein Job sendet, steht nur in der PRG-Datei.
export const JOBS = [
  J("D_CAS", "STATUS_FAHRGESTELLNUMMER", "FGNUMMER", "Fahrgestellnummer lesen"), J("D_CAS", "C_FA_LESEN", "FAHRZEUGAUFTRAG", "Fahrzeugauftrag lesen"),
  J("D_KBM", "C_FA_LESEN", "FAHRZEUGAUFTRAG", "Fahrzeugauftrag lesen"), J("D_ZGM", "C_FG_LESEN", "FG_NR", "Fahrgestellnummer lesen"),
];

// Name und "gesehen" stehen wörtlich in einer TRC-Datei des Datensatzes E89, der E81 bis E93 abdeckt.
// Weitere Werte sind daraus abgeleitet. Bitlage (lage) fehlt: Sie muss aus eigenen SP-Daten kommen.
const AN = { nicht_aktiv: "Aus", aktiv: "An" };
const P = (name, adresse, kategorie, gesehen, titel, text, werte = AN) => ({ name, adresse, kategorie, gesehen, titel, text, werte, lage: null, status: "belegt", werteStatus: "abgeleitet", quellen: ["trc"] });
export const PARAMETER = [
  P("VERHALTEN_DRL_TFL_3R", 0x72, "licht", "drl_s", "Tagfahrlicht-Art", "Welche Lampen als Tagfahrlicht leuchten. Name gilt für FRM3.", { drl_s: "Standlichtringe", drl_h: "Fernlicht gedimmt" }),
  P("DRL_TFL_MIT_SL_1", 0x72, "licht", "aktiv", "Tagfahrlicht mit Standlicht", "Standlicht leuchtet zusammen mit dem Tagfahrlicht."),
  P("DRL_TFL_MIT_NSW", 0x72, "licht", "nicht_aktiv", "Tagfahrlicht mit Nebelscheinwerfern", "Nebelscheinwerfer als Tagfahrlicht. In Deutschland auf der Straße nicht erlaubt."),
  P("WELCOME_LIGHT_ACTIVE", 0x72, "licht", "aktiv", "Begrüßungslicht", "Licht geht beim Entriegeln kurz an."),
  P("HEIMLEUCHTEN_ENABLE", 0x72, "licht", "aktiv", "Heimleuchten", "Licht bleibt nach dem Aussteigen kurz an."),
  P("HEIMLEUCHTEN_FUNKSCHL", 0x72, "licht", "nicht_aktiv", "Heimleuchten über den Schlüssel", "Heimleuchten startet per Fernbedienung."),
  P("TIPP_BLK", 0x72, "licht", "nicht_aktiv", "Tippblinken", "Blinker kurz antippen blinkt mehrmals."),
  P("ASP_KOMFORT_EINKLAPP", 0x72, "komfort", "nicht_aktiv", "Spiegel mit dem Schlüssel einklappen", "Verriegeln-Taste halten klappt die Spiegel ein. Braucht auch das Komfortschließen."),
  P("ASP_BORDSTEIN_AUTOM", 0x72, "komfort", "aktiv", "Bordsteinautomatik", "Rechter Spiegel senkt sich im Rückwärtsgang."),
  P("ENABLE_GURTBRINGER_FA", 0x72, "komfort", "nicht_aktiv", "Gurtbringer Fahrer", "Der Arm in Coupé und Cabrio, der den Gurt anreicht. Die Gurtwarnung bleibt unberührt."),
  P("KOMFORTOEFFNUNG_FB", 0x40, "komfort", "aktiv", "Komfortöffnen per Schlüssel", "Entriegeln-Taste halten öffnet Fenster und Schiebedach."),
  P("KOMFORTSCHLIESSUNG_FB", 0x40, "komfort", "aktiv", "Komfortschließen per Schlüssel", "Verriegeln-Taste halten schließt Fenster und Schiebedach."),
  P("BC_DIGITAL_V", 0x60, "kombi", "aktiv", "Digitales Tempo im Bordcomputer", "Zusätzliche Seite im Bordcomputer."),
  P("M_TAG_SKALENBELEUCHTUNG", 0x60, "kombi", "aktiv", "Instrumente immer beleuchtet", "Skalen leuchten auch bei ausgeschaltetem Licht."),
  P("BC_LIMIT_ENABLE", 0x60, "kombi", "nicht_aktiv", "Tempolimit im Bordcomputer", "Seite für das Tempolimit, soweit aus dem Namen ableitbar."),
  P("VERRIEGELN_XKM/H_SENDER_1", 0x40, "zv", "aktiv", "Beim Losfahren verriegeln, Schlüssel 1", "Türen verriegeln ab einem bestimmten Tempo."),
  P("VERRIEGELN_XKM/H_SENDER_2", 0x40, "zv", "aktiv", "Beim Losfahren verriegeln, Schlüssel 2", "Türen verriegeln ab einem bestimmten Tempo."),
  P("QUITT_AKUST_VER", 0x60, "zv", "nicht_aktiv", "Ton beim Verriegeln", "Kurzer Ton als Bestätigung."),
  P("QUITT_OPT_VER", 0x60, "zv", "aktiv", "Blinken beim Verriegeln", "Blinker als Bestätigung."),
  P("GPS_UHR", 0x60, "fahrzeug", "nicht_aktiv", "Uhrzeit über GPS", "Uhr stellt sich selbst. Braucht ein passendes Navi."),
  P("KOMFORTSTART", 0x40, "fahrzeug", "aktiv", "Komfortstart", "Kurzer Druck genügt, der Anlasser läuft bis zum Start weiter."),
  P("KLASSE_BATTERIE", 0x40, "fahrzeug", "80ah_agm", "Batterietyp", "Nach einem Batteriewechsel wichtig. Andere Werte sind nicht belegt.", { "80ah_agm": "80 Ah AGM" }),
];
const M = (datei, adresse) => ({ modul: datei.split(".")[0], index: datei.split(".")[1], adresse, status: adresse === null ? "unverifiziert" : "sekundär", quellen: ["trc"] });
// Codierstände aus den Dateinamen der TRC-Sammlung. Die Zuordnung zur Adresse folgt dem Modulnamen.
export const CODIERSTAENDE = [
  M("JBBFE3R.C40", 0x00), M("MRS5CD.C22", 0x01), M("MEVD172.C03", 0x12), M("EKPM60_3.C13", 0x17), M("MK60_87.C0F", 0x29), M("AMP_TOP.C03", 0x37),
  M("CAS3.C09", 0x40), M("RLS_PL2.C08", 0x45), M("KMBI_PL2.C08", 0x60), M("FRM3_E89.C33", 0x72), M("IHXXPL2.C02", 0x78),
  M("FZD.C06", null), M("GWS_60.C0A", null), M("SMCDS_LI.C07", null), M("SMCDS_RE.C07", null),
];

const A = (merkmal, wert, status, quellen) => ({ merkmal, wert, status, quellen });
export const ADAPTER = [
  A("BLE-Dienst", "0000FFF0-0000-1000-8000-00805F9B34FB", "belegt", ["ble"]),
  A("BLE empfangen", "0000FFF1-0000-1000-8000-00805F9B34FB", "belegt", ["ble"]),
  A("BLE senden", "0000FFF2-0000-1000-8000-00805F9B34FB", "belegt", ["ble"]),
  A("UCSI-2000 nutzt denselben BLE-Kanal", "Der Quellcode nennt nur „WgSoft“, kein Modell", "unverifiziert", ["ble"]),
  A("Firmware unter 2.4", "Adapter zerlegt lange Nachrichten selbst (ATCEA)", "belegt", ["elm"]),
  A("BMW-Protokolle", "KWP2000, KWP2000*, D-CAN, UDS", "sekundär", ["haendler"]),
  A("Betriebsspannung", "9 bis 16 V", "sekundär", ["anleitung"]),
  A("Nachrichtenlänge", "bis 255 Byte", "sekundär", ["haendler"]),
  A("D-CAN", "BMW ab 3/2007, 11 Bit, 500 kbit/s", "belegt", ["adapter", "elm"]),
  A("Adressierung", "Anfrage 0x6F1 mit Zieladresse in Byte 0, Antwort 0x600 + Adresse", "belegt", ["elm"]),
];

const bcd = (h) => h.slice(8, 16).replace(/^0/, ""), dat = (h) => `${h.slice(34, 36)}.${h.slice(32, 34)}.${h.slice(28, 32)}`;
export const SOFTWARESTAENDE = AUFZEICHNUNG.map(([adresse, h]) => ({ adresse, teilenummer: bcd(h), datum: dat(h), kennung: h, status: "belegt", quellen: ["sim90"] }));
