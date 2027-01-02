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

## Vom Nutzer genannte Webseiten, gelesen am 2. Januar 2027

| Quelle | Was sie belegt | Was sie nicht enthält |
|---|---|---|
| [WGSoft, UCSI-2100](https://www.wgsoft.de/unicarscan-ucsi-2100) | Protokolle (D-CAN, KWP2000, UDS), 255 Byte, ELM327-Befehle, iPhone ohne Kopplung | Bluetooth-UUIDs. Die Entwicklerdokumentation gibt es auf Anfrage |
| [NCS Dummy 0.6.10, Handbuch](https://revtor.be/ncsdummy/ncsdummy.pdf), 48 Seiten | Aufbau von FSW_PSW und NETTODAT, Adresse, Maske, Felder der Moduldatei, Jobnamen | Byte für Byte Aufbau der .Cxx-Datei, Lage beim E9x |
| [BimmerCode, E90](https://bimmercode.app/de/fahrzeuge/e90/) | Welche Funktion es mit welcher Modulvariante gibt. Viele Kennungen der Seite gleichen den BMW-Namen | Adressen, Blöcke, Bitlage |
| [OBDTester, E90](https://obdtester.com/bimcom-eculist/bmw/3/2006_e90_e91_e92_e93) | Welche Steuergeräte es über D-CAN gibt | Adressen, Parameter |

Aus der BimmerCode-Liste (171 Einträge) stehen hier nur Namen, die auch in den TRC-Dateien vorkommen. Die ganze Liste zu übernehmen wäre eine Kopie einer fremden Datenbank. Titel und Texte sind selbst geschrieben.

## Offene Lücken

- Werksdaten 316d E90 (N47, 85 kW bei 4000, 260 Nm bei 1750 bis 2500): aus übereinstimmenden Suchauszügen (BMW-Pressedaten, Wikipedia, angurten.de). Die BMW-Seite war nicht abrufbar.
- Lage der Codierfunktionen (Block, Stelle, Maske) am E9x: in keiner gelesenen Quelle. Sie kommt aus eigenen SP-Daten.
- Dass die Blocknummer beim E9x zugleich die Kennung für Dienst 22 ist: abgeleitet, am Auto zu prüfen.
- Ob UCSI-2000 und UCSI-2100 beide den BLE-Kanal FFF0 nutzen: Der Quellcode nennt nur „WgSoft“.
- Moduldateien (.Cxx, SWT): nur mit nachgebauten Daten nach den Zahlen des Handbuchs getestet. Was nicht passt, lässt der Leser weg.
- AT.000, CVT.000, SGFAM, IPO: werden erkannt, aber nicht ausgewertet.
- Versorgung: Das NCS-Handbuch empfiehlt für längere Sitzungen ein Netzteil mit 13,8 V. Die Grenzen der App (12,5 bis 15,0 V) sind eigene Werte.

## Protokolle

- **D-CAN**: 11 Bit, 500 kbit/s. Anfrage auf 0x6F1, erstes Byte ist die Zieladresse. Antwort auf 0x600 + Adresse. Lange Nachrichten nach ISO-TP, Dienste nach KWP2000.
- **BMW-FAST** (nur beschrieben, nicht eingebaut): Kopf 0x80 + Länge, Ziel, Absender 0xF1, bei Länge 0 ein eigenes Längenbyte, Daten, Prüfsumme = Summe aller Bytes modulo 256.
- **Warten**: Ablehnung 0x78 heißt „Antwort folgt“, die App wartet dann weiter. 0x21 heißt „beschäftigt“.
