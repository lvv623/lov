/** Computergegner. Erzeugt nur Tastendrücke, spielt also nach denselben Regeln wie Menschen. */
import { CHARACTERS } from '../data/characters';
import { MOVES, PROJECTILES } from '../data/moves';
import { alive, hitbox } from './world';
import { BTN, PHASE, St, type Fighter, type MatchConfig, type World } from './types';

export interface BotMind {
  level: number;
  rng: number;
  /** Aktueller Plan und Restdauer. */
  hold: number;
  holdT: number;
  tap: number;
  wait: number;
  seenAttack: number;
  /** Deckung noch so viele Ticks halten. */
  guard: number;
}
export const newMind = (level: number, seed: number): BotMind => ({ level, rng: (seed * 2654435761) >>> 0 || 1, hold: 0, holdT: 0, tap: 0, wait: 0, seenAttack: -1, guard: 0 });

function rnd(m: BotMind): number {
  m.rng = (Math.imul(m.rng, 1664525) + 1013904223) >>> 0;
  return m.rng / 4294967296;
}
/** Reaktionszeit, Blockchance, Aggression, Combo-Chance je Stufe. */
const SKILL = [
  { react: 20, block: 0.14, parry: 0, aggro: 0.35, combo: 0.35, special: 0.15 },
  { react: 9, block: 0.42, parry: 0.06, aggro: 0.6, combo: 0.7, special: 0.35 },
  { react: 3, block: 0.72, parry: 0.24, aggro: 0.85, combo: 0.95, special: 0.6 },
];

export function botInput(c: MatchConfig, w: World, f: Fighter, m: BotMind): number {
  if (w.phase !== PHASE.FIGHT || !alive(f)) return 0;
  const k = SKILL[Math.max(0, Math.min(2, m.level - 1))]!;
  // Eine Taste immer nur einen Tick halten, damit sie als neuer Druck zählt.
  if (m.tap) {
    const t = m.tap;
    m.tap = 0;
    return t | (m.holdT > 0 ? m.hold & (BTN.LEFT | BTN.RIGHT | BTN.DOWN) : 0);
  }
  let tgt: Fighter | undefined;
  let bd = Infinity;
  for (const o of w.f) {
    if (o.team === f.team || !alive(o)) continue;
    const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * 1.4 + (o.st === St.Down ? 120 : 0);
    if (d < bd) {
      bd = d;
      tgt = o;
    }
  }
  if (!tgt) return 0;
  const dx = tgt.x - f.x;
  const dy = tgt.y - f.y;
  const ax = Math.abs(dx);
  const toward = dx >= 0 ? BTN.RIGHT : BTN.LEFT;
  const away = dx >= 0 ? BTN.LEFT : BTN.RIGHT;
  const tap = (b: number, dir = 0) => {
    m.hold = dir;
    m.holdT = 2;
    m.tap = 0;
    return b | dir;
  };

  // Gefahrenzone zuerst verlassen.
  if (c.mode === 'royale' && Math.abs(f.x - w.zoneX) > w.zoneR - 60) {
    const dir = w.zoneX > f.x ? BTN.RIGHT : BTN.LEFT;
    const jump = Math.abs(f.vx) < 1 || gapAhead(c, f, dir === BTN.RIGHT ? 1 : -1);
    return dir | (jump && w.tick % 20 < 10 ? BTN.JUMP : 0);
  }
  // Combo fortsetzen.
  if (f.st === St.Attack) {
    const mv = MOVES[f.mv]!;
    if (f.conn && f.t === mv.s + mv.a && rnd(m) < k.combo) {
      if (f.met >= 100 && rnd(m) < 0.5) return BTN.ULT;
      if (mv.id === 'up') return BTN.JUMP;
      if (mv.next && rnd(m) < 0.75) return mv.next[0] === 'k' ? BTN.KICK : mv.next === 'ak' ? BTN.KICK : BTN.PUNCH;
      if (f.cd <= 0 && f.sta > 25 && rnd(m) < k.special) return BTN.SPECIAL;
      return rnd(m) < 0.5 ? BTN.KICK : BTN.HEAVY;
    }
    return 0;
  }
  if (f.st === St.Grabbed) return rnd(m) < k.parry * 0.5 ? BTN.GRAB : 0;
  if (f.st === St.Hit || f.st === St.Stagger || f.st === St.Down) return 0;

  // Über einem Abgrund oder einer Gefahr: zum nächsten sicheren Boden retten.
  if (!f.ground && !safeAt(c, f, f.x)) {
    const dir = safeDir(c, f, dx >= 0 ? 1 : -1, Math.abs(f.vx) > 2 ? Math.sign(f.vx) : 0);
    const key = dir > 0 ? BTN.RIGHT : BTN.LEFT;
    if (f.vy > 3 && f.jumps > 0) return w.tick % 2 ? key | BTN.JUMP : key;
    if (f.vy > 5 && f.airDash && f.sta > 16) return w.tick % 2 ? key | BTN.DASH : key;
    return key | (f.vy < 0 ? BTN.JUMP : 0);
  }
  // Verteidigung: auf sichtbare Angriffe mit Verzögerung reagieren.
  const threat = incoming(w, f);
  if (threat && f.ground) {
    if (m.seenAttack < 0) m.seenAttack = rnd(m) < k.block ? k.react * (0.6 + rnd(m) * 0.6) : 999;
    m.seenAttack--;
    if (m.seenAttack <= 0) {
      const face = threat > 0 ? BTN.RIGHT : BTN.LEFT;
      m.guard = 14 + Math.floor(rnd(m) * 16);
      return BTN.BLOCK | face;
    }
  } else m.seenAttack = -1;
  if (m.guard > 0 && f.ground) {
    m.guard--;
    return BTN.BLOCK | toward;
  }
  if (f.st === St.Block && !threat) return 0;

  if (m.holdT > 0) {
    m.holdT--;
    return steer(c, w, f, m);
  }
  if (m.wait > 0) {
    m.wait--;
    return 0;
  }
  const r = rnd(m);
  const close = ax < 92 && Math.abs(dy) < 70;
  if (close) {
    if (rnd(m) > k.aggro * 0.5) {
      m.wait = Math.floor(rnd(m) * (k.react + 5));
      if (rnd(m) < 0.3) {
        m.hold = away;
        m.holdT = 14;
      }
      return 0;
    }
    if (!f.ground) return tap(r < 0.5 ? BTN.PUNCH : BTN.KICK, toward);
    if (f.met >= 100 && r < 0.5) return tap(BTN.ULT, toward);
    if (tgt.st === St.Block && r < 0.45) return tap(BTN.GRAB, toward);
    if (r < 0.34) return tap(BTN.PUNCH, toward);
    if (r < 0.54) return tap(BTN.KICK, toward);
    if (r < 0.64) return tap(BTN.PUNCH | BTN.DOWN, toward);
    if (r < 0.73) return tap(BTN.KICK | BTN.DOWN, toward);
    if (r < 0.84) return tap(BTN.HEAVY, toward);
    if (r < 0.92) return tap(BTN.GRAB, toward);
    return f.cd <= 0 ? tap(BTN.SPECIAL, toward) : tap(BTN.PUNCH, toward);
  }
  // Ziel deutlich höher oder tiefer: springen bzw. durchfallen.
  if (dy < -90 && ax < 320 && f.ground && r < 0.4) return tap(BTN.JUMP, toward);
  if (dy < -60 && !f.ground && f.vy > 1 && f.jumps > 0 && r < 0.25) return tap(BTN.JUMP, toward);
  if (dy > 90 && f.plat >= 0 && ax < 260 && r < 0.3) return BTN.DOWN | BTN.JUMP;
  if (!f.ground && f.vy > 0 && ax < 150 && dy > 40 && r < 0.3) return tap(BTN.KICK | BTN.DOWN, toward);
  if (ax < 560 && ax > 130 && f.cd <= 0 && f.sta > 30 && Math.abs(dy) < 110 && r < k.special * 0.1) return tap(BTN.SPECIAL, toward);
  if (ax < 420 && f.met >= 100 && Math.abs(dy) < 110 && r < 0.06 * m.level) return tap(BTN.ULT, toward);
  if (ax > 200 && ax < 480 && f.ground && f.sta > 40 && r < 0.05 * m.level) {
    m.tap = BTN.KICK;
    m.holdT = 0;
    return BTN.DASH | toward;
  }
  m.hold = r < 0.07 ? away : toward;
  m.holdT = 4 + Math.floor(rnd(m) * 8);
  return steer(c, w, f, m);
}

/** Läuft in die geplante Richtung, springt über Lücken und Hindernisse, bleibt vor zu breiten Lücken stehen. */
function steer(c: MatchConfig, w: World, f: Fighter, m: BotMind): number {
  const dir = m.hold & BTN.RIGHT ? 1 : m.hold & BTN.LEFT ? -1 : 0;
  if (!dir) return m.hold;
  const blocked = Math.abs(f.vx) < 0.8 && w.tick % 24 < 12;
  if (!f.ground) return m.hold | (f.vy < 0 || (blocked && f.vy > 2) ? BTN.JUMP : 0);
  if (gapAhead(c, f, dir)) {
    for (let d = 90; d <= 400; d += 30) if (safeAt(c, f, f.x + dir * d)) return m.hold | BTN.JUMP;
    return 0;
  }
  return blocked && f.t > 3 ? m.hold | BTN.JUMP : m.hold;
}

/** Liegt unter der Stelle x Boden ohne Lava oder Stacheln? */
function safeAt(c: MatchConfig, f: Fighter, x: number): boolean {
  if (x < 20 || x > c.map.w - 20) return false;
  let top = Infinity;
  for (const p of c.map.plats) if (p.t !== 'moving' && x > p.x - 8 && x < p.x + p.w + 8 && p.y >= f.y - 20 && p.y < top) top = p.y;
  if (top === Infinity) return false;
  return !c.map.objs.some((o) => (o.t === 'spikes' || o.t === 'lava') && x > o.x - 14 && x < o.x + o.w + 14 && o.y < top + 4 && o.y > f.y - 40);
}
function safeDir(c: MatchConfig, f: Fighter, prefer: number, moving: number): number {
  for (let d = 20; d < 900; d += 25) {
    const r = safeAt(c, f, f.x + d);
    const l = safeAt(c, f, f.x - d);
    if (r && l) return moving || prefer;
    if (r) return 1;
    if (l) return -1;
  }
  return prefer;
}

/** Kommt gerade ein Angriff an? Liefert die Richtung zur Quelle. */
function incoming(w: World, f: Fighter): number {
  for (const o of w.f) {
    if (o.team === f.team || o.st !== St.Attack) continue;
    const m = MOVES[o.mv]!;
    if (!m.box || o.t >= m.s + m.a) continue;
    const reach = (hitbox(o)?.w ?? m.box.w) / 2 + Math.abs(m.box.x) + 40;
    const d = o.x - f.x;
    if (Math.abs(d) < reach && Math.abs(o.y - f.y) < 110 && Math.sign(-d) === o.dir) return Math.sign(d) || 1;
  }
  for (const p of w.p) {
    if (p.team === f.team || PROJECTILES[p.k]!.slow) continue;
    const d = p.x - f.x;
    if (Math.abs(d) < 190 && Math.abs(p.y - (f.y - 50)) < 90 && p.vx * d < 0) return Math.sign(d) || 1;
  }
  return 0;
}

/** Fehlt vor der Figur der Boden oder lauert dort eine Gefahr? */
function gapAhead(c: MatchConfig, f: Fighter, dir: number): boolean {
  if (!dir || !f.ground) return false;
  const x = f.x + dir * 70;
  if (x < 20 || x > c.map.w - 20) return false;
  for (const o of c.map.objs) {
    if ((o.t === 'spikes' || o.t === 'lava') && x > o.x && x < o.x + o.w && o.y >= f.y - 20 && o.y < f.y + 160) return true;
    if ((o.t === 'crate' || o.t === 'barrel') && Math.abs(x - dir * 30 - (o.x + o.w / 2)) < 50 && o.y < f.y && o.y + o.h >= f.y - 10) return true;
  }
  return !c.map.plats.some((p) => x > p.x && x < p.x + p.w && p.y >= f.y - 5 && p.y < f.y + 140);
}

export const randomChar = (seed: number) => seed % CHARACTERS.length;
