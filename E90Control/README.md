# E90 CONTROL

Native iOS-App (Swift, SwiftUI) für einen BMW E90 316d LCI. Sie arbeitet nur mit iPhone-Sensoren und eigenen Eingaben, ohne OBD-Adapter und ohne Verbindung zum Fahrzeug.

## Voraussetzungen

| | |
|---|---|
| iPhone | iOS 17 oder neuer |
| Bauen | Mac mit Xcode 16 oder neuer |
| Signieren | Apple-ID. Kostenlos läuft die App 7 Tage, mit Apple Developer Program 1 Jahr |
| Externe Pakete | keine |

## Installation

### Mit Mac

1. Repository laden und `E90Control/E90Control.xcodeproj` in Xcode öffnen.
2. Target **E90Control** → *Signing & Capabilities* → eigenes Team wählen. Ist die Bundle-ID vergeben, `de.lvv623.e90control` in eine eigene ändern.
3. iPhone anschließen, am iPhone unter *Einstellungen → Datenschutz & Sicherheit → Entwicklermodus* einschalten.
4. iPhone als Ziel wählen und starten (⌘R).
5. Bei kostenloser Apple-ID am iPhone unter *Einstellungen → Allgemein → VPN & Geräteverwaltung* dem Zertifikat vertrauen.

### Ohne Mac

GitHub Actions baut bei jeder Änderung eine **unsignierte** IPA (Actions → E90 CONTROL → Artefakt `E90Control-unsigniert`). iOS installiert nur signierte Apps. Die IPA muss deshalb mit der eigenen Apple-ID signiert werden, zum Beispiel an einem Windows-PC mit Sideloadly oder AltStore. Das sind Programme Dritter. Allein mit dem iPhone geht es nicht.

## Tests

```bash
cd E90Control/E90Core && swift test          # Rechenlogik
cd E90Control && xcodebuild test -project E90Control.xcodeproj -scheme E90Control \
  -destination 'platform=iOS Simulator,name=iPhone 16 Pro' CODE_SIGNING_ALLOWED=NO
```

Der Workflow `.github/workflows/e90control.yml` führt beides aus, baut für echte iPhones und legt Bildschirmfotos aller Seiten ab.

## Aufbau

```
E90Core/       Rechenlogik ohne Oberfläche: Messungen, Motorgeräusch, Verbrauch, Wartung, Backup-Format
App/Models     SwiftData-Modelle
App/Services   GPS, Sensoren, Audio, Kamera, Videoexport, Backup, Tankpreise
App/Design     Farben, Carbon, Tachometer, Bausteine
App/Features   eine Mappe je Modul
```

Sensoren laufen nur, solange eine Seite oder Aufzeichnung sie angemeldet hat.

## Berechtigungen

| Berechtigung | Wofür | Ohne sie |
|---|---|---|
| Standort beim Verwenden, genau | Tacho, Messungen, Fahrten, Parkplatz | diese Module messen nicht |
| Standort immer | automatische Fahrterkennung | Fahrten von Hand starten |
| Bewegung & Fitness | Autofahrt erkennen, Barometer | Erkennung später, Höhe nur per GPS |
| Kamera | Dashcam, Fotos | Fotos aus der Mediathek |
| Mikrofon | Motoranalyse, Videoton (standardmäßig aus) | keine Motoranalyse |
| Fotos (nur hinzufügen) | Videoexport | Export über „Teilen“ |
| Mitteilungen | Wartung und TÜV | nur Anzeige in der App |

## Externer Schlüssel

Dieselpreise kommen von [Tankerkönig](https://creativecommons.tankerkoenig.de) und brauchen einen kostenlosen eigenen API-Schlüssel. Er wird in der App eingetragen und im Schlüsselbund gespeichert. Die API kennt keinen Premium-Diesel. Alles andere funktioniert ohne Schlüssel.

## So wird gerechnet

- **Beschleunigung:** iPhone-GPS liefert etwa einen Wert pro Sekunde. Dazwischen rekonstruiert der Beschleunigungssensor den Verlauf, korrigiert auf die GPS-Werte. Jedes Ergebnis zeigt seine Unsicherheit. Schlechtes GPS wird verworfen, mittleres als „Ungenau“ markiert. Als Rekord zählen nur gute Messungen ohne mehr als 2 % Gefälle.
- **Drehzahl:** geschätzt aus der Zündfrequenz eines Vierzylinder-Viertakters (Drehzahl = Frequenz × 30).
- **Auffällige Geräusche:** nur im Vergleich mit einer eigenen Referenz, ab 6 dB Unterschied, bei ähnlicher Drehzahl. Mögliche Ursachen sind allgemeine Hinweise, keine Diagnose.
- **Verbrauch:** nur zwischen zwei vollständigen Tankvorgängen.
- **Fahrstil:** Ereignisse je 100 km, Punktzahl = 100 · e^(−Ereignisse/60).

## Bekannte Einschränkungen

- **Dashcam im Hintergrund:** iOS erlaubt das nicht. Bei Sperre, Anruf oder App-Wechsel wird der Clip gesichert und die Aufnahme pausiert.
- **4K** mit Overlay erwärmt das iPhone stark. Die App warnt bei Hitze und ausgelassenen Bildern.
- **Automatische Fahrten:** iOS meldet eine Autofahrt verzögert, der Anfang kann fehlen.
- **Steigung, Reichweite, Drehzahl** sind Schätzungen.
- **GPS-Tacho im Video Studio** braucht Messdaten, also Clips aus der eigenen Dashcam.
- **Motion Blur** mischt vorherige Bilder ein und analysiert keine Bewegung.
- **Umfärben und Tieferlegen** sind Bildbearbeitung am Foto. Scheiben oder Kunststoff in ähnlicher Farbe können sich mitfärben.
- **Backups** sind nicht verschlüsselt.
- **Musik** muss als Datei vorliegen. Geschützte Apple-Music-Titel gehen nicht.

## Nur auf einem echten iPhone prüfbar

Der Simulator hat keine Kamera und keine Bewegungssensoren. Diese Punkte sind noch **nicht** auf einem Gerät getestet:

- [ ] GPS-Tacho und Messungen im Auto, Vergleich mit einem Referenzgerät
- [ ] Kalibrierung und Vorzeichen der G-Kraft in der Halterung
- [ ] Barometer und Steigung
- [ ] Motoraufnahme und Drehzahlschätzung am 316d, Vergleich mit dem Drehzahlmesser
- [ ] Dashcam: Auflösungen, Ausrichtung, Ton, Loop, Erschütterung, Anruf während der Aufnahme, Wärme
- [ ] Automatische Fahrterkennung bei gesperrtem iPhone, Akkuverbrauch
- [ ] Haptik, Mitteilungen, Freistellen des Fahrzeugs mit Vision

## Sicherheit

Beschleunigungs- und Bremsmessungen nur auf abgesperrtem Gelände. Das iPhone vor der Fahrt einrichten: Start, Messung und Ende laufen ohne Bedienung.

Die App ist ein privates Projekt ohne Verbindung zur BMW AG und enthält keine BMW-Logos.
