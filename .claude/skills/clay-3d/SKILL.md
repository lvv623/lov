---
name: clay-3d
description: Erstellt echte animierte matte 3D-Clay-Figuren und symbolische Gegenstände für psychologische Reels. Automatisch bei BlackRed, toxischer Liebe, Liebe, Trennung, Emotionen oder gesichtslosen 3D-Männchen verwenden.
---

# Clay-3D – Stil für Remotion
Nutze `src/blackred/clay-props.tsx` als wiederverwendbare Modellbibliothek. Verwende die vorhandenen Remotion-/Three.js-Dateien im Projekt; keine gerenderten Stockfotos und keine 2D-Bildershow.

## Look
- Mattes Porzellan/Ton in Weiß oder Hellgrau, großer runder Kopf, keine Augen oder Mund, kleine Nase. Runde menschliche Körper, dickere Arme/Beine, weiche Übergänge, definierte Hände/Füße. Gefühle werden durch Pose und Silhouette vermittelt.
- Rot (#b91823) nur für das symbolische Objekt. Dunkelgrau für Schattenfigur oder Requisit. Keine grellen Neonflächen, Chrom, Glasherzen, übermäßigen Glanz oder Texturen.
- Weißes Studio mit weichen Bodenschatten für neutrale Szenen, schwarzes Studio mit dezentem rotem Gegenlicht für BlackRed. Objekt klar erkennbar, auch vor der Einblendung.
- Echte Geometrie in Three.js: weiche Formen, klare Perspektive, räumliche Tiefe, Kamera leicht seitlich und auf Augenhöhe oder leicht erhöht.

## Modell-Bibliothek
- `ClayFigure`: standing, sad, holding, reaching, kneeling. Pose über `to` und `progress` fließend verändern, `breathe={t}` für subtile Atmung.
- `ClayObject3D`: heart, broken-heart, chain, lock, key, phone, hourglass, rose, stool, message, frame. `p` Position, `r` Rotation in Radiant, `s` Größe; `progress` z.B. für Herzbruch/Schloss. `beat` für Puls des Herzens.
- `ClayReveal`: animierter Dissolve/Einblendung an festem Ort, vom Schwarz über rote Lichtkante bis zum vollständigen Objekt. 0 unsichtbar, 1 vollständig.
- `ClayStudio`: weiche Studiobeleuchtung. `dark={false}` für weißes Studio. Nicht zusätzlich zu Stage verwenden; entweder ClayStudio oder vorhandene Stage.

## Bewegungen passend zur Stimme
- Figuren reagieren mit Schulterabsenken, Kopf senken, Greifen, Knien, Aufstehen, Drehung oder Atmung; Position und Körperhaltung müssen zu den Objekten passen.
- Zeige genau die Metapher des gesprochenen Satzes: Herz bricht in zwei Hälften, Kette zwischen zwei Figuren, Schloss für Abhängigkeit, Schlüssel für Loslassen, Uhr für Warten, Handy für ausbleibende Nachricht.
- Beispiel: graue Figur sitzt auf einem runden Hocker, Hände auf Knien, Kopf gesenkt. Rotes mattes Herz seitlich am Hocker. Beim Wort „verletzt“ wird ein zunächst dunkles Herz am selben Ort sichtbar; anschließend splittern die beiden Hälften auseinander, danach schwebende Partikel.
- Kontinuität der Figur durch alle Szenen, kein unnötiger Wechsel der Proportionen. Nur ein Hauptobjekt je Einstellung, wenige Partikel, keine visuellen Ablenkungen.
- Verwende Remotion-Fortschritt / Wortzeitpunkte, nicht Echtzeit oder Math.random. Kamera langsam zoomen, schwenken oder rotieren. Keine hektische Bewegung ohne inhaltlichen Grund.

## Beispiel
```tsx
<ClayStudio dark>
  <ClayObject3D kind="stool" p={[0,0,-0.05]} />
  <ClayFigure pose="sad" p={[0,0,0]} breathe={t}/>
  <group position={[-.55,.37,.25]} rotation={[0,.25,.18]}>
    <ClayReveal progress={reveal}>
      <ClayObject3D kind="broken-heart" progress={breakAmount} s={.72}/>
    </ClayReveal>
  </group>
</ClayStudio>
```

## Einbindung
Bestehende Kompositionen nicht ungefragt überschreiben. Für ein neues Reel die passende BlackRed-Komposition kopieren und die neuen Komponenten aus clay-props importieren. Ergänze im vorhandenen BlackRed-Skill einen Verweis auf diesen Skill. Rendere zuerst Standbilder für jede Einstellung, kontrolliere Pose, Schatten, Bildausschnitt, Animationsübergänge und Lesbarkeit, und erstelle dann das Video.

