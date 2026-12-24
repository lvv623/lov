---
name: black-red
description: Erstellt ein Reel im Stil "black-red" (weiße 3D-Männchen, Schwarz und Rot, Dissolve, Herzschlag-Puls, Adrenalin, tiefe Erzählstimme). Nutzen, wenn jemand "black-red" sagt oder ein emotionales, psychologisches Video in diesem Stil möchte.
---

# Stil "black-red"

Vorlage ist die Komposition `BlackRed` ("Toxische Liebe") in `src/blackred/`. Für ein neues Thema diese Bausteine wiederverwenden, das alte Video dabei nicht überschreiben: `src/blackred/` und `scripts/blackred/` unter neuem Namen kopieren, Pfade anpassen und eine neue Komposition in `src/Root.tsx` eintragen.

## Aussehen
- 1080 × 1920, 30 fps, 60 bis 90 Sekunden. Nur Schwarz, Weiß/Hellgrau und Rot (#ff1526).
- Gesichtslose weiße Männchen mit Kugelkopf und kleiner Nase, matt wie Ton. Gegenspieler sind schwarz und glänzend.
- Schwarzer Raum, weißes Licht von vorn, rotes Gegenlicht. Rote Gegenstände (Herz, Handy, Hand) tragen die Aussage.
- Jede Szene ist EINE klare Metapher: Kette, Marionette, Ranken, zerreißendes Herz, Schattenfiguren, Bilderrahmen.

## Figuren und Bausteine
- Für neue Videos immer die Clay-Figuren nehmen: `ClayFigure`, `ClayObject3D` und `ClayReveal` aus `src/blackred/clay-props.tsx`. Regeln dazu stehen im Skill `clay-3d`. Neue Posen dort in `CLAY_POSES` ergänzen (zum Beispiel `walking`, `handsup`).
- Für Fakten- und True-Crime-Videos ist `src/herne/` die beste Vorlage: Kartenzoom mit echten Grenzen und Ortsnadel (`Map.tsx`), Computer, Fernseher, Zelle, Fahndungsradar und Zähler (`scenes.tsx`, `Herne.tsx`). Eine Szene kann mehrere Einstellungen haben (`SHOTS`), Titel wechseln mit den Wörtern (`TITLES`).

## Echte Fälle
- Jeden Fakt vorher mit mindestens einer verlässlichen Quelle prüfen. Widersprechen sich Zahlen, die vorsichtige Formulierung wählen.
- Täter und Opfer nicht mit Namen nennen, wenn sie keine Personen der Zeitgeschichte sind. Taten nur andeuten, Kinder nie als Figur zeigen.
- Gedenkthemen (NS-Zeit, Unglücke) ruhig halten: kein Wackeln, kein Blitz, kein Ticken.

## Effekte
- **Dissolve:** Jede Szene löst sich in glühende Fetzen auf und setzt sich so zusammen (`Dissolve` in `world.tsx`).
- **Pulse:** Bild, Licht und EKG-Linie schlagen mit dem Herzschlag (`pulse()` in `timing.ts`).
- **Adrenalin:** Der Puls steigt von 58 auf 138, dazu mehr Wackeln, Tunnelblick und Ticken. In der letzten Szene beruhigt sich alles.

## Text und Stimme
- Szene 1 ist eine Frage, die den Zuschauer direkt anspricht. Dann nummerierte Punkte: Zahl, Begriff, ein bis zwei kurze Sätze in Du-Form. Am Ende Hoffnung statt Angst.
- Psychologische Aussagen vorsichtig formulieren ("kann", nicht "macht") und nur belegbare Fakten nennen. Bei belastenden Themen am Ende eine Hilfsnummer zeigen und vorher prüfen.
- Titel in großen Buchstaben, ein Wort rot, im Takt der Stimme. Darunter Untertitel, das gesprochene Wort ist rot.
- Stimme: ElevenLabs "Brian", Modell `eleven_v3`.

## Ablauf
1. Texte in `voices.mjs` ändern, dann `node --env-file=.env scripts/blackred/voices.mjs`. Der Schlüssel steht nur in `.env`.
2. `python3 scripts/blackred/sound.py` erzeugt Musik, Herzschlag und `beats.json` passend zur Länge.
3. Szenen in `scenes.tsx` und `TITLES` in `BlackRed.tsx` anpassen (gleiche Anzahl wie Texte).
4. Von jeder Szene ein Standbild prüfen: Titel verdeckt keinen Kopf, kein Text ist abgeschnitten.
5. `npx remotion render BlackRed out/video.mp4 --crf=20` (ohne Grafikkarte zusätzlich `--gl=swangle`).
