# Fahrt-Cockpit

GPS-Tacho fürs Handy: Tempowarner, Sportanzeigen, Karte, Fahrtenbuch und HUD. Reine Webseite ohne Build-Schritt, braucht wegen GPS eine https-Adresse.

Über GitHub Pages (Settings, Pages, Branch wählen, Ordner `/ (root)`): `https://lvv623.github.io/lov/cockpit/`

- Limit „Auto“ und feste Blitzer kommen von `overpass-api.de`, Kartenbilder von `tile.openstreetmap.org`.
- Blitzer werden absichtlich nur im Stand angezeigt (§ 23 Abs. 1c StVO).
- Leistung und Kurvenkraft sind aus GPS und Gewicht geschätzt.
- Fahrstil-Note: zählt harte Brems-, Gas- und Kurvenmanöver je 10 km und die Zeit über dem Limit, Ergebnis von 1,0 bis 6,0 ab 1 km.
- Fahrten, Tankbuch und Parkplatz liegen nur im Browserspeicher des Handys. Die Adresssuche im Notfall nutzt `nominatim.openstreetmap.org`.
- Bei jedem Update die Versionszahl in `sw.js` und `index.html` (`?v=`) erhöhen.
- Parkregeln (Parkscheibe, Höchstdauer, Gebühr) kommen aus OpenStreetMap. Erinnert wird über eine Kalenderdatei, weil eine Web-App im Hintergrund nicht laufen darf.
- Spritpreise: Tankerkönig, jeder Nutzer trägt seinen eigenen Schlüssel ein. Wetter: Open-Meteo, Warnungen werden aus der Vorhersage berechnet.
- Rangliste: Firebase (Anonymous Auth und Firestore) über REST. Projekt-ID und Web-API-Schlüssel in `verbindung.js`, Regeln aus `firestore.rules` einspielen. Die Punkte rechnet jedes Handy selbst aus, Schummeln ist also möglich.
