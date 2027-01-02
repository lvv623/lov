import type { MapData, MapObject, ObjType, Platform, PlatType, Theme } from './sim/types';

export const MAP_LIMITS = { minW: 1200, maxW: 4000, minH: 800, maxH: 1600, plats: 48, objs: 32, minSpawns: 2, maxSpawns: 12, name: 40 };
export const THEMES: Theme[] = ['void', 'ruins', 'storm', 'magma', 'garden'];
export const OBJ_TYPES: ObjType[] = ['spikes', 'lava', 'pad', 'barrel', 'crate', 'portal', 'heal'];
const PLAT_TYPES: PlatType[] = ['solid', 'oneway', 'moving'];

export type MapCheck = { ok: true; map: MapData } | { ok: false; error: [de: string, en: string] };
const bad = (de: string, en: string): MapCheck => ({ ok: false, error: [de, en] });

/** Prüft und säubert eine Map aus dem Editor. Der Server übernimmt nur das Ergebnis, nie die Rohdaten. */
export function validateMap(input: unknown): MapCheck {
  const m = input as Partial<MapData> | null;
  if (!m || typeof m !== 'object') return bad('Ungültige Map-Daten.', 'Invalid map data.');
  const L = MAP_LIMITS;
  const num = (v: unknown, a: number, b: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(b, Math.max(a, v))) : NaN);
  const name = typeof m.name === 'string' ? m.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, L.name) : '';
  if (name.length < 3) return bad('Der Name braucht mindestens 3 Zeichen.', 'The name needs at least 3 characters.');
  const w = num(m.w, L.minW, L.maxW);
  const h = num(m.h, L.minH, L.maxH);
  if (!w || !h) return bad('Ungültige Größe.', 'Invalid size.');
  if (!THEMES.includes(m.bg as Theme)) return bad('Unbekannter Hintergrund.', 'Unknown background.');
  if (!Array.isArray(m.plats) || !Array.isArray(m.objs) || !Array.isArray(m.spawns)) return bad('Ungültige Map-Daten.', 'Invalid map data.');
  if (m.plats.length < 1) return bad('Setze mindestens eine Plattform.', 'Place at least one platform.');
  if (m.plats.length > L.plats) return bad(`Höchstens ${L.plats} Plattformen.`, `At most ${L.plats} platforms.`);
  if (m.objs.length > L.objs) return bad(`Höchstens ${L.objs} Objekte.`, `At most ${L.objs} objects.`);
  if (m.spawns.length < L.minSpawns) return bad('Setze mindestens zwei Spawnpunkte.', 'Place at least two spawn points.');
  if (m.spawns.length > L.maxSpawns) return bad(`Höchstens ${L.maxSpawns} Spawnpunkte.`, `At most ${L.maxSpawns} spawn points.`);
  const plats: Platform[] = [];
  for (const p of m.plats) {
    if (!p || !PLAT_TYPES.includes(p.t)) return bad('Unbekannter Plattformtyp.', 'Unknown platform type.');
    const q: Platform = { t: p.t, x: num(p.x, 0, w - 20), y: num(p.y, 0, h), w: num(p.w, 40, w), h: num(p.h, 16, h) };
    if (p.t === 'moving') {
      q.dx = num(p.dx ?? 0, -1200, 1200);
      q.dy = num(p.dy ?? 0, -800, 800);
      q.per = num(p.per ?? 300, 120, 1200);
    }
    if (Object.values(q).some((v) => typeof v === 'number' && Number.isNaN(v))) return bad('Ungültige Plattform.', 'Invalid platform.');
    plats.push(q);
  }
  const objs: MapObject[] = [];
  for (const o of m.objs) {
    if (!o || !OBJ_TYPES.includes(o.t)) return bad('Unbekanntes Objekt.', 'Unknown object.');
    const q: MapObject = { t: o.t, x: num(o.x, 0, w - 10), y: num(o.y, 0, h), w: num(o.w, 20, w), h: num(o.h, 10, 400) };
    if (o.t === 'portal') {
      const to = o.to;
      if (typeof to !== 'number' || !Number.isInteger(to) || m.objs[to]?.t !== 'portal' || to === objs.length)
        return bad('Jedes Portal braucht ein zweites Portal als Ziel.', 'Every portal needs a second portal as its target.');
      q.to = to;
    }
    if (Object.values(q).some((v) => typeof v === 'number' && Number.isNaN(v))) return bad('Ungültiges Objekt.', 'Invalid object.');
    objs.push(q);
  }
  const spawns: { x: number; y: number }[] = [];
  for (const s of m.spawns) {
    const q = { x: num(s?.x, 30, w - 30), y: num(s?.y, 60, h) };
    if (Number.isNaN(q.x) || Number.isNaN(q.y)) return bad('Ungültiger Spawnpunkt.', 'Invalid spawn point.');
    // Auf den Boden darunter setzen; ohne Boden oder in einer Wand ist der Punkt unbrauchbar.
    const below = plats.filter((p) => p.t !== 'moving' && q.x > p.x && q.x < p.x + p.w && p.y >= q.y - 30).sort((a, b) => a.y - b.y)[0];
    if (!below) return bad('Unter jedem Spawnpunkt muss fester Boden sein.', 'Every spawn point needs solid ground below it.');
    q.y = below.y;
    if (plats.some((p) => p.t === 'solid' && q.x + 17 > p.x && q.x - 17 < p.x + p.w && q.y - 90 < p.y + p.h && q.y > p.y + 1)) return bad('Ein Spawnpunkt steckt in einer Wand.', 'A spawn point is stuck inside a wall.');
    spawns.push(q);
  }
  return { ok: true, map: { name, w, h, bg: m.bg as Theme, plats, objs, spawns } };
}
