// Flashen gibt es in dieser App nicht. Diese Datei sagt nur, was dafür belegt sein müsste.
// Es gibt hier absichtlich keinen Programmier-, Lösch- oder Übertragungsbefehl.
export function bedingungen({ original = false, zustand = null } = {}) {
  return [
    ["Originalsoftware gesichert", original, original ? "Datei liegt unversehrt vor" : "Unter „ECU-Dateien“ ablegen"],
    ["Fahrzeugzustand in Ordnung", zustand === true, zustand === null ? "Noch nicht geprüft" : zustand ? "Alle Punkte gut" : "Es gibt offene Punkte"],
    ["Verifizierte Flash-Hardware", false, "UniCarScan ist als Flash-Gerät nicht belegt"],
    ["Geprüfte Tuning-Datei für genau dieses Auto", false, "Keine Freigabe durch einen Prüfer hinterlegt"],
    ["Erprobtes Wiederherstellungsverfahren", false, "Kein belegtes Verfahren vorhanden"],
    ["Dokumentiertes Flash-Protokoll", false, "Keine verifizierte Quelle vorhanden"],
  ].map(([titel, ok, text]) => ({ titel, ok, text }));
}
export const flashErlaubt = () => false;
