/** Angriffsdaten. Zeiten in Ticks (60/s), Strecken in Pixeln, Hitboxen relativ zu den Füßen in Blickrichtung. */

export interface Box {
  x: number;
  /** Mittelpunkt über dem Boden (positiv = nach oben). */
  y: number;
  w: number;
  h: number;
}
export interface MoveSpawn {
  at: number;
  proj: string;
  /** Abstand nach vorn und oben. */
  x: number;
  y: number;
  vx: number;
  vy: number;
}
export interface Move {
  id: string;
  name: string;
  /** Anlauf, aktive Phase, Erholung. */
  s: number;
  a: number;
  r: number;
  box?: Box;
  dmg: number;
  kx: number;
  ky: number;
  /** Hitstun und Hitstop. */
  stun: number;
  stop: number;
  /** Ausdauerkosten. */
  cost: number;
  /** Rang für Abbrüche: höherer Rang darf niedrigeren nach einem Treffer abbrechen. */
  rank: number;
  /** Folgeangriff derselben Kette. */
  next?: string;
  kd?: boolean;
  air?: boolean;
  /** Setzt die Geschwindigkeit zu Tick `at`. */
  vel?: { at: number; vx?: number; vy?: number }[];
  spawn?: MoveSpawn[];
  /** Erneuter Treffer alle n Ticks. */
  multi?: number;
  armor?: boolean;
  /** Unverwundbar von..bis. */
  inv?: [number, number];
  /** Sprung hinter den nächsten Gegner zu diesem Tick (maximale Entfernung). */
  tele?: { at: number; range: number };
  reflect?: boolean;
  /** Angriff dauert, bis der Boden berührt wird. */
  untilLand?: boolean;
  /** Heilt zu Beginn der aktiven Phase. */
  heal?: number;
  grab?: boolean;
  unblockable?: boolean;
  noGravity?: boolean;
}

const M = (id: string, name: string, s: number, a: number, r: number, box: Box | undefined, dmg: number, kx: number, ky: number, stun: number, stop: number, cost: number, rank: number, x: Partial<Move> = {}): Move =>
  ({ id, name, s, a, r, box, dmg, kx, ky, stun, stop, cost, rank, ...x });
const B = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

export const MOVES: Move[] = [
  M('p1', 'Jab', 4, 3, 9, B(42, 66, 52, 26), 4, 2.2, 0, 15, 4, 3, 1, { next: 'p2' }),
  M('p2', 'Cross', 5, 3, 11, B(46, 66, 58, 26), 5, 2.6, 0, 17, 5, 3, 1, { next: 'p3', vel: [{ at: 3, vx: 3 }] }),
  M('p3', 'Haken', 7, 4, 17, B(44, 68, 60, 36), 8, 7.5, -4.5, 24, 8, 5, 1.5, { kd: true, vel: [{ at: 4, vx: 4 }] }),
  M('k1', 'Kick', 6, 4, 13, B(50, 58, 66, 28), 7, 4.2, -1, 19, 6, 6, 2, { next: 'k2' }),
  M('k2', 'Drehkick', 8, 4, 19, B(48, 72, 74, 34), 10, 9, -5, 26, 9, 7, 2.5, { kd: true, vel: [{ at: 5, vx: 4.5 }] }),
  M('up', 'Aufwärtshaken', 6, 5, 21, B(30, 92, 50, 74), 9, 1.6, -12.5, 32, 9, 9, 2, { inv: [2, 6] }),
  M('sweep', 'Feger', 7, 4, 17, B(44, 12, 78, 24), 6, 2.5, -5, 26, 6, 7, 2, { kd: true }),
  M('heavy', 'Schwerer Schlag', 15, 4, 22, B(52, 62, 78, 48), 17, 12, -6.5, 32, 13, 18, 3, { kd: true, armor: true, vel: [{ at: 12, vx: 7 }] }),
  M('dashatk', 'Sturmtritt', 4, 8, 17, B(44, 56, 64, 40), 9, 8, -4.5, 24, 8, 8, 2, { kd: true, vel: [{ at: 1, vx: 10 }] }),
  M('ap', 'Luftschlag', 4, 6, 10, B(36, 62, 58, 44), 6, 3, -3, 18, 5, 4, 1, { air: true, next: 'ak' }),
  M('ak', 'Lufttritt', 6, 7, 12, B(44, 48, 68, 36), 8, 7, -3.5, 22, 7, 6, 2, { air: true }),
  M('dive', 'Sturzkick', 6, 30, 9, B(28, 18, 52, 48), 9, 5, -5, 24, 7, 8, 2, { air: true, untilLand: true, vel: [{ at: 6, vx: 9, vy: 13 }] }),
  M('ah', 'Schmetterschlag', 12, 5, 18, B(38, 56, 74, 78), 14, 5, 13, 32, 12, 16, 3, { air: true, kd: true }),
  M('grab', 'Griff', 6, 4, 22, B(34, 60, 48, 50), 0, 0, 0, 0, 0, 10, 0, { grab: true, unblockable: true }),

  // Spezialattacken
  M('emberbolt', 'Glutgeschoss', 13, 3, 18, undefined, 0, 0, 0, 0, 0, 20, 4, { spawn: [{ at: 13, proj: 'ember', x: 40, y: 64, vx: 11, vy: 0 }] }),
  M('phoenix', 'Phönixaufstieg', 8, 30, 20, B(8, 62, 104, 124), 5, 1.2, -9, 24, 3, 0, 5, { multi: 5, inv: [0, 20], vel: [{ at: 8, vx: 4, vy: -12 }, { at: 22, vy: -7 }], kd: true }),
  M('shadowstep', 'Schattenschritt', 12, 4, 16, B(36, 60, 70, 60), 13, 6, -5, 26, 9, 22, 4, { tele: { at: 10, range: 520 }, inv: [4, 12], kd: true }),
  M('thousandcuts', 'Tausend Schnitte', 10, 44, 22, B(48, 60, 118, 88), 4, 1.3, -0.6, 20, 2, 0, 5, { multi: 5, inv: [0, 14], tele: { at: 9, range: 640 }, vel: [{ at: 12, vx: 3 }, { at: 26, vx: 3 }, { at: 40, vx: 3 }] }),
  M('gravequake', 'Grabesbeben', 19, 5, 24, B(20, 22, 160, 46), 12, 4, -11, 30, 11, 24, 4, { armor: true, spawn: [{ at: 19, proj: 'quake', x: 60, y: 14, vx: 8.5, vy: 0 }, { at: 19, proj: 'quake', x: -60, y: 14, vx: -8.5, vy: 0 }] }),
  M('tombfall', 'Grabsturz', 10, 60, 26, B(10, 40, 200, 110), 42, 14, -11, 40, 18, 0, 5, { armor: true, untilLand: true, inv: [0, 24], vel: [{ at: 8, vx: 5, vy: -18 }, { at: 30, vx: 3, vy: 24 }], kd: true }),
  M('boltdash', 'Blitzsprint', 8, 11, 14, B(20, 58, 84, 64), 11, 5, -6.5, 28, 8, 20, 4, { vel: [{ at: 8, vx: 24, vy: 0 }, { at: 19, vx: 4 }], inv: [6, 15], noGravity: true }),
  M('thunderstorm', 'Gewitterfront', 18, 40, 20, undefined, 0, 0, 0, 0, 0, 0, 5, { armor: true, inv: [0, 18], spawn: [{ at: 18, proj: 'bolt', x: 110, y: 0, vx: 0, vy: 0 }, { at: 26, proj: 'bolt', x: 230, y: 0, vx: 0, vy: 0 }, { at: 34, proj: 'bolt', x: 350, y: 0, vx: 0, vy: 0 }, { at: 42, proj: 'bolt', x: 470, y: 0, vx: 0, vy: 0 }, { at: 50, proj: 'bolt', x: 590, y: 0, vx: 0, vy: 0 }] }),
  M('mirepool', 'Sumpfloch', 14, 3, 17, undefined, 0, 0, 0, 0, 0, 20, 4, { spawn: [{ at: 14, proj: 'mireball', x: 36, y: 78, vx: 8, vy: -7 }] }),
  M('plague', 'Seuchennebel', 16, 6, 24, B(10, 60, 170, 130), 12, 9, -6, 30, 10, 0, 5, { inv: [0, 22], heal: 12, spawn: [{ at: 16, proj: 'plague', x: 0, y: 60, vx: 0, vy: 0 }], kd: true }),
  M('aegis', 'Aegis', 5, 16, 15, B(14, 60, 130, 124), 9, 10, -6, 26, 9, 20, 4, { reflect: true, armor: true, kd: true }),
  M('judgement', 'Urteil', 20, 36, 20, B(330, 62, 640, 64), 5, 2.4, -1.2, 22, 3, 0, 5, { multi: 5, inv: [0, 22], noGravity: true, unblockable: false, vel: [{ at: 1, vx: 0, vy: 0 }] }),
  M('frag', 'Splitterladung', 12, 3, 16, undefined, 0, 0, 0, 0, 0, 20, 4, { spawn: [{ at: 12, proj: 'frag', x: 34, y: 82, vx: 9.5, vy: -9 }] }),
  M('barrage', 'Sperrfeuer', 14, 46, 20, undefined, 0, 0, 0, 0, 0, 0, 5, { armor: true, inv: [0, 14], spawn: [{ at: 14, proj: 'rocket', x: 30, y: 90, vx: 9, vy: -7 }, { at: 23, proj: 'rocket', x: 30, y: 90, vx: 11, vy: -8 }, { at: 32, proj: 'rocket', x: 30, y: 90, vx: 7, vy: -9 }, { at: 41, proj: 'rocket', x: 30, y: 90, vx: 13, vy: -7 }, { at: 50, proj: 'rocket', x: 30, y: 90, vx: 10, vy: -10 }] }),
  M('ringblade', 'Echoring', 11, 3, 15, undefined, 0, 0, 0, 0, 0, 18, 4, { spawn: [{ at: 11, proj: 'ring', x: 40, y: 62, vx: 14, vy: 0 }] }),
  M('singularity', 'Singularität', 16, 4, 24, undefined, 0, 0, 0, 0, 0, 0, 5, { inv: [0, 20], spawn: [{ at: 16, proj: 'hole', x: 190, y: 90, vx: 0, vy: 0 }] }),
];
export const MOVE_ID: Record<string, number> = Object.fromEntries(MOVES.map((m, i) => [m.id, i]));

export interface ProjDef {
  id: string;
  w: number;
  h: number;
  life: number;
  dmg: number;
  kx: number;
  ky: number;
  stun: number;
  stop: number;
  grav?: number;
  /** Verschwindet nicht beim Treffer. */
  pierce?: boolean;
  multi?: number;
  /** Explosionsradius beim Auftreffen oder Ablaufen. */
  blast?: number;
  bounce?: number;
  /** Kehrt ab diesem Tick zum Werfer zurück. */
  ret?: number;
  /** Zieht Gegner im Radius an. */
  pull?: number;
  /** Verlangsamt statt zu stoßen. */
  slow?: boolean;
  /** Wird beim Aufprall zu diesem Projektil. */
  into?: string;
  /** Folgt dem Boden und endet an Kanten. */
  hug?: boolean;
  kd?: boolean;
  ghost?: boolean;
  /** Warnphase ohne Schaden. */
  arm?: number;
  noReflect?: boolean;
}
export const PROJECTILES: ProjDef[] = [
  { id: 'ember', w: 34, h: 26, life: 80, dmg: 11, kx: 5, ky: -3, stun: 22, stop: 7 },
  { id: 'quake', w: 54, h: 40, life: 34, dmg: 8, kx: 4, ky: -9, stun: 26, stop: 6, hug: true, pierce: true, noReflect: true, kd: true },
  { id: 'bolt', w: 64, h: 1400, life: 22, dmg: 15, kx: 3, ky: -9, stun: 28, stop: 6, arm: 10, pierce: true, ghost: true, noReflect: true, kd: true },
  { id: 'mireball', w: 24, h: 24, life: 120, dmg: 4, kx: 1, ky: -2, stun: 12, stop: 3, grav: 0.5, into: 'mire' },
  { id: 'mire', w: 170, h: 26, life: 260, dmg: 2.2, kx: 0, ky: 0, stun: 0, stop: 0, slow: true, multi: 24, pierce: true, ghost: true, noReflect: true },
  { id: 'plague', w: 340, h: 190, life: 300, dmg: 2.4, kx: 0, ky: 0, stun: 0, stop: 0, slow: true, multi: 20, pierce: true, ghost: true, noReflect: true },
  { id: 'frag', w: 22, h: 22, life: 62, dmg: 14, kx: 8, ky: -8, stun: 28, stop: 9, grav: 0.55, bounce: 0.55, blast: 92, kd: true },
  { id: 'rocket', w: 24, h: 24, life: 110, dmg: 11, kx: 5, ky: -8, stun: 26, stop: 6, grav: 0.42, blast: 84, kd: true },
  { id: 'ring', w: 44, h: 26, life: 110, dmg: 6, kx: 2.5, ky: -2, stun: 18, stop: 5, ret: 26, pierce: true, multi: 26, ghost: true },
  { id: 'hole', w: 130, h: 130, life: 130, dmg: 3, kx: 0, ky: -2, stun: 14, stop: 1, pull: 360, pierce: true, multi: 9, ghost: true, noReflect: true },
  { id: 'holeburst', w: 30, h: 30, life: 2, dmg: 14, kx: 12, ky: -9, stun: 34, stop: 12, blast: 190, kd: true, ghost: true, noReflect: true },
];
export const PROJ_ID: Record<string, number> = Object.fromEntries(PROJECTILES.map((m, i) => [m.id, i]));
/** Wie MOVE_ID, meldet Tippfehler in den Spieldaten aber sofort. */
export function moveId(id: string): number {
  const i = MOVE_ID[id];
  if (i === undefined) throw new Error(`Unbekannter Angriff: ${id}`);
  return i;
}
