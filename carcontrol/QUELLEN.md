# Quellen

Jeder Datenbankeintrag in `daten/e9x.js` nennt Quelle und Status (belegt, sekundär, unverifiziert).

## Gelesen

| Quelle | Stand | Lizenz | Benutzt für |
|---|---|---|---|
| [ediabaslib](https://github.com/uholeschak/ediabaslib) | Commit a10840e | GPL-3.0 | ELM-Ablauf, D-CAN, BLE-Kanal, PRG-Aufbau, Aufzeichnungen E90 und E61 |
| [BimmerDaten](https://github.com/zer02dev/BimmerDaten) | Commit 2353567 | GPL-3.0, © 2025 Filip Dzitko | `import/spdaten.js`, übertragen und geändert |
| [BMW_coding](https://github.com/dzid26/BMW_coding) | Commit 4cd6b8e | **keine** | Nur Namen und Werte als Fakten, keine Dateien übernommen |
| [Release-Seite BimmerDaten](https://github.com/zer02dev/BimmerDaten/releases) | v1.4.1 | | Windows-Programm, nichts Neues zum Datenformat |
| [Release-Seite ediabaslib](https://github.com/uholeschak/ediabaslib/releases) | 20260607, erste Seite | | Programmpakete. UniCarScan und D-CAN werden dort nicht eigens erwähnt |

Weitere Listen stehen in der App unter Daten, Quellen. Schrift der Ziffern: Share, OFL, siehe `anzeige-LIZENZ.txt`.

## Nicht erreichbar

Die Netzsperre der Entwicklungsumgebung hat diese Seiten blockiert. Aus ihnen stammt **keine** Angabe: wgsoft.de, revtor.be (NCS-Dummy-Handbuch), bimmercode.app, obdtester.com.

## Offene Lücken

- Lage der Codierfunktionen (Block, Byte, Maske) am E9x: in keiner gelesenen Quelle. Sie muss aus eigenen SP-Daten kommen.
- Blöcke 0x3000 und 0x3005: nur am E61 aufgezeichnet.
- Ob UCSI-2000 und UCSI-2100 beide den BLE-Kanal FFF0 nutzen: Der Quellcode nennt nur „WgSoft“.
- SP-Daten (.Cxx, SWT): Leser nach BimmerDaten, nur mit nachgebauten Daten getestet.
- NETTODAT, SGFAM, IPO: werden erkannt, aber nicht gedeutet.

## Protokolle

- **D-CAN**: 11 Bit, 500 kbit/s. Anfrage auf 0x6F1, erstes Byte ist die Zieladresse. Antwort auf 0x600 + Adresse. Lange Nachrichten nach ISO-TP, Dienste nach KWP2000.
- **BMW-FAST** (nur beschrieben, nicht eingebaut): Kopf 0x80 + Länge, Ziel, Absender 0xF1, bei Länge 0 ein eigenes Längenbyte, Daten, Prüfsumme = Summe aller Bytes modulo 256.
- **Warten**: Ablehnung 0x78 heißt „Antwort folgt“, die App wartet dann weiter. 0x21 heißt „beschäftigt“.
