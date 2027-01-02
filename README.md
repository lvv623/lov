# Reels mit Remotion

| Komposition | Inhalt |
|---|---|
| `Reel` | Anpassbare Vorlage mit Szenen, Voiceover und Untertiteln |
| `` |  |
| `Manni` | 3D-Comedy im Retro-Look |
| `Herne` | „Herne – die dunkle Akte“, echte Fälle mit Karten und Clay-Figuren |
| `Russland` | „Russland und seine Tiere“, Rot-Schwarz-Karten mit laufenden 3D-Tieren |
| `Tatort` | „Tatort Deutschland“, sechs Kriminalfälle mit flachen Papierfiguren, Schuss und Zeitlupe |
| `Kinshasa` | „Kinshasa 1974“, dramatisierte 3D-Rekonstruktion des Boxkampfs Ali gegen Foreman |
| `FuenfUhr` | Animiertes Lyrics-Video zu „5 A.M.“ mit Neon-Figuren, auf Beats und Gesang geschnitten |
| `Atemweg` | 3D-Musikvideo zu „Atemweg“: maskierte Figuren, Rauch, Regen, Schrift im Takt |
| `Zwei` | Serien-Edit „Two Faced“ im Querformat: gesprochener Anfang mit Elementkacheln, danach Schnitte auf den Schlag |
| `Touch` | Lyrics-Edit mit räumlicher Schrift und 3D-Gegenständen (Ball, Presse, Pistole, Waage, Schere …) |
| `Sera` | Lyrics-Video in Schwarz-Weiß: Wörter auf die Silbe, Wischer nach rechts, plötzliche Zooms |
| `Fliegen` | Lyrics-Edit aus einem Realfilm: freigestellte Figur, räumliche Halle, Schrift hinter der Figur |
| `AnimatedObjectDemo` | Alle 14 Einblendungen der Komponente `AnimatedObject` |
| `ClayTest` | Testbild aller Clay-Posen und Gegenstände |
| `BlackRed` | „Toxische Liebe“ im Stil black-red |

Vorlage für Instagram Reels: 1080 × 1920, 30 fps, H.264.

```bash
npm install
npm run dev      # Studio mit Vorschau öffnen
npm run render   # Video nach out/reel.mp4
npm run cover    # erstes Bild als Cover nach out/cover.png
npm run lint     # ESLint und TypeScript
```

## Ein Reel anpassen

Im Studio rechts unter „Props“ oder direkt in `src/Root.tsx` (`defaultProps`).

- **scenes**: Text, Zeile darüber, Hintergrund und Dauer pro Szene. Die Videolänge ergibt sich automatisch. `*Sternchen*` heben Wörter hervor.
- **media, voiceover, music, captions**: Datei in `public/` legen und nur den Dateinamen eintragen. Hintergrundvideos laufen stumm.
- **showSafeZone**: zeigt im Studio, was die Instagram-Oberfläche verdeckt. Wird nie mitgerendert.

## Mehrere Reels

Pro Reel eine JSON-Datei mit den Werten, die von den Standardwerten abweichen:

```bash
npx remotion render Reel out/mein-reel.mp4 --props=./mein-reel.json
```

## Voiceover mit ElevenLabs

`.env.example` nach `.env` kopieren und den API-Schlüssel eintragen (`.env` wird nicht von Git erfasst). Dann den Sprechertext in eine Datei schreiben:

```bash
npm run voiceover -- mein-text.txt
```

Das erzeugt `public/mein-text.mp3` und `public/mein-text.json`. Beide Namen bei `voiceover` und `captions` eintragen.

## Untertitel

JSON-Datei in `public/`, Zeiten in Millisekunden ab Videostart. Das Leerzeichen vor jedem Wort gehört dazu:

```json
[
  { "text": " Hallo", "startMs": 0, "endMs": 400, "timestampMs": null, "confidence": null },
  { "text": " zusammen", "startMs": 400, "endMs": 900, "timestampMs": null, "confidence": null }
]
```

## Lizenz

Remotion ist für Einzelpersonen und kleine Teams kostenlos, größere Firmen brauchen eine Lizenz: https://remotion.dev/license

## Juwelenraub-Video

Komposition `Juwelenraub`, rendern mit `npx remotion render Juwelenraub out/juwelenraub.mp4`.

**Fehlende Bilder:** Die Fotos in `public/heist/` stammen aus der Presse und sind aus rechtlichen Gründen nicht im Repository. Ohne sie lässt sich nur diese Komposition nicht rendern. Benötigt werden `mann.png`, `gericht.png`, `polizei.png`, `polizei2.png`, `haus.jpg`, `degen.png`, `stern.png`, `perlen.png`, `aigrette.png`, `mond.png` und `schleife.png`.

- `src/heist/scenes.tsx`: Szenen und Texte. `at(n)` ist der Moment, in dem die Stimme das n-te Wort aus `src/heist/words.json` spricht.
- `src/heist/fx.tsx`: Effekte (Silhouetten, Texteinschläge, Partikel, Klappziffern, Stempel, Kamera).
- `scripts/heist/sound.py`: erzeugt Musik und Soundeffekte.

## Manni-Video (3D-Comedy)

Komposition `Manni`, rendern mit `npx remotion render Manni out/manni.mp4`. Ohne Grafikkarte `--gl=swangle` anhängen.

- `src/manni/Manni.tsx`: Liste `SHOTS` mit Kamera, Pausen, Geräuschen und Szene pro Einstellung.
- `src/manni/people.tsx`: Figuren und Armhaltungen. `sets.tsx`: Kulissen und Lieferwagen. `tex.ts`: gemalte Texturen.
- `scripts/manni/voices.mjs`: Dialoge und Stimmen. Zeile ändern, die passende MP3 in `public/manni/` löschen und neu ausführen: `node --env-file=.env scripts/manni/voices.mjs`.
- `scripts/manni/sound.py`: Geräusche und Musik.

## Stil „black-red“

Komposition `BlackRed`, rendern mit `npx remotion render BlackRed out/toxische-liebe.mp4`. Die Stil-Vorlage steht in `.claude/skills/black-red/SKILL.md`. Öffnest du dieses Projekt mit Claude Code, reicht `/black-red` und dein Thema.

## Herne – die dunkle Akte

Komposition `Herne`, rendern mit `npx remotion render Herne out/herne.mp4`. Texte stehen in `scripts/herne/voices.mjs`, Musik und Herzschlag entstehen mit `python3 scripts/herne/sound.py`.

Kreisgrenzen: [deutschlandGeoJSON](https://github.com/isellsoap/deutschlandGeoJSON) (gemeinfrei).

## Russland und seine Tiere

Komposition `Russland`, rendern mit `npx remotion render Russland out/russland.mp4 --gl=swangle`. Alle Schnitte, Titel und Kamerafahrten stehen in `src/russland/shots.json`, die Texte in `scripts/russland/voices.mjs`. Karte: `node scripts/russland/map.mjs`, Musik: `python3 scripts/russland/sound.py`.

Flagge, Wappen und Porträt (`public/russland/bild-*`) sind Bilder Dritter und liegen nicht im Repository. `scripts/russland/bilder.py` erzeugt sie aus eigenen Bildern neu.

Wolf, Husky und Hirsch: Modelle von Quaternius (CC0). Karte: Natural Earth (gemeinfrei). Die übrigen Tiere sind in `src/russland/animals.tsx` selbst gebaut (`AnimalTest` zeigt alle).

## Tatort Deutschland

Komposition `Tatort`, rendern mit `npx remotion render Tatort out/tatort.mp4 --gl=swangle`. Schnitte, Titel und Akten stehen in `scripts/tatort/shots.py`, die Texte in `scripts/tatort/voices.mjs`, Musik und alle Geräusche erzeugt `python3 scripts/tatort/sound.py`. Neun Geräusche (Zellentür, Funk, Donner usw.) kommen über `scripts/tatort/geraeusche.mjs` von ElevenLabs. Nach Textänderungen in dieser Reihenfolge ausführen: Stimmen, Schnittliste, Ton.

Figuren (`src/tatort/puppet.tsx`) und Bühnen (`src/tatort/sets.tsx`) sind selbst gezeichnet, Licht-, Kamera- und Störeffekte stehen in `src/tatort/effects.tsx`, Titelanimationen in `src/tatort/text.tsx`. Das Video läuft mit 60 Bildern pro Sekunde. Es sind keine Fotos enthalten.

## Kinshasa 1974

Komposition `Kinshasa` (66 Sekunden, 60 Bilder pro Sekunde), rendern mit `npx remotion render Kinshasa out/kinshasa.mp4 --gl=swangle`. Es ist eine dramatisierte 3D-Rekonstruktion, kein Originalmaterial, und wird im Video auch so bezeichnet. Fotos sind nicht enthalten.

- `src/kinshasa/ablauf.ts`: Drehbuch mit Schnitten, Zeitlupen und Treffern. Bild und Ton lesen ihre Zeiten von hier.
- `src/kinshasa/figur.ts`: Boxer und Ringrichter (Skelett, Haut, Kleidung, Handschuhe, Stiefel), wiederverwendbar.
- `src/kinshasa/arena.ts`: Ring mit nachgebenden Seilen, Publikum, Scheinwerfer, Anzeigetafel, Glocke, Gürtel, 3D-Schrift, Schweiß.
- `src/kinshasa/buehne.ts` und `kamera.ts`: Regie, Kamerafahrten, Schärfentiefe, Unschärfe, Druckwellen, Filmkorn.
- `scripts/kinshasa/`: `voices.mjs` (Stimme), `geraeusche.mjs` (Geräusche), `zeiten.mjs` und danach `sound.py` (Tonspur), `bewegung.py` (Bewegungsdaten), `figuren/` (Körperformen), `schrift.py` (3D-Buchstaben).

Quellen: Körperformen aus MakeHuman (CC0). Bewegungen aus der CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, gefördert durch NSF EIA-0196217), BVH-Fassung von cgspeed. Stimme und neun Geräusche von ElevenLabs.

## 5 A.M. (Lyrics-Video)

Komposition `FuenfUhr` (42 Sekunden, 60 Bilder pro Sekunde), rendern mit `npx remotion render FuenfUhr out/fuenf-uhr.mp4`. Alles ist selbst auf eine Leinwand gezeichnet, es sind keine Bilder enthalten.

**Fehlende Dateien:** Lied und Liedtext gehören den Urhebern und liegen nicht im Repository. Benötigt werden `public/fuenf/song.mp3` und `public/fuenf/worte.json`:

1. `python3 scripts/fuenf/analyse.py lied.mp4 --start 8.07 --laenge 42` schneidet das Lied zu, misst Tempo, Beats, Bass und Lautstärke und schreibt `src/fuenf/zeitleiste.json`.
2. `python3 scripts/fuenf/worte.py scribe.json` macht aus einer Spracherkennung mit Wortzeiten (ElevenLabs Scribe) die Textzeilen.

- `src/fuenf/szenen.ts`: die sieben Szenen. `figur.ts`: Figuren mit Haltung, Blick und Laufzyklus. `dinge.ts`: Herz, Handy, Nachrichten, Uhr, Hologramme, Glasbruch, Fortschrittslinie.
- `src/fuenf/film.ts`: Übergänge, Kamera, Licht und Farbränder. `schrift.ts`: Textanimation. `malen.ts`: Grundlagen und Musiksteuerung.

## Atemweg (Musikvideo)

Komposition `Atemweg` (34 Sekunden, 60 Bilder pro Sekunde), rendern mit `npx remotion render Atemweg out/atemweg.mp4 --gl=swangle`. Lied, Liedtext mit Wortzeiten (`public/atemweg/worte.json`), Tonspur und die beiden Fotos (Auto, Pistole) sind fremdes Material und liegen nicht im Repository. Ohne sie läuft das Video nicht.

- `src/atemweg/regie.ts`: Drehbuch mit 22 Szenen, Kamera, Licht und Farbstimmung.
- `src/atemweg/mann.ts`: maskierte Figur mit Trainingsanzug, Kappe und Tasche; zieht am Joint, atmet, Röntgenblick.
- `src/atemweg/rauch.ts`: Rauch und Funken. `physik.ts`: Feder, Fall, Aufprall. `kino.ts`: Schärfentiefe, Bewegungsunschärfe, Spiegelungen, Störungen, Korn.
- `src/atemweg/schrift.ts`: Liedtext in den Stilen Block, Gotisch, Beton, Chrom, Zeitung und Rauch.
- `src/atemweg/dinge.ts`: Herz, Lunge, Geld, Steine, Wände, Autoinnenraum, Uhr, Diamant, Regen und Stadt.
- `src/atemweg/AnimatedObject.tsx`: wiederverwendbare Komponente für jedes Bild mit Alphakanal. 14 Einblendungen, Abgänge, Masse, Feder, Dämpfung, Kontur, Klang und Bass-Reaktion sind einstellbar:

```tsx
<AnimatedObject src="bild.png" variante="silhouetteFall" abgang="splitter" x={540} y={900} breite={800} masse={2} ein={1} aus={4} />
```

Skripte in `scripts/atemweg/`, in dieser Reihenfolge: `freistellen.py` (Fotos), `modelle.py` (3D-Formen), `analyse.py` (Takt), `geraeusche.mjs` (ElevenLabs), `sound.py` (Mischung). Körperformen aus MakeHuman (CC0), Gangbewegung aus der CMU Motion Capture Database.

## Zwei (Serien-Edit)

Komposition `Zwei` (28 Sekunden, 1920×1080, 60 Bilder pro Sekunde). Schnittplan in `scripts/zwei/plan.py`, Aufbereitung der Bilder in `scripts/zwei/bilder.py` (Reihenfolge: auszug, plan.py, hoch, maske, film), Ton in `scripts/zwei/ton.py`, Effekte in `src/zwei/regie.ts`, Schrift und Kacheln in `src/zwei/schrift.ts`. Serienbilder (`public/zwei/b` und `m`), Ton und Schriften (Anton, Playfair Display, Oswald; OFL) liegen nicht im Repository.

## Touch (Lyrics-Edit mit Gegenständen)

Komposition `Touch` (27 Sekunden, 60 Bilder pro Sekunde). Szenen in `src/touch/regie.ts`, Gegenstände in `src/touch/dinge.ts`, Wörter und Kamera in `public/touch/worte.json` (Aufbau wie bei `Sera`, dazu Reihen untereinander). `scripts/touch/vorbereiten.py` bereitet Schrift, Pistole, Modelle und Weltkarte auf. Lied, Liedtext und Pistolenfoto liegen nicht im Repository.

Modelle: Sonnenbrille von Eric Chadwick / Darmstadt Graphics Group (CC BY 4.0, Farben geändert), Kamera von Maximillan Kamps / UX3D (CC0), Küsten aus Natural Earth (gemeinfrei).

## Sera (Lyrics-Video in Schwarz-Weiß)

Komposition `Sera` (44 Sekunden, 60 Bilder pro Sekunde). `public/sera/worte.json` legt je Satz fest: `worte` (Text, Zeit im Lied), `kam` (Zeit, erstes und letztes Wort im Bild, `schnitt`/`wisch`/`ruck`, Breite) und `inv` (Wechsel zwischen Schwarz und Weiß). Lied und Liedtext sind fremdes Material und liegen nicht im Repository.

## Fliegen (Lyrics-Edit aus Realfilm)

Komposition `Fliegen` (24 Sekunden, 60 Bilder pro Sekunde), rendern mit `npx remotion render Fliegen out/fliegen.mp4 --gl=swangle`. Filmbilder, Lied, Liedtext (`public/fliegen/worte.json`) und Tonspur sind fremdes Material und liegen nicht im Repository. Ohne sie läuft das Video nicht.

- `src/fliegen/film.ts`: Figur mit Maske und eigenem Licht, Halle aus dem Film als Raum (Boden, Wand, Decke mit schaltbaren Leuchtfeldern), Bildschirmwand.
- `src/fliegen/regie.ts`: 14 Szenen, Kamera, Licht und Beat. `dinge.ts`: Vögel, Federn, Schachkönig. `feintext.ts`: ruhige, feine Schrift.
- Figureneffekte in `regie.ts` (Listen `KONTUR`, `BLITZ`, `AUGEN`, `VERZERRT`, `GEIST` mit Zeit und Stärke): Leuchtkontur, Silhouettenblitz, Augenlicht, Verzerrung auf dem Bass, nachziehende Kopien.
- Weitere Listen dort: `ROENTGEN`, `BALKEN`, `FOTO` (Kamerablitze), `POLIZEI` (Blaulicht). Der Laserpointer liegt in `laser.ts`, Datamosh kommt aus vorberechneten Bildern (`MOSH` in `film.ts`).
- Knochenmodelle fürs Röntgenbild: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP.
- Kino, Rauch und große Schrift kommen aus `src/atemweg/`.

Skripte in `scripts/fliegen/`: `bilder.py maske` (Freistellen mit Robust Video Matting), `hochrechnen.py` (Real-ESRGAN), `bilder.py bilder` (60 fps, Maske, Hintergrund ohne Figur), `zeichen.py` (eingebranntes Logo), `schulter.py` (Feinschliff der Maske), `augen.py` (Augen verfolgen), `knochen.py` (Röntgenbilder), `mosh.py` (Datamosh), `analyse.py` (Takt), `sound.py` (sechs leise Akzente unter dem Lied).

## Musso (Lyrics-Edit aus dem Musikvideo, Stil „Fliegen“)

`src/musso/`, Komposition `Musso`, 1080×1920, 60 fps, 28,8 s mit Abspann. Quermaterial mit vielen Einstellungen wird hochkant um die Figur geführt.

1. `scripts/musso/aufbereiten.py auszug|maske|rahmen|hoch` – Szenen ausschneiden, Figur freistellen, Ausschnitt führen, hochrechnen
2. `scripts/musso/plan.py` – Schnittplan auf den Bass (`src/musso/plan.json`)
3. `scripts/musso/film.py` – 60 fps und Datamosh-Übergänge
4. `scripts/musso/ton.py` – Song plus wenige leise Akzente

`regie.ts` steuert Schrift hinter der Figur, Kontur, Geisterbilder, Silhouetten, Röntgen, Polizeilicht, Kamerablitze, Laser und Balken; `dinge.ts` enthält Herz, Münzen, Scheine und Steine. Film, Lied und Liedtext liegen nicht im Repository (`public/musso/`).

Querformat: Komposition `MussoQuer` (1920×1080). `scripts/musso/quer.py` berechnet den 16:9-Ausschnitt, `QUER=1 film.py` setzt die hochgerechnete Mitte in die volle Bildbreite.

## Blau (Lyrics-Edit in der Stimmung des Musikvideos)

`src/blau/`, Komposition `Blau`, 1920×1080, 60 fps, 41,9 s. Eigene Lichtstimmung je Szene (Blau, Wasser, Rot, Gewächshaus …), Schrift hinter der Figur, Gegenstände zum Text (Telefon, Uhr, Kalender, Herz, Funken, Glasbruch).

`scripts/blau/`: `aufbereiten.py auszug|maske|hoch` → `plan.py` → `film.py` → `ton.py`. Film, Lied und Liedtext liegen nicht im Repository (`public/blau/`).

## Unter (Dark Underground Street Edit)

Komposition `Unter`, 1920x1080, 60 fps, 24,5 s. Jede der 40 Einstellungen hat in `src/unter/regie.ts` (`FX_`) ihre eigenen Effekte, Schnitte und Tempo-Verläufe stehen in `scripts/unter/plan.py`.

1. `scripts/unter/aufbereiten.py auszug|alt|maske|hoch` bereitet die Szenen vor
2. `scripts/unter/plan.py` schreibt den Schnittplan (Augenpositionen kommen aus `augen.json`)
3. `scripts/unter/film.py` erzeugt die 60-fps-Bilder, `scripts/unter/ton.py` den Ton

Aufnahmen, Lied und Liedtext liegen in `public/unter/` und sind nicht im Repository.

## Planet (Lyrics-Edit im Stil von „Musso“ und „Fliegen“)

Komposition `Planet`, 1080x1920, 60 fps, 27,6 s. Eine durchgehende Aufnahme, Schnitte entstehen durch Kamerasprünge im Takt (`KAM` in `src/planet/regie.ts`).

1. `scripts/planet/aufbereiten.py sauber|maske|hoch` bereitet die Aufnahme vor
2. `scripts/planet/dinge.py` stellt die Gegenstände frei (Rose, Blütenblätter, Glasherz, Seidentuch) und berechnet den Planeten
3. `scripts/planet/film.py` erzeugt die 60-fps-Bilder, `scripts/planet/ton.py` den Ton

Aufnahme, Lied, Liedtext und Gegenstände liegen in `public/planet/` und sind nicht im Repository.

## Studio (Lyrics-Edit im Stil von „Fliegen“)

Komposition `Studio`, 1080x1920, 60 fps, 28,4 s, rendern mit `--gl=swangle`. Eine durchgehende Aufnahme aus dem Tonstudio; Schnitte entstehen durch Kamerasprünge im Takt, die Leuchtröhren an der Decke werden im Shader geschaltet und gefärbt.

1. `scripts/studio/aufbereiten.py sauber|maske` – Logo ausblenden, alle Personen freistellen
2. `scripts/studio/person.py merkmale|verfolgen` – Hauptperson mit Segment Anything (ONNX aus den rembg-Releases) verfolgen
3. `scripts/studio/rahmen.py trennen|weg|hoch` – andere Personen abziehen, Ausschnitt führen, hochrechnen
4. `scripts/studio/film.py` – 60 fps, `scripts/studio/ton.py` – Lied plus wenige leise Akzente

`regie.ts` enthält Kamera (`KAM`), Licht und Effekte (Kontur, Silhouetten, Nebel, Spiegelbruch, Tempo-Streifen, Brillenglut), `dinge.ts` Sportwagen, Studiomikrofon, Scheine und Münzen. Wagenmodell: „Car Concept“, © 2024 Darmstadt Graphics Group GmbH (Eric Chadwick), CC BY 4.0, Lack und Lichter geändert. Aufnahme, Lied, Liedtext und Modell liegen in `public/studio/` und sind nicht im Repository.

## Zuhause

Gezeichnetes Lyrics-Edit (1440×1080, 60 fps, 15,85 s): Text Wort für Wort, dazu eine Zeitleiste mit Symbolen und sieben Szenen, die sich als Kreis öffnen. Komplett in Canvas gezeichnet.

- `src/zuhause/figur.ts` Figuren und Herz, `src/zuhause/regie.ts` Szenen, Leiste, Text, `src/zuhause/symbole.json` Symbole (Lucide, ISC-Lizenz)
- Nicht im Repository: `public/zuhause/mix.mp3` (Lied) und `public/zuhause/worte.json` (`[{bis, z: [[{w, t, s, f}]]}]`: Wort, Startzeit, Symbol, Farbe)

## Batzen (Lyrics-Edit im Stil von „Musso“, Querformat)

`src/batzen/`, Komposition `Batzen`, 1920×1080, 60 fps, 23,4 s.

1. `scripts/batzen/aufbereiten.py auszug|maske|hoch` – Clips trennen, Figur freistellen, hochrechnen
2. `scripts/batzen/plan.py` – Schnittplan auf den Bass mit Bildausschnitt je Einstellung (`src/batzen/plan.json`)
3. `scripts/batzen/film.py` – 60 fps und Datamosh-Übergänge

Zum Text: Tankanzeige, Münzen, Herz, Scheine, Röntgenblitz, durchgestrichene Wörter. Clips, Lied und Liedtext liegen in `public/batzen/` und sind nicht im Repository.

## Maybach (Lyrics-Edit im Stil von „Musso“, Hochformat)

`src/maybach/`, Komposition `Maybach`, 1080×1920, 60 fps, 12,4 s. Durchgehende Aufnahme, lippensynchron; Schnitte entstehen durch Kamerasprünge im Takt.

1. `scripts/maybach/aufbereiten.py auszug|maske|hoch` – Einblendung entfernen, Figuren freistellen, hochrechnen
2. `scripts/maybach/plan.py` – Kamerasprünge (`src/maybach/plan.json`)
3. `scripts/maybach/film.py` – 60 fps und Datamosh-Übergänge

Der Piepton im Lied morst SOS: `PIEP` in `regie.ts` steuert Morsezeichen und Notlicht. Aufnahme, Lied und Liedtext liegen in `public/maybach/` und sind nicht im Repository.

## Italien (Lyrics-Edit einer Fahrt, Querformat)

`src/italien/`, Komposition `Italien`, 1920×1080, 60 fps, 23,1 s. Stil von „Musso“, aber jede Zeile hat eine eigene Farbe und einen eigenen Effekt (Polaroids, Wasser, Fensterscheibe, Uhr, Schilder, Strecke, Jahreszeiten).

1. `scripts/italien/aufbereiten.py auszug|maske|hoch` – Clips ausschneiden, Figur oder Himmel trennen, hochrechnen
2. `scripts/italien/plan.py <Ordner>` – Schnittplan und Helligkeit je Szene (`src/italien/plan.json`)
3. `scripts/italien/film.py` – 60 fps und Datamosh-Übergänge

`FARBE` in `regie.ts` steuert die Farben je Szene, `dinge.ts` enthält die 3D-Gegenstände. Video, Lied, Standbilder und Liedtext liegen in `public/italien/` und sind nicht im Repository.

## Vektor (Lyrics-Edit auf weißem Grund, 4:3)

`src/vektor/`, Komposition `Vektor`, 1440×1080, 60 fps, 27 s. Bänder, Ranken, Punktraster, Sterne und Boxen werden im Code gezeichnet (`werkzeug.ts`), `szenen.ts` enthält eine Szene je Textzeile.

1. `scripts/vektor/aufbereiten.py` – Personen freistellen und in schwarze Schattenfiguren umwandeln
2. `scripts/vektor/ausschnitte.py` – Auto, Schuh, Schild und Skyline ausschneiden und auf vier Farbstufen reduzieren

Figuren, Ausschnitte, Lied und Liedtext (`worte.json`) liegen in `public/vektor/` und sind nicht im Repository.

## Nachtblau (Clip-Edit ohne Text, Querformat)

`src/nachtblau/`, Komposition `Nachtblau`, 1920×1080, 60 fps, 27 s. 39 Schnitte auf 145 BPM, dazwischen blaue Tontrennung; Übergänge stehen in `ART`, Bassschläge in `BASS` (`regie.ts`).

1. `scripts/nachtblau/aufbereiten.py auszug|hoch` – Clips ausschneiden und hochrechnen
2. `scripts/nachtblau/plan.py <Ordner>` – Schnittliste (`src/nachtblau/plan.json`)
3. `scripts/nachtblau/film.py` – Zwischenbilder auf 60 fps

Clips und Lied liegen in `public/nachtblau/` und sind nicht im Repository.

## Südstern (Lyrics-Collage, Querformat)

`src/suedstern/`, Komposition `Suedstern`, 1920×1080, 60 fps, 12,5 s. Eine ruhige Szene je Textstelle (`szenen.ts`); Wörter stehen teils hinter den Personen, Gegenstände kommen aus 3D-Modellen.

1. `scripts/suedstern/plan.py` – Szenenliste (`src/suedstern/plan.json`)
2. `scripts/suedstern/aufbereiten.py auszug|maske|hoch` – Clips ausschneiden, Personen oder Horizont trennen, hochrechnen
3. `scripts/suedstern/film.py` – Zwischenbilder auf 60 fps und freigestellte Figuren
4. `scripts/suedstern/modelle.mjs` – 3D-Modelle als Bildfolgen

Modelle: Schuh (Shopify, CC BY 4.0), Uhr (nach „Chronograph Watch Mudmaster“ von graphiccompressor, CC BY 4.0), Brille, Flasche und Radio (Khronos glTF Sample Assets), Pferd und Auto (Beispiele von three.js).

Clips, Lied und Liedtext liegen in `public/suedstern/` und sind nicht im Repository.

`Suedstern4K` ist dieselbe Komposition in 3840×2160: Schrift, Figuren und Gegenstände werden in voller Auflösung gezeichnet, die Clips vorher vergrößert (`modelle.mjs … - 2` liefert die Gegenstände in doppelter Dichte).

## Anruf (Lyrics-Edit auf einem 3D-Telefon, Hochformat)

`src/anruf/`, Komposition `Anruf`, 1080×1920, 60 fps, 49,8 s. Jede Textstelle läuft als eigene App auf einem schwebenden Telefon; alles wird im Code gezeichnet.

- `handy.ts` – 3D-Modell des Telefons (three.js)
- `figuren.ts` – Kritzelfiguren mit Posen und Gesichtsausdrücken
- `schirm.ts`, `apps.ts` – Bausteine und die 17 App-Bildschirme
- `regie.ts` – Haltung, Farben und Wechselart je App, Bassschläge

Rendern mit `--gl=swangle`. Lied und Liedtext (`worte.json`) liegen in `public/anruf/` und sind nicht im Repository.

## Wechselhaft (Lyrics-Edit als iPhone-Bildschirm, Hochformat)

`src/wechselhaft/`, Komposition `Wechselhaft`, 1080×1920, 60 fps, 21,6 s. Jede Liedzeile wird zu einer App, die Apps gehen ohne Schnitt ineinander über.

- `bau.tsx` – Federn, Symbole, Statusleiste, Liedzeilen, Bildfolgen, Tastatur
- `apps.tsx` – die App-Szenen (Musik, Health, Aktien, Wallet, Familie, Karten, Fotogalerie, Wetter, Film, Startbildschirm, Wecker, Nachrichten, Sprachnachricht, Sperrbildschirm)
- `icons.tsx` – App-Symbole im iOS-Stil, `zeichen.ts` – Bedienzeichen aus framework7-icons (MIT)
- `Wechselhaft.tsx` – Ablauf und 3D-Übergänge (App-Umschalter, Würfel, Klappen, Tiefe), `takt.ts` – Bassschläge, Stimmverlauf und Akkustand
- `scripts/wechselhaft/dinge.js` + `dinge.mjs` – rechnet Herz, Lautsprecher, Erde, Stadtkarte, Wecker und Schloss mit three.js als Bildfolgen; braucht einen Ordner `tex/` mit Texturen aus den three.js-Beispielen (`royal_esplanade_1k.hdr`, `earth_*_4096.jpg`, `brick_*.jpg`)
- `scripts/wechselhaft/fotos.py` – Galeriebilder aus freien Panoramen
- `scripts/wechselhaft/ton.py` – Lied zuschneiden und leise Geräusche

Lied, Liedtext (`worte.json`) und Bildfolgen liegen in `public/wechselhaft/` und sind nicht im Repository.

## Freier Fall (zwei Lyrics-Edits aus einem Clip, Querformat)

`src/freierfall/`, 60 fps. Beide Edits nutzen dieselbe Hochkant-Aufnahme und dasselbe Lied, jedes Bild wird in einem Shader-Durchgang gezeichnet.

- `FreierFallA` (1920×1280, 21,7 s) – Aufnahme als Doppelbild, Wörter als Negativ darin, Halbton-Wellen auf dem Takt, Mosaikwechsel, freigestellte Person vor Fassade und CDs
- `FreierFallB` (1920×1080, 24,1 s) – rote Wortfläche, breite Aufnahme mit gezogener Schrift, Orange/Schwarz mit Umriss, Spiegelbild, dunkelblauer Schluss
- `glas.tsx` – WebGL-Fläche, Schriftsatz und gemeinsame Shaderteile
- `belichtung.tsx` – echte Bewegungsunschärfe für `FreierFallB`: jedes Bild wird aus bis zu 15 Zeitpunkten innerhalb der Verschlusszeit linear gemischt. Die Kamerastöße stehen in `STOSS`

Vorbereitung in `scripts/freierfall/` (Reihenfolge): `aufbereiten.py sauber`, `aufbereiten.py maske`, `flicken.py` (Linien des Gebäudes hinter dem Logo durchziehen), `aufbereiten.py hoch`, `breit.py` (aus dem Kameraschwenk ein breites Gebäudebild ohne Personen zusammensetzen), `bilder.py spur|breit|bilder`, `kacheln.py` (Fassade und CDs), `ton.sh` (Tonspuren).

Nur für `FreierFallB`: `finger.py` macht die Masken an Händen und Fingern genau (zuerst allein für Bild 580, das als Vorlage dient, dann für alle; danach `bilder.py bilder` noch einmal), `zwischen.py` rechnet aus 24 Bildern/s echte 60 (`f60/`, `m60/`). Das Modell `rife.onnx` ist RIFE 4.18 aus `rife_v4.18.7z` (GitHub `AmusementClub/vs-mlrt`, Release `external-models`).

Rendern mit `--gl=swangle`. Aufnahme, Lied und Liedtext (`worte.json`) liegen in `public/freierfall/` und sind nicht im Repository.

## Doppelbild-Edits (drei Clips im Stil von Freier Fall 1, 3:2)

`src/doppel/`, 1920×1280, 60 fps: `DoppelEins` (15,1 s), `DoppelZwei` (18 s), `DoppelDrei` (26,7 s), `DoppelVier` (28,1 s, mit eingeblendeten Gegenständen). Auf jeden Schlag zoomt das Bild sanft heran und vibriert leicht, alles mit echter Bewegungsunschärfe (`src/freierfall/belichtung.tsx`, `takt.ts`).

- `plan.json` – je Clip Tempo, Schnitte und welcher Teil der Aufnahme wann läuft
- `szenen.ts` – Farben, Ausschnitt und Hintergrund je Szene
- `Doppel.tsx` – der Edit selbst

Vorbereitung in `scripts/doppel/`: `aufbereiten.py sauber|maske` (Logo entfernen, Personen freistellen), `kacheln.py` (Nachtlichter, Champagnerperlen, Tarnstoff), `mischen.py` (dunkle Ärmel in Clip 2), `zwischen.py` (60 echte Bilder/s nach `plan.json`), `kopfsauber.py` (Reste vom Hintergrund am Kopf), `kopf.py` (Lage des Kopfes), `ton.sh`.

Gegenstände für `DoppelVier`: `sachen.py` rechnet Chromstern, Blaulicht, Sanduhr, Soldat, Richterhammer und Grabstein mit Kerze per Pfadverfolgung (Mitsuba 3, entrauscht mit OIDN) als freigestellte WebP-Folgen; `figur.py` bringt die Soldatenfigur (`Soldier.glb` aus den three.js-Beispielen) in Haltung bis zum Gruß und liefert ihre Texturen (in Oliv umgefärbt). Die Lichter je Gegenstand (`STIMMUNG`) passen zum Bild dahinter. Lage, Zeitpunkt und Größe stehen als `ding` in `szenen.ts`.

Effekte in `DoppelVier` (je Szene in `szenen.ts`): `frost` friert die Person ein, schneidet sie aus und legt eine weiße Kontur darum (zurzeit in keiner Szene benutzt); `wisch` sind Wischblenden mit gerichteter Unschärfe; `maske` lässt die Person der vorigen Szene durchs Bild laufen und deckt die neue auf (braucht `vorher.png`, das letzte Bild davor); `zitter` sind einzelne Stöße (RGB, Stottern, Zoom, Glitch, nur Hintergrund, Nachbeben); `polizei` lässt blaues Licht im Takt hinter der Person über den Hintergrund streifen. Bässe und Hi-Hats (`bass.json`, `hats.json`) rütteln das Bild leicht mit.

### Satz-Edits mit Kamerafahrt (`DoppelFuenf` 40,7 s, `DoppelSechs` 34 s)

`DoppelSatz.tsx` baut im gleichen Doppelbild-Stil ganze Sätze Wort für Wort auf:

- *Camera Text Tracking* – `kamera.ts` setzt jeden Satz als Schriftblock (`setze`) und fährt die Kamera gedämpft von Wort zu Wort (`fahrt`), am Ende zurück auf den ganzen Satz. Das Bild dahinter zieht ein Stück mit.
- *Word-by-Word Shake* – jedes Wort schlägt zu groß ein und zittert kurz nach (`einschlag`), mit echter Bewegungsunschärfe.
- *Progressive Text Build* – frühere Wörter bleiben stehen und weichen dem neuen Wort kurz aus (`stoss`).
- *Punch Zoom* – betonte Wörter (`g: 1`) reißen das ganze Bild kurz heran, auf einem Basstreffer stärker; Stellen ohne Text zoomen auf den Bass.
- Wirkungen je Wort (3. Wert in `satz.json`): `welle`, `tropf`, `zitter`, `leer`, `foto` (Blitzlicht), `riss` (reißt mit dem Herz auf), `druck` (die Krone drückt das Wort zusammen).

Einstellungen je Satz (Farben, Ausschnitte, Übergang) stehen in `satzszenen.ts`. Zeitstempel einer Bildschirmaufnahme gehen über `zeiten: true` in `plan.json` und `zeiten.json` im Arbeitsordner an `zwischen.py` und `kopf.py`; `sprung` in `plan.json` setzt den Takt nach einem Schnitt in der Musik neu an. Gegenstände dazu in `sachen.py`: `mikro`, `krone`, `herz`, `wuerfel`.

`DoppelSieben` (26,3 s) und `DoppelAcht` (64 s) nutzen dieselbe Komponente, wahlweise mit vollem Songtext oder weniger Text: `einzel: true` in `satz.json` zeigt je Zeile nur ein Wort, das das ganze Doppelbild füllt; volle Sätze kommen nur ab und zu, manche Szenen haben keinen Text. Weitere Wirkungen: `tipp` (Buchstabe für Buchstabe), `zahl` (zählt hoch), `sinkt`. `folge` in `plan.json` ordnet Stellen der Aufnahme um oder zeigt sie in Zeitlupe, `sicht.py` misst die Bildausschnitte je Einstellung. Ohne `einzel` baut sich der ganze Satz auf; `vorn: true` hält kleine Zeilen dabei vor der freigestellten Person, damit jedes Wort lesbar bleibt. Gegenstände: `flugzeug`, `eiffel`, `rose`, `parfum`, `diamant`, `fussball`.

Aufnahmen, Lieder und Texte (`worte.json`, `satz.json`) liegen in `public/doppel/` und sind nicht im Repository.

## Edit-Studio (App)
`app/` ist eine Seite, die Edits direkt im Browser rechnet: Clips und Musik wählen, einen von sieben Stilen aussuchen, Songtext heraushören lassen oder einfügen, MP4 speichern. Gerechnet wird auf dem Gerät. Nur beim Heraushören geht der Ton an ElevenLabs, mit einem Schlüssel, den man in der App eingibt und der auf dem Gerät bleibt.

- `js/stile.js` Farben, Schriften und Shader je Stil, `js/plan.js` Ablauf aus Text, Takt und Schnitten, `js/motor.js` zeichnet ein Bild zu einer Zeit
- `js/quelle.js` Clips, schwarze Ränder, Freistellung, `js/ton.js` Takterkennung, `js/hoeren.js` Songtext heraushören und in Zeilen teilen, `js/export.js` MP4, `js/app.js` Oberfläche
- `dinge/` eigene 3D-Gegenstände als Bildbögen

Als Handy-App liegt eine Kopie samt Bibliotheken im Ordner `studio/` des Zweigs `claude/fervent-ride-do045k`, aus dem GitHub Pages die Webseite baut: <https://lvv623.github.io/lov/studio/>. Nach Änderungen an `lib/`, `dinge/` oder `schriften/` die Zahl in `sw.js` erhöhen.

Start: `scripts/app-lib.sh` holt die Bibliotheken, danach `python3 -m http.server -d app`.

## CarControl

Eigenständige Web-App in [`carcontrol/`](carcontrol/README.md): BMW E9x lesen, im Simulator codieren, Tuning durchrechnen. Dieser Ordner steht unter GPL-3.0.
