# CarControl

Codierung, Diagnose und Tuning-Rechner für BMW E9x mit UniCarScan-Adapter. Läuft im Browser, ohne Installation und ohne Server.

```bash
cd carcontrol
npm test                    # Node, keine Abhängigkeiten
python3 -m http.server      # dann http://localhost:8000
```

## Was geht, was nicht

| | Simulator | Echtes Auto |
|---|---|---|
| Steuergeräte, Fehler, Zustand und Messwerte lesen, startet nach dem Verbinden von selbst | ja | ja, **noch nie am Auto getestet** |
| Codierdaten lesen | ja | roh, mit deinen SP-Daten auch gedeutet. Kennung der Blöcke ist abgeleitet, nicht bestätigt |
| Codieren, Backup zurückschreiben | ja | gesperrt |
| Motorsteuerung flashen | nein | nein, kein Befehl vorhanden |

Echtes Auto: D-CAN ab März 2007. Der Browser braucht Web Bluetooth (Chrome und Edge auf Android oder Computer, Bluefy auf dem iPhone, **nicht Safari**).

## Sicherungen

- `kern/elm.js`, `nurLesen`: Auf echten Verbindungen gehen nur die Dienste 1A, 18 02, 22 sowie OBD 01 und 03 durch. Alles andere wird abgelehnt, bevor es den Adapter erreicht.
- `kern/codierung.js`: lesen (zweimal), Kennung vergleichen, Spannung prüfen, Backup mit Prüfsumme, schreiben, gegenlesen. Bei einem Fehler geht es zurück auf den alten Stand.
- Die Spannungsgrenzen (12,5 bis 15,0 V) sind eigene Vorsichtswerte, keine BMW-Vorgabe.
- `tuning/`: Profile sind ein Rechenmodell. Kennfelder kommen nur aus Dateien des Nutzers, und es wird nie eine veränderte ECU-Datei gespeichert.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `daten/` | E9x-Datenbank mit Quelle und Status je Eintrag, Aufzeichnung eines E90 |
| `kern/` | Adapter, ELM-Sprache, ISO-TP, Codierung, Debugger, Simulator |
| `import/` | PRG, GRP, FSW_PSW, NETTODAT, SP-Daten |
| `tuning/` | Rechenmodell, XDF, Dateivergleich, Live-Werte |
| `ui/` | Oberfläche |

Quellen, Lücken und Lizenzen: [QUELLEN.md](QUELLEN.md). Lizenz: GPL-3.0, siehe [LICENSE](LICENSE).
