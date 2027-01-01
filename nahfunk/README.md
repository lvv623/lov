# Nahfunk

TETRA-Detektor für den Raspberry Pi mit Handy-App im Browser. Er misst, auf welchen Kanälen zwischen 380 und 385 MHz Funkgeräte senden und wie stark sie ankommen. Er hört nichts mit, entschlüsselt nichts und speichert keine Funkdaten.

Die Bauanleitung steht in der App unter „Aufbau“.

## Ausprobieren ohne Hardware

```bash
pip install numpy
python3 nahfunk.py --empfaenger simulation   # http://localhost:8080
python3 -m unittest discover -s tests
```

`web/index.html` direkt geöffnet zeigt eine reine Demo.

## Empfänger

| Empfänger | Bereich |
|---|---|
| Airspy Mini | 380 bis 385 MHz |
| 1 RTL-SDR | 380 bis 382,5 MHz |
| 2 RTL-SDR | 380 bis 385 MHz |

Andere Empfänger wie SDRplay werden nicht unterstützt.

## Einstellungen

`/etc/nahfunk.json`, danach `sudo systemctl restart nahfunk`. Alle Werte stehen in `STANDARD` in `nahfunk.py`. Am wichtigsten ist die Verstärkung:

```json
{ "empfaenger": "auto", "airspy_verstaerkung": 14, "rtlsdr_verstaerkung": 30 }
```

Zeigt die App „übersteuert“, den Wert senken. Kommt auch neben einem sendenden Funkgerät nichts an, den Wert erhöhen.

Meldungen ansehen: `journalctl -u nahfunk -f`

## Grenzen

- Mit echter Hardware noch nicht getestet, nur mit simulierten TETRA-Signalen.
- dB ist die Stärke über dem Rauschen, keine Entfernung.
- Erkannt werden alle TETRA-Geräte im Band: Polizei, Feuerwehr, Rettungsdienst, THW.
- Im Auto kann § 23 Abs. 1c StVO gelten.
