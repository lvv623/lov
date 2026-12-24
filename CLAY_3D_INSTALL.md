# Clay-3D Erweiterung für lvv623/lov

Diese Erweiterung enthält **echte animierbare 3D-Modelle** und einen Claude-Code-Skill, passend zum matten, gesichtslosen Stil des Referenzbilds.

## Einbau
1. ZIP ins bestehende Repository `lvv623/lov` entpacken (Verzeichnisstruktur beibehalten, keine vorhandenen Dateien löschen).
2. In Claude Code: „Lies CLAY_3D_INSTALL.md und .claude/skills/clay-3d/SKILL.md. Ergänze den vorhandenen BlackRed-Skill so, dass er diese neuen 3D-Clay-Bausteine bei allen zukünftigen BlackRed-Reels automatisch verwendet. Integriere die Figuren und Props zuerst in einer neuen Testkomposition, lass bestehende Videos unverändert. Prüfe TypeScript und ESLint, rendere Standbilder und korrigiere Geometrie/Pose/Licht falls nötig.“
3. Anschließend `/clay-3d` für neue Themen verwenden.

Dateien:
- `src/blackred/clay-props.tsx`: 5 Posen, 11 Gegenstände, Studio und Reveal.
- `.claude/skills/clay-3d/SKILL.md`: Stilregeln, Animationen und Integrationsbeispiel.

Die Komponenten verwenden die vorhandenen Bausteine aus `src/blackred/world.tsx`. Kein externer Download nötig. Diese Erweiterung wurde außerhalb des vollständigen Repositories vorbereitet; vor Nutzung im Projekt bitte auf Kompatibilität prüfen und rendern.

