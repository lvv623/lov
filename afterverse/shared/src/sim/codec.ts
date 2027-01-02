/** Kompakte Netzwerkkodierung: Zahlen in fester Reihenfolge statt Objekte mit Schlüsseln. */
import { FIGHTER_KEYS, type Fighter, type GameEvent, type Pickup, type Projectile, type World } from './types';

const r2 = (v: number) => Math.round(v * 100) / 100;

export interface Snapshot {
  /** Server-Tick. */
  k: number;
  /** [mt, phase, pt, slow, round, clock, lastWin, winner, zoneX, zoneR] */
  w: number[];
  s: number[];
  f: number[][];
  p: number[][];
  o: number[];
  i: number[][];
  /** Ereignisse seit dem letzten Snapshot: [Tick, ...Ereignis]. */
  e: number[][];
  /** Letzte verarbeitete Eingabe des Empfängers. */
  a: number;
}

export const packFighter = (f: Fighter) => FIGHTER_KEYS.map((k) => r2(f[k]));
export function unpackFighter(a: number[]): Fighter {
  const f = {} as Record<string, number>;
  FIGHTER_KEYS.forEach((k, i) => (f[k] = a[i]!));
  return f as unknown as Fighter;
}

export function packWorld(w: World, events: number[][]): Omit<Snapshot, 'a'> {
  return {
    k: w.tick,
    w: [w.mt, w.phase, w.pt, w.slow, w.round, w.clock, w.lastWin, w.winner, r2(w.zoneX), r2(w.zoneR)],
    s: w.wins,
    f: w.f.map(packFighter),
    p: w.p.map((p) => [p.id, p.k, p.own, p.team, r2(p.x), r2(p.y), r2(p.vx), r2(p.vy), p.dir, p.t]),
    o: w.o.flatMap((o) => [r2(o.hp), o.t]),
    i: w.pick.map((p) => [p.id, p.k, r2(p.x), r2(p.y)]),
    e: events,
  };
}
export const packEvent = (tick: number, e: GameEvent) => [tick, e[0], r2(e[1]), r2(e[2]), r2(e[3]), r2(e[4]), r2(e[5])];

/** Baut aus einem Snapshot eine World auf (ohne Statistik und Zufallszustand). */
export function unpackWorld(s: Snapshot): World {
  const [mt, phase, pt, slow, round, clock, lastWin, winner, zoneX, zoneR] = s.w as [number, number, number, number, number, number, number, number, number, number];
  const o: World['o'] = [];
  for (let i = 0; i < s.o.length; i += 2) o.push({ hp: s.o[i]!, t: s.o[i + 1]! });
  return {
    tick: s.k, mt, rng: 0, phase: phase as World['phase'], pt, slow, round, wins: s.s, clock, lastWin, winner, nextId: 0, zoneX, zoneR,
    f: s.f.map(unpackFighter),
    p: s.p.map((a): Projectile => ({ id: a[0]!, k: a[1]!, own: a[2]!, team: a[3]!, x: a[4]!, y: a[5]!, vx: a[6]!, vy: a[7]!, dir: a[8]!, t: a[9]!, hitMask: 0 })),
    o,
    pick: s.i.map((a): Pickup => ({ id: a[0]!, k: a[1]!, x: a[2]!, y: a[3]!, t: 0 })),
    ev: [],
    stats: [],
  };
}

/** Lauflängenkodierung einer Eingabespur: [Wert, Anzahl, Wert, Anzahl, …]. */
export function rlePush(track: number[], v: number) {
  const n = track.length;
  if (n && track[n - 2] === v) track[n - 1]!++;
  else track.push(v, 1);
}
/** Liest eine Lauflängenspur Tick für Tick. */
export function rleReader(track: readonly number[]): () => number {
  let i = 0;
  let left = track[1] ?? 0;
  return () => {
    while (left <= 0) {
      i += 2;
      if (i >= track.length) return 0;
      left = track[i + 1]!;
    }
    left--;
    return track[i]!;
  };
}

export interface ReplayData {
  v: 1;
  cfg: import('./types').MatchConfig;
  tracks: number[][];
  ticks: number;
  hash: number;
}
/** Muss erhöht werden, sobald sich Simulation oder Spieldaten ändern; alte Replays werden dann abgelehnt. */
export const SIM_VERSION = 1;
