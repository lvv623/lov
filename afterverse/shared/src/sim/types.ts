/** Gemeinsame Typen der Kampfsimulation. Alles ist reines JSON, damit Zustände kopiert und übertragen werden können. */

export const TICK_RATE = 60;
export const DT = 1000 / TICK_RATE;

/** Eingabe-Bits. Ein Tick Eingabe ist genau eine Zahl. */
export const BTN = {
  LEFT: 1,
  RIGHT: 2,
  JUMP: 4,
  DOWN: 8,
  PUNCH: 16,
  KICK: 32,
  HEAVY: 64,
  BLOCK: 128,
  DASH: 256,
  GRAB: 512,
  SPECIAL: 1024,
  ULT: 2048,
  /** Nur der Server darf dieses Bit setzen (Aufgabe / Verbindungsabbruch). */
  FORFEIT: 4096,
} as const;
/** Alle Bits, die ein Client senden darf. */
export const CLIENT_MASK = 4095;

export enum St {
  Idle = 0,
  Run = 1,
  Air = 2,
  Attack = 3,
  Block = 4,
  Dash = 5,
  Hit = 6,
  Down = 7,
  Throw = 8,
  Grabbed = 9,
  Stagger = 10,
  KO = 11,
  Win = 12,
  BlockStun = 13,
}

export type Mode = 'duel' | 'team2' | 'team3' | 'ffa' | 'royale' | 'training';
export const MODES: Mode[] = ['duel', 'team2', 'team3', 'ffa', 'royale', 'training'];

export interface Fighter {
  /** Index im Kampf. */
  i: number;
  team: number;
  ch: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Blickrichtung: 1 rechts, -1 links. */
  dir: number;
  hp: number;
  sta: number;
  /** Ultimate-Energie 0–100. */
  met: number;
  st: St;
  /** Ticks im aktuellen Zustand. */
  t: number;
  /** Laufender Angriff als Index in MOVES, sonst -1. */
  mv: number;
  /** Bitmaske der Gegner, die dieser Angriff schon getroffen hat. */
  hitMask: number;
  /** 1, wenn der Angriff getroffen hat, 2, wenn er geblockt wurde. */
  conn: number;
  /** Dauer von Hitstun, Stagger usw. */
  dur: number;
  /** Hitstop: so viele Ticks steht die Figur still. */
  stop: number;
  /** Unverwundbar für n Ticks. */
  inv: number;
  ground: number;
  /** Plattform, auf der die Figur steht (-1 = keine). */
  plat: number;
  /** Durch Einwegplattformen fallen, solange > 0. */
  drop: number;
  jumps: number;
  airDash: number;
  prev: number;
  /** Gepufferte Taste und Restzeit. */
  buf: number;
  bufT: number;
  /** Abklingzeit der Spezialattacke. */
  cd: number;
  dashCd: number;
  staWait: number;
  /** Ticks seit dem letzten Lösen von Block (gegen Parry-Spam). */
  parryLock: number;
  /** Kombozähler, den diese Figur gerade aufbaut. */
  combo: number;
  comboDmg: number;
  /** Treffer, die diese Figur in der laufenden Combo einsteckt. */
  taken: number;
  /** Gegner beim Wurf. */
  link: number;
  /** Bei Hit: fällt in Knockdown, sobald sie landet. */
  kd: number;
  /** Ticks bis zum Wiedereinstieg (FFA), sonst 0. */
  resp: number;
  lastBy: number;
  lastByT: number;
  kills: number;
  deaths: number;
  /** 1 = ausgeschieden / aufgegeben. */
  out: number;
  place: number;
  /** Restzeit Verlangsamung, Portalsperre, Gefahrensperre. */
  slowT: number;
  port: number;
  haz: number;
  /** 1 = hat das Match endgültig verlassen. */
  gone: number;
}

/** Zahlenfelder in fester Reihenfolge; Grundlage der Netzwerkkodierung. */
export const FIGHTER_KEYS = [
  'i', 'team', 'ch', 'x', 'y', 'vx', 'vy', 'dir', 'hp', 'sta', 'met', 'st', 't', 'mv', 'hitMask', 'conn', 'dur', 'stop',
  'inv', 'ground', 'plat', 'drop', 'jumps', 'airDash', 'prev', 'buf', 'bufT', 'cd', 'dashCd', 'staWait', 'parryLock',
  'combo', 'comboDmg', 'taken', 'link', 'kd', 'resp', 'lastBy', 'lastByT', 'kills', 'deaths', 'out', 'place', 'slowT', 'port', 'haz', 'gone',
] as const satisfies readonly (keyof Fighter)[];

export interface Projectile {
  id: number;
  /** Index in PROJECTILES. */
  k: number;
  own: number;
  team: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  t: number;
  hitMask: number;
}

export interface ObjState {
  /** Lebenspunkte bei Kisten/Fässern, 0 = zerstört. */
  hp: number;
  /** Zeit bis zum Wiedererscheinen bzw. Abklingzeit. */
  t: number;
}

export interface Pickup {
  id: number;
  /** 0 = Leben, 1 = Energie, 2 = Ausdauer. */
  k: number;
  x: number;
  y: number;
  t: number;
}

export interface Stats {
  dealt: number;
  recv: number;
  hits: number;
  attacks: number;
  kills: number;
  deaths: number;
  parries: number;
  blocks: number;
  throws: number;
  specials: number;
  ults: number;
  maxCombo: number;
}

export type Phase = 0 | 1 | 2 | 3;
export const PHASE = { COUNTDOWN: 0, FIGHT: 1, ROUND_END: 2, MATCH_END: 3 } as const;

export interface PlayerConfig {
  id: string;
  name: string;
  ch: number;
  skin: number;
  team: number;
  /** 0 = Mensch, 1–3 = Bot-Stufe. */
  bot: number;
  badge?: string;
}

export interface MatchConfig {
  mode: Mode;
  map: MapData;
  players: PlayerConfig[];
  /** Rundensiege bis zum Matchgewinn. */
  rounds: number;
  /** Rundenzeit in Sekunden. */
  time: number;
  /** Abschüsse bis zum Sieg (FFA). */
  score: number;
  seed: number;
}

export interface World {
  tick: number;
  /** Bewegungszeit für Plattformen, steht während der Zeitlupe teilweise still. */
  mt: number;
  rng: number;
  phase: Phase;
  pt: number;
  slow: number;
  round: number;
  /** Rundensiege je Team. */
  wins: number[];
  /** Restzeit in Ticks. */
  clock: number;
  lastWin: number;
  /** Siegerteam, -1 = offen, -2 = Unentschieden. */
  winner: number;
  nextId: number;
  zoneX: number;
  zoneR: number;
  f: Fighter[];
  p: Projectile[];
  o: ObjState[];
  pick: Pickup[];
  /** Ereignisse des letzten Ticks (Effekte, Töne). */
  ev: GameEvent[];
  stats: Stats[];
}

export const EV = {
  HIT: 0, BLOCK: 1, PARRY: 2, GUARD_BREAK: 3, KO: 4, JUMP: 5, LAND: 6, DASH: 7, SWING: 8, SPAWN: 9, EXPLODE: 10, GRAB: 11,
  THROW: 12, PICKUP: 13, PAD: 14, ROUND_START: 15, ROUND_END: 16, MATCH_END: 17, ULT: 18, TELEPORT: 19, BREAK: 20,
  RESPAWN: 21, HURT: 22, TECH: 23, PROJ_HIT: 24, SPECIAL: 25,
} as const;
/** [Typ, x, y, a, b, c] – Bedeutung von a–c hängt vom Typ ab. */
export type GameEvent = [type: number, x: number, y: number, a: number, b: number, c: number];

export type PlatType = 'solid' | 'oneway' | 'moving';
export interface Platform {
  t: PlatType;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Bewegungsweg und Periode in Ticks (nur moving). */
  dx?: number;
  dy?: number;
  per?: number;
}
export type ObjType = 'spikes' | 'lava' | 'pad' | 'barrel' | 'crate' | 'portal' | 'heal';
export interface MapObject {
  t: ObjType;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Portal: Index des Zielobjekts. */
  to?: number;
}
export type Theme = 'void' | 'ruins' | 'storm' | 'magma' | 'garden';
export interface MapData {
  name: string;
  w: number;
  h: number;
  bg: Theme;
  plats: Platform[];
  objs: MapObject[];
  spawns: { x: number; y: number }[];
}
