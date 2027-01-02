# STICKMAN: AFTERVERSE

2D-Multiplayer-Kampfspiel für Web, Android und iOS. Acht Kämpfer, Duelle, Teams, Jeder gegen jeden, Battle Royale, Turniere, Replays, Sprachchat und ein Map-Editor.

**Schnellstart** (Node.js 22 oder neuer):

```bash
cd afterverse
npm install
npm run build
npm start          # http://localhost:8787
```

Mehr braucht es nicht: Ohne Konfiguration nutzt der Server eine eingebaute Postgres-Datenbank (Ordner `.data/`) und eigene Gastkonten. Zum Ausprobieren des Online-Modus reichen zwei Browser – einer davon im privaten Fenster.

## Inhalt

- [Entwicklung](#entwicklung) · [Steuerung](#steuerung) · [Aufbau](#aufbau)
- [Supabase einrichten](#supabase-einrichten) · [Umgebungsvariablen](#umgebungsvariablen) · [Datenbankschema](#datenbankschema)
- [Deployment](#deployment) · [Android und iOS](#android-und-ios)
- [Tests](#tests) · [Grenzen](#grenzen)

## Entwicklung

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Server (8787) und Vite mit Hot Reload (5173) |
| `npm run build` / `npm start` | Produktionsbuild / Server, der die Web-App mit ausliefert |
| `npm run check` | Typprüfung und Unit-/Servertests |
| `npm run test:e2e` | Browsertests, siehe [Tests](#tests) |
| `npm run migrate -w server` | Datenbank nur aktualisieren (passiert sonst beim Serverstart) |

Aufs Handy im selben WLAN: `npm run dev` starten und `http://<IP des Rechners>:5173` öffnen. Das Mikrofon geben Browser nur über HTTPS oder `localhost` frei.

## Steuerung

| Aktion | Tastatur | Spieler 2 (lokal) | Gamepad |
| --- | --- | --- | --- |
| Laufen, Ducken | A D S | ← → ↓ | Stick / Steuerkreuz |
| Springen (2× in der Luft) | W | ↑ | A / ↑ |
| Schlag, Kick, Schwer | J, K, L | Num 1, 2, 3 | X, B, Y |
| Block (kurz vor dem Treffer: Parade) | Leertaste | Num 0 | LT |
| Dash, Griff | Shift, U | Num ,, 4 | RB, LB |
| Spezial, Ultimate | I, O | Num 5, 6 | RT, R3 |
| Menü, Chat | Esc, Enter | | Start |

Alle Tasten sind in den Einstellungen änderbar. Auf Touchgeräten erscheinen Stick und Tasten, deren Größe, Deckkraft und Seite einstellbar sind. Die Angriffsliste jedes Kämpfers steht im Pausemenü.

## Aufbau

```
shared/    Kampfsimulation, Spieldaten, Protokoll, Map-Prüfung (ohne Abhängigkeiten)
server/    Node.js + Socket.IO: Räume, Lobbys, Matchmaking, Turniere, Datenbank
client/    Phaser (Kampf), Three.js (Figurenvorschau), Oberfläche, android/ und ios/
supabase/  Migrationen
e2e/       Browsertests
```

**Eine Simulation für alles.** `shared/src/sim` rechnet den Kampf deterministisch mit 60 Schritten pro Sekunde. Dieselbe Funktion `step()` treibt lokale Kämpfe, den Server, die Vorhersage im Client, CPU-Gegner und Replays an. CPU-Gegner erzeugen nur Tasteneingaben und haben keine Sonderrechte.

**Netzwerk.** Clients senden ausschließlich gedrückte Tasten, nie Positionen oder Treffer. Der Server rechnet und schickt 30 Zustände pro Sekunde. Der Client sagt die eigene Figur sofort voraus, korrigiert bei Abweichung und interpoliert die anderen. Nach einem Abbruch hält der Server den Platz 30 Sekunden frei.

**Anti-Cheat.** Alles Spielentscheidende liegt auf dem Server: Treffer, Cooldowns, Ergebnis, Währung, Käufe, Rang. Eingaben werden nummeriert und im Tempo begrenzt, jede Anfrage gegen ein Schema geprüft, Maps vor dem Speichern und Spielen validiert. Matches unter 15 Sekunden bringen kein XP.

**Replays** bestehen aus Startzustand und Eingaben, sind deshalb nur wenige Kilobyte groß und werden im Client nachgerechnet.

**Erweitern:**

- Kämpfer oder Skin: Eintrag in `shared/src/data/characters.ts`, Angriffe in `moves.ts`
- Map: `shared/src/data/maps.ts` · Mission, Erfolg, Rang: `progression.ts`
- Serverfunktion: Typ in `protocol.ts` (`RpcMap`), Umsetzung in `server/src/rpc.ts`
- Menü: Datei in `client/src/ui/screens/` mit `register('name', …)`

Nach jeder Änderung am Kampfverhalten `SIM_VERSION` erhöhen, damit alte Replays als veraltet gemeldet statt falsch abgespielt werden.

## Supabase einrichten

1. Projekt auf [supabase.com](https://supabase.com) anlegen.
2. Unter *Authentication → Sign In / Providers* E-Mail und **Anonymous sign-ins** einschalten (für „Als Gast spielen“).
3. Unter *Authentication → URL Configuration* die Adresse des Spiels als *Site URL* eintragen.
4. `.env.example` nach `.env` kopieren und `SUPABASE_URL`, `SUPABASE_ANON_KEY` und `DATABASE_URL` setzen. Die Verbindungszeichenfolge steht unter *Connect*: **Session pooler** (Port 5432) oder Direktverbindung, nicht den Transaction pooler.
5. Server starten. Er spielt das Schema selbst ein. Alternativ geht `supabase db push`; der Server erkennt das.

Der Service-Role-Key wird nicht gebraucht. URL und Anon-Key erhält der Client vom Server; sie sind öffentlich gedacht.

## Umgebungsvariablen

Der Server liest `afterverse/.env` oder echte Umgebungsvariablen. Keine ist Pflicht.

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `PORT`, `HOST` | `8787`, `0.0.0.0` | Adresse des Servers |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | – | Anmeldung über Supabase; verlangt `DATABASE_URL` |
| `DATABASE_URL` | – | Postgres-Verbindung; ohne: eingebaute Datenbank |
| `DATABASE_SSL` | an | `off` schaltet TLS zur Datenbank ab |
| `DATABASE_CA` | – | Pfad zum CA-Zertifikat. **Im Betrieb setzen**: Ohne ist die Verbindung verschlüsselt, das Zertifikat aber ungeprüft |
| `LOCAL_DATA` | `.data/db` | Ordner der eingebauten Datenbank, `memory` = flüchtig |
| `GUEST_LIMIT` | `10` | Neue Gastkonten je IP und Stunde (nur ohne Supabase) |
| `ALLOWED_ORIGINS` | alle | Erlaubte Web-Adressen, mit Komma getrennt; die Apps sind immer erlaubt |
| `TRUST_PROXY` | – | `1`, wenn genau ein Reverse-Proxy davor steht (echte IP für Limits) |
| `STUN_URLS` | Google-STUN | STUN-Server für den Sprachchat |
| `TURN_URLS` | – | TURN-Server, mit Komma getrennt |
| `TURN_SECRET` | – | Geheimnis für kurzlebige Zugangsdaten (coturn `use-auth-secret`) |
| `TURN_USERNAME`, `TURN_PASSWORD` | – | Feste Zugangsdaten statt `TURN_SECRET` |
| `TOURNAMENT_NO_SHOW_MS` | `60000` | Wartezeit auf fehlende Turnierspieler |
| `TOURNAMENT_PAUSE_MS` | `8000` | Pause zwischen Turnierrunden |

Beim **Bauen** des Clients: `VITE_SERVER_URL` ist die Adresse des Spielservers. Im Web nur nötig, wenn Web-App und Server getrennt liegen; für Android und iOS immer.

## Datenbankschema

Vollständig in [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).

| Tabelle | Inhalt |
| --- | --- |
| `profiles` | Name, Freundescode, XP, Shards, Ausrüstung, Abzeichen, Tagesserie; `id` → `auth.users` |
| `inventory` | Freigeschaltete Kämpfer und Skins |
| `ledger` | Jede Bewegung der Spielwährung |
| `player_stats` | Gesamtstatistik |
| `friendships`, `messages` | Freunde, Anfragen, Sperren; Direktnachrichten |
| `seasons`, `season_ratings` | Saisons (je Quartal), Wertung und Bilanz |
| `matches`, `match_players`, `replays` | Ergebnisse, Werte je Spieler, Replay-Daten |
| `missions`, `achievements` | Tagesfortschritt, Erfolge |
| `maps` | Maps aus dem Editor mit Code |
| `tournaments` | Teilnehmer und Turnierbaum |
| `reports` | Gemeldete Spieler, einsehbar im Supabase-Dashboard |

Row Level Security ist auf allen Tabellen aktiv. Clients dürfen nur eigene oder öffentliche Zeilen lesen und nichts schreiben; das tut allein der Spielserver. Weitere Änderungen als neue Datei `0002_….sql` ablegen, der Server spielt sie beim Start ein.

## Deployment

### Docker

```bash
cp .env.example .env     # Werte eintragen
docker compose up -d --build
```

Das Image liefert Web-App und Spielserver über einen Port aus. Ohne `DATABASE_URL` liegt die Datenbank im Volume `data`.

Davor gehört ein Proxy mit HTTPS – ohne HTTPS gibt es keinen Sprachchat. Mit Caddy genügt das, WebSockets eingeschlossen:

```
spiel.example.com {
  reverse_proxy localhost:8787
}
```

Dazu `TRUST_PROXY=1` und `ALLOWED_ORIGINS=https://spiel.example.com` setzen.

### Render, Railway, Fly.io und ähnliche

Mit dem `Dockerfile` (Wurzelverzeichnis `afterverse`) oder ohne Docker: Build `npm ci && npm run build`, Start `npm start`, Health-Check `/healthz`. Die Plattform muss WebSockets und einen dauerhaft laufenden Prozess bieten; reine Serverless-Umgebungen passen nicht.

Für Render liegt `render.yaml` in der Wurzel des Repositorys: Im Dashboard *New → Blueprint* wählen, legt Dienst und Datenbank an.

Die eingebaute Datenbank braucht beim ersten Start rund 800 MB Arbeitsspeicher. Auf kleinen Servern deshalb `DATABASE_URL` setzen.

**Genau eine Instanz betreiben.** Laufende Räume liegen im Arbeitsspeicher. Ein Neustart beendet laufende Matches, gespeicherte Daten bleiben.

### Web-App getrennt hosten

`VITE_SERVER_URL=https://api.example.com npm run build -w client`, dann `client/dist` auf einen Dateihoster laden und dessen Adresse in `ALLOWED_ORIGINS` eintragen.

### TURN

Der Sprachchat verbindet Spieler direkt. In manchen Mobilfunk- und Firmennetzen klappt das nur über einen TURN-Server, etwa [coturn](https://github.com/coturn/coturn).

## Android und iOS

Die Projekte liegen in `client/android` und `client/ios`. Nötig sind **Node.js 24+** (Vorgabe der Capacitor-CLI), für Android ein aktuelles Android Studio, für iOS ein Mac mit Xcode. Der Server muss über HTTPS erreichbar sein.

```bash
VITE_SERVER_URL=https://spiel.example.com npm run mobile:sync
npm run mobile:android     # öffnet Android Studio
npm run mobile:ios         # öffnet Xcode
```

- App-ID `com.afterverse.stickman` vor der ersten Veröffentlichung anpassen: `client/capacitor.config.json`, `android/app/build.gradle`, Xcode-Target.
- Querformat, Mikrofonberechtigung, Icons und Startbilder sind eingerichtet.
- Android: *Build → Generate Signed App Bundle*. iOS: Team wählen, dann *Product → Archive*.
- Beide Stores verlangen eine Datenschutzerklärung. Konto löschen, Spieler melden und blockieren sind im Spiel vorhanden.

## Tests

- `npm test` prüft die Simulation (u. a. Determinismus) und den Server mit echten Socket-Verbindungen: Lobbys, Matches, Reconnect, Belohnungen, Käufe, Turniere, Maps, Konten.
- `npm run test:e2e` steuert echte Browser: alle Menüs auf Desktop- und Handygröße, lokale Kämpfe, Online-Duell mit Sprachchat und Verbindungsabbruch, Neuladen im Match, Ranglisten-Suche, Zuschauen, Freunde, Editor, Turnier, Touch, Gamepad, Einstellungen, Betrieb ohne Server. Einzeln: `npm run test:e2e -- online editor`. Bilder landen in `e2e/shots/`.

Die Browsertests brauchen Playwright: `npm i --no-save playwright && npx playwright install chromium`.

## Grenzen

- Der Server rechnet Treffer nicht auf die Sicht des Schlagenden zurück (keine Lag Compensation). Mit steigendem Ping wird Kontern schwerer. Gespielt getestet ist das nur auf einem Rechner, nicht über echte Mobilfunknetze.
- Gewertet wird nur das Duell. Lobbys lassen sich mit CPU-Gegnern füllen, die immer als CPU gekennzeichnet sind; das Matchmaking setzt nie heimlich Bots ein.
- Lokale Kämpfe bringen keinen Fortschritt, weil der Server sie nicht prüfen kann.
- Gastkonten ohne Supabase hängen am Browser. Werden dessen Daten gelöscht, ist das Konto weg.
