/**
 * Skelett und Animationen der Stickmen. Posen sind Winkel in Grad; gezeichnet wird über eine kleine
 * Stift-Schnittstelle, damit Spiel (Phaser), Porträts (Canvas) und 3D-Vorschau dieselben Bewegungen zeigen.
 */
import { CHARACTERS, MOVES, St, type Fighter, type Skin } from '@afterverse/shared';

/** [hüfteX, hüfteY, rumpf, kopf, oberarmV, unterarmV, oberarmH, unterarmH, oberschenkelV, knieV, oberschenkelH, knieH, drehung] */
export type Pose = number[];
const P = (...a: number[]): Pose => a;

const IDLE = P(0, 0, 8, 4, 48, 92, 8, 118, 27, 30, -20, 22, 0);
const GUARD = P(-3, 0, -4, 8, 74, 78, 62, 88, 30, 42, -24, 34, 0);
const AIR_UP = P(0, 0, 6, 0, 120, 40, -60, 50, 62, 88, -8, 40, 0);
const AIR_DOWN = P(0, 0, 4, 6, 105, 30, -95, 30, 30, 50, -18, 52, 0);
const DASH = P(0, -6, 48, -20, -40, 30, -70, 20, 62, 70, -50, 22, 0);
const HURT_A = P(-4, 0, -24, -22, 30, 40, -50, 40, 34, 26, -12, 42, 0);
const HURT_B = P(-2, -4, 34, 24, 20, 60, 5, 70, 34, 54, -18, 46, 0);
const TUMBLE = P(0, 0, -18, -20, 120, 30, -100, 30, 42, 50, -20, 60, 0);
const DOWN = P(0, 0, 4, 0, 150, 10, -30, 10, 10, 12, -8, 10, -92);
const STAGGER = P(0, -3, 20, 30, 14, 16, -8, 20, 22, 46, -16, 44, 0);
const GRABBED = P(0, 0, -12, -26, 150, 40, 130, 50, 20, 40, -10, 50, 0);
const WIN = P(0, 0, -4, -8, 172, 8, -30, 70, 12, 6, -12, 6, 0);

/** Ausholen, Schlag und führendes Körperteil (für Schweife). */
interface Clip {
  w: Pose;
  s: Pose;
  /** hf/hb = Hand vorn/hinten, ff/fb = Fuß vorn/hinten */
  tip: 'hf' | 'hb' | 'ff' | 'fb' | '';
  /** Vollständige Drehungen während des Angriffs. */
  spin?: number;
  /** Zittert zwischen zwei Posen (Serienangriffe). */
  alt?: Pose;
}
const CLIPS: Record<string, Clip> = {
  p1: { w: P(-3, 0, 0, 4, 20, 132, 10, 118, 27, 30, -22, 20, 0), s: P(6, 0, 15, 0, 88, 4, -14, 120, 36, 34, -28, 12, 0), tip: 'hf' },
  p2: { w: P(-3, 0, -6, 4, 50, 92, -40, 128, 24, 26, -22, 24, 0), s: P(9, 0, 24, -4, 34, 118, 92, 2, 42, 38, -34, 8, 0), tip: 'hb' },
  p3: { w: P(-5, -2, -16, 8, -30, 92, 30, 110, 24, 40, -24, 34, 0), s: P(9, 0, 26, 0, 98, 42, -40, 80, 40, 36, -36, 10, 0), tip: 'hf' },
  k1: { w: P(-2, 0, -4, 0, 40, 90, -10, 100, 72, 104, -6, 14, 0), s: P(2, 0, -22, 6, 16, 80, -48, 60, 92, 4, -6, 10, 0), tip: 'ff' },
  k2: { w: P(-2, 0, 12, 0, 70, 60, -60, 60, 20, 30, 40, 90, 0), s: P(4, 2, -34, 14, -20, 60, 60, 50, -4, 12, 104, 2, 0), tip: 'fb', spin: 1 },
  up: { w: P(0, -4, 26, 0, -10, 60, 20, 110, 66, 112, -4, 92, 0), s: P(4, 4, -6, -24, 176, 4, -24, 60, 16, 8, -18, 12, 0), tip: 'hf' },
  sweep: { w: P(-4, 0, 30, -8, 10, 60, -40, 40, 78, 130, 10, 110, 0), s: P(-6, 0, 12, 10, -20, 40, -60, 20, 86, 0, 44, 132, 0), tip: 'ff' },
  heavy: { w: P(-10, -2, -24, 12, -118, 62, 60, 70, 34, 40, -28, 40, 0), s: P(14, -2, 38, -12, 82, 10, -52, 40, 58, 50, -50, 6, 0), tip: 'hf' },
  dashatk: { w: P(0, 4, 20, 0, 40, 90, -40, 60, 70, 100, -20, 40, 0), s: P(4, 10, -34, 20, 0, 60, -60, 30, 92, 0, 40, 112, 0), tip: 'ff' },
  ap: { w: P(0, 0, -4, 0, -30, 120, 40, 90, 50, 90, 10, 90, 0), s: P(0, 0, 22, 4, 78, 6, -40, 60, 40, 80, -10, 60, 0), tip: 'hf' },
  ak: { w: P(0, 0, 0, 0, 40, 80, -30, 60, 70, 110, 20, 100, 0), s: P(0, 0, -18, 6, 10, 60, -60, 40, 82, 0, 24, 110, 0), tip: 'ff' },
  dive: { w: P(0, 0, 20, 0, 60, 90, 20, 90, 90, 130, 50, 120, 0), s: P(0, 0, -14, 20, -60, 20, -90, 20, 42, 0, 52, 126, 0), tip: 'ff' },
  ah: { w: P(0, 0, -24, -10, 176, 30, 164, 30, 30, 70, -20, 80, 0), s: P(0, 0, 44, 20, 48, 6, 38, 8, 60, 70, -10, 50, 0), tip: 'hf' },
  grab: { w: P(-4, 0, 0, 0, 30, 110, 10, 110, 24, 30, -22, 26, 0), s: P(10, 0, 26, 0, 84, 8, 74, 14, 46, 44, -38, 10, 0), tip: '' },
  emberbolt: { w: P(-6, -3, -12, 0, -20, 80, -34, 84, 30, 44, -26, 36, 0), s: P(8, 0, 20, 0, 90, 0, 84, 6, 44, 40, -40, 8, 0), tip: '' },
  phoenix: { w: P(0, -6, 24, 0, -40, 50, -60, 40, 64, 110, 0, 90, 0), s: P(0, 0, -6, -20, 178, 0, 168, 6, 14, 20, -16, 34, 0), tip: 'hf', spin: 2 },
  shadowstep: { w: P(0, -4, 40, 0, -60, 40, -80, 30, 50, 90, -20, 60, 0), s: P(8, 0, 20, -4, 100, 0, -70, 10, 50, 44, -46, 6, 0), tip: 'hf' },
  thousandcuts: { w: P(0, -3, 30, 0, -50, 60, 60, 60, 44, 70, -34, 40, 0), s: P(6, 0, 22, 0, 118, 0, 40, 40, 46, 44, -42, 8, 0), alt: P(4, -2, 30, 4, 30, 50, 104, 0, 40, 44, -44, 14, 0), tip: 'hf' },
  gravequake: { w: P(0, 2, -18, -12, 172, 30, 160, 34, 24, 20, -18, 20, 0), s: P(8, -6, 62, 10, 34, 4, 24, 8, 60, 90, -34, 60, 0), tip: 'hf' },
  tombfall: { w: P(0, 0, -20, -10, 174, 20, 160, 26, 50, 90, 10, 90, 0), s: P(0, 0, 40, 20, 50, 4, 36, 10, 70, 100, 30, 110, 0), tip: 'hf' },
  boltdash: { w: P(-4, -6, 30, 0, -40, 90, -60, 80, 50, 80, -40, 40, 0), s: P(0, 0, 66, -30, 92, 0, -84, 6, 20, 20, -64, 10, 0), tip: 'hf' },
  thunderstorm: { w: P(0, -4, 20, 10, 20, 90, 10, 90, 40, 60, -30, 50, 0), s: P(0, 2, -10, -18, 178, 0, -40, 30, 20, 12, -22, 14, 0), tip: '' },
  mirepool: { w: P(-6, 0, -20, 0, -130, 50, 50, 60, 24, 30, -28, 30, 0), s: P(8, 0, 30, 0, 74, 10, -40, 40, 48, 44, -42, 8, 0), tip: 'hf' },
  plague: { w: P(0, -6, 34, 20, 20, 120, 10, 124, 50, 90, -20, 70, 0), s: P(0, 2, -14, -22, 104, 0, -104, 0, 22, 12, -22, 12, 0), tip: '' },
  aegis: { w: P(-4, -2, 4, 0, 50, 110, 40, 116, 28, 40, -24, 36, 0), s: P(8, 0, 14, 0, 96, 26, 82, 40, 44, 44, -40, 10, 0), tip: '' },
  judgement: { w: P(-6, -3, -12, -10, 170, 20, 160, 24, 30, 30, -24, 30, 0), s: P(4, 0, 12, 0, 92, 0, 86, 4, 44, 40, -44, 8, 0), tip: '' },
  frag: { w: P(-8, 0, -24, 0, -140, 60, 70, 40, 20, 30, -30, 36, 0), s: P(8, 0, 30, -6, 70, 14, -50, 40, 48, 44, -42, 8, 0), tip: 'hf' },
  barrage: { w: P(-4, -2, 0, 0, 60, 80, 40, 100, 30, 40, -26, 36, 0), s: P(-2, 0, -14, -10, 128, 4, 100, 40, 36, 30, -34, 14, 0), alt: P(-5, -1, -20, -12, 122, 14, 96, 48, 36, 34, -34, 18, 0), tip: '' },
  ringblade: { w: P(-6, -2, -20, 10, -60, 100, 60, 60, 26, 36, -28, 36, 0), s: P(9, 0, 28, 0, 96, 0, -66, 20, 48, 44, -44, 8, 0), tip: 'hf' },
  singularity: { w: P(-4, -3, 14, 0, 20, 110, 30, 120, 34, 50, -26, 44, 0), s: P(2, 1, -8, -10, 112, 0, -50, 30, 30, 20, -30, 14, 0), tip: '' },
};

export const LEN = { arm: 19, leg: 24, torso: 33, head: 12.5 };
const rad = Math.PI / 180;
export const mix = (a: Pose, b: Pose, k: number): Pose => a.map((v, i) => v + (b[i]! - v) * k);
const ease = (k: number) => 1 - (1 - k) * (1 - k);

function runPose(ph: number, amp: number): Pose {
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  return P(0, Math.abs(c) * 3, 16 * amp, -4, -s * 50, 74, s * 50, 74, s * 50, 24 + Math.max(0, c) * 70, -s * 50, 24 + Math.max(0, -c) * 70, 0);
}

/** Zielpose für einen Zustand. `time` in Sekunden treibt Atmung und Leerlauf. */
export function poseFor(f: Fighter, time: number, run: number): { pose: Pose; rate: number; clip?: Clip } {
  const breathe = Math.sin(time * 3.4 + f.i);
  switch (f.st) {
    case St.Run:
      return { pose: runPose(run, Math.min(1, Math.abs(f.vx) / 5)), rate: 0.45 };
    case St.Air: {
      const k = Math.max(0, Math.min(1, (f.vy + 6) / 12));
      const p = mix(AIR_UP, AIR_DOWN, k);
      // Salto beim Doppelsprung
      if (f.jumps === 0 && f.t < 22) p[12] = ease(f.t / 22) * 360;
      return { pose: p, rate: f.jumps === 0 && f.t < 24 ? 1 : 0.3 };
    }
    case St.Dash:
      return { pose: DASH, rate: 0.6 };
    case St.Block:
    case St.BlockStun:
      return { pose: f.st === St.BlockStun ? mix(GUARD, HURT_A, 0.2) : GUARD, rate: 0.5 };
    case St.Hit: {
      if (f.kd && !f.ground) {
        const p = [...TUMBLE];
        p[12] = -Math.min(100, f.t * 6);
        return { pose: p, rate: 0.4 };
      }
      return { pose: f.taken % 2 ? HURT_A : HURT_B, rate: 0.65 };
    }
    case St.KO: {
      const p = [...(f.ground ? DOWN : TUMBLE)];
      p[12] = f.ground ? -92 : -Math.min(92, f.t * 5);
      return { pose: p, rate: 0.35 };
    }
    case St.Down:
      return f.t > 28 ? { pose: P(0, 0, 50, 0, 60, 20, 20, 60, 80, 130, 10, 110, 0), rate: 0.2 } : { pose: DOWN, rate: 0.4 };
    case St.Stagger: {
      const p = [...STAGGER];
      p[2]! += Math.sin(time * 9) * 6;
      p[3]! += Math.cos(time * 9) * 12;
      return { pose: p, rate: 0.3 };
    }
    case St.Throw:
      return f.t < 22 ? { pose: f.t > 8 ? P(0, 0, -8, -6, 150, 10, 142, 14, 20, 20, -22, 20, 0) : CLIPS.grab!.s, rate: 0.35 } : { pose: P(8, -4, 44, 0, 60, 6, 48, 10, 52, 60, -34, 20, 0), rate: 0.5 };
    case St.Grabbed:
      return { pose: GRABBED, rate: 0.5 };
    case St.Win: {
      const p = [...WIN];
      p[1]! += Math.max(0, Math.sin(time * 6)) * 3;
      return { pose: p, rate: 0.15 };
    }
    case St.Attack: {
      const m = MOVES[f.mv];
      const c = m && CLIPS[m.id];
      if (!m || !c) break;
      const spin = (k: number) => (c.spin ? ease(Math.min(1, k)) * 360 * c.spin : 0);
      if (f.t < m.s) return { pose: c.w, rate: m.s < 8 ? 0.55 : 0.3, clip: c };
      if (f.t < m.s + m.a) {
        const p = [...(c.alt && Math.floor((f.t - m.s) / 5) % 2 ? c.alt : c.s)];
        p[12] = spin((f.t - m.s + 2) / (m.a + 2));
        return { pose: p, rate: 0.85, clip: c };
      }
      const k = (f.t - m.s - m.a) / m.r;
      return { pose: k < 0.45 ? c.s : mix(c.s, IDLE, (k - 0.45) / 0.55), rate: 0.35 };
    }
  }
  const p = [...IDLE];
  p[1]! -= breathe * 0.6 + 0.6;
  p[2]! += breathe * 1.5;
  p[4]! += breathe * 4;
  p[6]! -= breathe * 4;
  return { pose: p, rate: 0.22 };
}
export const IDLE_POSE = IDLE;
export const clipOf = (id: string) => CLIPS[id];

export interface Joints {
  hip: [number, number];
  neck: [number, number];
  head: [number, number];
  ef: [number, number];
  hf: [number, number];
  eb: [number, number];
  hb: [number, number];
  kf: [number, number];
  ff: [number, number];
  kb: [number, number];
  fb: [number, number];
}
/** Pose → Gelenkpositionen relativ zu den Füßen, y nach unten, Blick in Richtung dir. */
export function solve(p: Pose, dir: number, airborne = false): Joints {
  const s = (a: number) => Math.sin(a * rad);
  const c = (a: number) => Math.cos(a * rad);
  const [hx, hy, to, hd, uf, lf, ub, lb, tf, sf, tb, sb, rot] = p as [number, number, number, number, number, number, number, number, number, number, number, number, number];
  const L = LEN.leg;
  const reachF = c(tf) * L + c(tf - sf) * L;
  const reachB = c(tb) * L + c(tb - sb) * L;
  const h = airborne ? 46 : Math.max(reachF, reachB);
  const hip: [number, number] = [hx, -(h + hy)];
  const pt = (o: [number, number], a: number, l: number): [number, number] => [o[0] + s(a) * l, o[1] + c(a) * l];
  const up = (o: [number, number], a: number, l: number): [number, number] => [o[0] + s(a) * l, o[1] - c(a) * l];
  const neck = up(hip, to, LEN.torso);
  const sh = up(hip, to, LEN.torso - 3);
  const head = up(neck, to * 0.5 + hd, LEN.head + 1);
  const ef = pt(sh, uf, LEN.arm);
  const hf = pt(ef, uf + lf, LEN.arm);
  const eb = pt(sh, ub, LEN.arm);
  const hb = pt(eb, ub + lb, LEN.arm);
  const kf = pt(hip, tf, L);
  const ff = pt(kf, tf - sf, L);
  const kb = pt(hip, tb, L);
  const fb = pt(kb, tb - sb, L);
  const j: Joints = { hip, neck, head, ef, hf, eb, hb, kf, ff, kb, fb };
  const r = rot * rad;
  const cr = Math.cos(r);
  const sr = Math.sin(r);
  // Liegend dreht sich der Körper um die Füße herunter, sonst um die Körpermitte.
  const lie = Math.min(1, Math.max(0, -rot / 92)) * (rot < 0 ? 1 : 0);
  const cy = -48;
  for (const k of Object.keys(j) as (keyof Joints)[]) {
    let [x, y] = j[k];
    if (rot) {
      const dy = y - cy;
      const nx = x * cr - dy * sr;
      y = x * sr + dy * cr + cy + lie * 40;
      x = nx;
    }
    j[k] = [x * dir, y];
  }
  return j;
}

export interface Pen {
  line(x1: number, y1: number, x2: number, y2: number, w: number, color: number, alpha: number): void;
  circle(x: number, y: number, r: number, color: number, alpha: number): void;
  ring(x: number, y: number, rx: number, ry: number, w: number, color: number, alpha: number): void;
  poly(pts: number[], color: number, alpha: number): void;
}
const darker = (c: number, k: number) => (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);

/** Zeichnet die Figur. `flash` 0–1 färbt sie weiß, `tails` sind Punkte für Band oder Schal. */
export function drawStickman(pen: Pen, j: Joints, skin: Skin, x: number, y: number, dir: number, o: { k?: number; alpha?: number; flash?: number; line?: number; tails?: [number, number][]; heavy?: boolean } = {}) {
  const k = o.k ?? 1;
  const a = o.alpha ?? 1;
  const main = o.flash ? 0xffffff : (o.line ?? skin.line);
  const back = o.flash ? 0xffffff : darker(main, 0.58);
  const w = (o.heavy ? 9.2 : 7.4) * k;
  const at = (p: [number, number]): [number, number] => [x + p[0] * k, y + p[1] * k];
  const limb = (p1: [number, number], p2: [number, number], p3: [number, number], c: number, wd: number) => {
    const [ax, ay] = at(p1);
    const [bx, by] = at(p2);
    const [cx, cy] = at(p3);
    pen.line(ax, ay, bx, by, wd, c, a);
    pen.line(bx, by, cx, cy, wd * 0.9, c, a);
    pen.circle(bx, by, wd / 2, c, a);
    pen.circle(cx, cy, wd * 0.55, c, a);
  };
  const sh: [number, number] = [j.neck[0] * 0.93 + j.hip[0] * 0.07, j.neck[1] * 0.93 + j.hip[1] * 0.07];
  const [hx, hy] = at(j.head);
  const r = LEN.head * k;
  const g = o.flash ? 0xffffff : skin.glow;
  // Hinten liegende Teile
  if (o.tails && o.tails.length > 1)
    for (let i = 1; i < o.tails.length; i++) {
      const [ax, ay] = o.tails[i - 1]!;
      const [bx, by] = o.tails[i]!;
      pen.line(ax, ay, bx, by, (skin.acc === 'scarf' ? 7 : 4) * k * (1 - i / (o.tails.length + 2)), g, a * 0.95);
    }
  limb(sh, j.eb, j.hb, back, w * 0.9);
  limb(j.hip, j.kb, j.fb, back, w * 0.95);
  // Rumpf
  const [nx, ny] = at(j.neck);
  const [px, py] = at(j.hip);
  pen.line(px, py, nx, ny, w * 1.12, main, a);
  pen.circle(px, py, w * 0.56, main, a);
  pen.circle(nx, ny, w * 0.56, main, a);
  limb(j.hip, j.kf, j.ff, main, w);
  // Kopf mit Accessoire
  const up = [(j.head[0] - j.neck[0]) / 13.5, (j.head[1] - j.neck[1]) / 13.5] as const;
  const fw = [-up[1] * dir, up[0] * dir] as const;
  const h = (f: number, u: number): [number, number] => [hx + (fw[0] * f + up[0] * u) * r, hy + (fw[1] * f + up[1] * u) * r];
  const poly = (...p: [number, number][]) => pen.poly(p.flatMap(([f, u]) => h(f, u)), g, a);
  if (skin.acc === 'hood') poly([0.9, 0.7], [0.1, 1.45], [-0.9, 1.15], [-1.5, 0.1], [-1.2, -1.15], [0, -1.1]);
  if (skin.acc === 'mohawk') poly([0.85, 0.75], [0.7, 1.7], [0.2, 1.35], [-0.05, 1.85], [-0.45, 1.35], [-0.9, 1.55], [-0.95, 0.5]);
  if (skin.acc === 'horns') {
    poly([0.35, 0.8], [0.95, 1.9], [0.8, 0.5]);
    poly([-0.75, 0.6], [-0.95, 1.8], [-0.25, 0.9]);
  }
  if (skin.acc === 'crown') poly([0.75, 0.75], [0.95, 1.75], [0.4, 1.3], [0, 1.95], [-0.4, 1.3], [-0.95, 1.75], [-0.75, 0.75]);
  pen.circle(hx, hy, r, main, a);
  if (skin.acc === 'hood') pen.circle(...h(0.25, -0.05), r * 0.66, 0x08060e, a);
  if (skin.acc === 'band' || skin.acc === 'visor') {
    const [ax, ay] = h(skin.acc === 'visor' ? -0.25 : -1, 0.22);
    const [bx, by] = h(1, 0.12);
    pen.line(ax, ay, bx, by, (skin.acc === 'visor' ? 6.4 : 4.2) * k, g, a);
  }
  if (skin.acc === 'halo') pen.ring(...h(0, 1.55), r * 0.95, r * 0.3, 2.6 * k, g, a);
  if (skin.acc === 'antenna') {
    const [ax, ay] = h(-0.2, 0.9);
    const [bx, by] = h(-0.7, 1.9);
    pen.line(ax, ay, bx, by, 2.4 * k, g, a);
    pen.circle(bx, by, 3.6 * k, g, a);
  }
  if (skin.acc === 'scarf') pen.line(nx - 5 * k, ny - k, nx + 5 * k, ny + k, 7 * k, g, a);
  limb(sh, j.ef, j.hf, main, w * 0.92);
}
export const skinOf = (ch: number, skin: number): Skin => CHARACTERS[ch]?.skins[skin] ?? CHARACTERS[0]!.skins[0]!;

// ---------- Porträts für Menüs ----------
const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
export function canvasPen(g: CanvasRenderingContext2D): Pen {
  g.lineCap = 'round';
  return {
    line(x1, y1, x2, y2, w, c, a) {
      g.strokeStyle = css(c, a);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    },
    circle(x, y, r, c, a) {
      g.fillStyle = css(c, a);
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    },
    ring(x, y, rx, ry, w, c, a) {
      g.strokeStyle = css(c, a);
      g.lineWidth = w;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, 7);
      g.stroke();
    },
    poly(p, c, a) {
      g.fillStyle = css(c, a);
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
      g.fill();
    },
  };
}
const cache = new Map<string, string>();
const PORTRAIT_POSE = ['p1', 'gravequake', 'boltdash', 'shadowstep', 'mirepool', 'aegis', 'barrage', 'ringblade'];
/** Porträt als Bild-URL. `bust` zeigt Kopf und Oberkörper, sonst die ganze Figur in ihrer Signaturpose. */
export function portrait(ch: number, skin: number, bust = true): string {
  const key = `${ch}:${skin}:${bust}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [W, H] = bust ? [144, 144] : [300, 340];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const s = skinOf(ch, skin);
  const glow = g.createRadialGradient(W * 0.5, H * 0.45, 4, W * 0.5, H * 0.5, W * 0.62);
  glow.addColorStop(0, css(s.glow, bust ? 0.42 : 0.3));
  glow.addColorStop(1, css(s.glow, 0));
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  const pen = canvasPen(g);
  const pose = bust ? IDLE : CLIPS[PORTRAIT_POSE[ch] ?? 'p1']!.s;
  const j = solve(pose, 1);
  const k = bust ? 2.5 : 2.5;
  const [x, y] = bust ? [W * 0.42, H * 1.95] : [W * 0.44, H * 0.95];
  const neck: [number, number] = [x + j.neck[0] * k, y + j.neck[1] * k];
  const tails = s.acc === 'scarf' || s.acc === 'band' ? Array.from({ length: 5 }, (_, i): [number, number] => [neck[0] - i * 15, neck[1] - (s.acc === 'band' ? 34 : 0) + Math.sin(i * 1.2) * 7]) : undefined;
  if (!bust)
    for (const [off, al] of [[-46, 0.1], [-24, 0.2]] as const) drawStickman(pen, j, { ...s, acc: 'none' }, x + off, y, 1, { k, alpha: al, line: s.glow });
  g.shadowColor = css(s.glow, 0.9);
  g.shadowBlur = 16;
  drawStickman(pen, j, s, x, y, 1, { k, tails, heavy: ch === 1 });
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}
