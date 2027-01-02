/**
 * Deterministische Kampfsimulation mit 60 Ticks pro Sekunde.
 * Läuft unverändert im Browser (lokaler Kampf, Vorhersage, Replay) und auf dem Server (maßgeblich).
 * Regeln: kein Math.random, keine trigonometrischen Funktionen, kein Datum – sonst laufen Replays auseinander.
 */
import { CHARACTERS } from '../data/characters';
import { MOVES, MOVE_ID, PROJECTILES, PROJ_ID, type Move, type ProjDef } from '../data/moves';
import { BTN, EV, PHASE, St, TICK_RATE, type Fighter, type GameEvent, type MatchConfig, type Platform, type Projectile, type Stats, type World } from './types';

export const G = 0.78;
export const BODY_W = 17;
export const BODY_H = 98;
export const MAX_STA = 100;
const RUN = 6.1;
const JUMP = 15.4;
const AIR_JUMP = 13.8;
const DASH_V = 14;
const DASH_T = 12;
const MAX_FALL = 17;
const BUFFER = 9;
const PARRY_WINDOW = 8;
const COUNTDOWN = 150;
const ROUND_END = 300;
const RESPAWN = 180;
const ACTIONS = BTN.JUMP | BTN.PUNCH | BTN.KICK | BTN.HEAVY | BTN.DASH | BTN.GRAB | BTN.SPECIAL | BTN.ULT;
/** Reihenfolge, falls mehrere Tasten im selben Tick gedrückt werden. */
const PRIORITY = [BTN.ULT, BTN.SPECIAL, BTN.GRAB, BTN.HEAVY, BTN.KICK, BTN.PUNCH, BTN.DASH, BTN.JUMP];

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const sign = (v: number) => (v < 0 ? -1 : 1);

export function rand(w: World): number {
  // mulberry32
  w.rng = (w.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(w.rng ^ (w.rng >>> 15), 1 | w.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function platformPos(p: Platform, mt: number): { x: number; y: number } {
  if (p.t !== 'moving' || !p.per) return p;
  const ph = (mt % p.per) / p.per;
  let s = ph < 0.5 ? ph * 2 : 2 - ph * 2;
  s = s * s * (3 - 2 * s);
  return { x: p.x + (p.dx ?? 0) * s, y: p.y + (p.dy ?? 0) * s };
}

const emptyStats = (): Stats => ({ dealt: 0, recv: 0, hits: 0, attacks: 0, kills: 0, deaths: 0, parries: 0, blocks: 0, throws: 0, specials: 0, ults: 0, maxCombo: 0 });

export const isElimination = (c: MatchConfig) => c.mode === 'duel' || c.mode === 'team2' || c.mode === 'team3';
const fighting = (w: World) => w.phase === PHASE.FIGHT;
export const alive = (f: Fighter) => !f.out && f.st !== St.KO;

export function createWorld(c: MatchConfig): World {
  const teams = Math.max(...c.players.map((p) => p.team)) + 1;
  const w: World = {
    tick: 0, mt: 0, rng: c.seed | 0, phase: PHASE.COUNTDOWN, pt: 0, slow: 0, round: 1, wins: new Array(teams).fill(0), clock: c.time * TICK_RATE,
    lastWin: -1, winner: -1, nextId: 1, zoneX: c.map.w / 2, zoneR: c.map.w, f: [], p: [], o: [], pick: [], ev: [], stats: c.players.map(emptyStats),
  };
  c.players.forEach((p, i) => {
    w.f.push({
      i, team: p.team, ch: p.ch, x: 0, y: 0, vx: 0, vy: 0, dir: 1, hp: 1, sta: MAX_STA, met: 0, st: St.Idle, t: 0, mv: -1, hitMask: 0, conn: 0, dur: 0, stop: 0,
      inv: 0, ground: 0, plat: -1, drop: 0, jumps: 1, airDash: 1, prev: 0, buf: 0, bufT: 0, cd: 0, dashCd: 0, staWait: 0, parryLock: 99, combo: 0, comboDmg: 0, taken: 0,
      link: -1, kd: 0, resp: 0, lastBy: -1, lastByT: 0, kills: 0, deaths: 0, out: 0, place: 0, slowT: 0, port: 0, haz: 0, gone: 0,
    });
  });
  if (c.mode === 'royale') w.zoneX = c.map.w * (0.3 + 0.4 * rand(w));
  resetRound(c, w);
  return w;
}

function spawnPoint(c: MatchConfig, w: World, f: Fighter): { x: number; y: number } {
  const s = c.map.spawns;
  if (isElimination(c)) {
    // Team 0 bekommt gerade, Team 1 ungerade Spawnpunkte.
    const mates = w.f.filter((o) => o.team === f.team && o.i < f.i).length;
    return s[(mates * 2 + f.team) % s.length]!;
  }
  return s[(f.i + (c.seed >>> 3)) % s.length]!;
}

function placeFighter(c: MatchConfig, w: World, f: Fighter, at: { x: number; y: number }) {
  f.x = at.x;
  f.y = at.y;
  f.dir = at.x < c.map.w / 2 ? 1 : -1;
  f.vx = f.vy = 0;
  f.hp = CHARACTERS[f.ch]!.hp;
  f.sta = MAX_STA;
  f.cd = f.dashCd = f.staWait = f.stop = f.drop = f.combo = f.comboDmg = f.taken = f.kd = f.resp = f.slowT = f.port = f.haz = f.bufT = f.buf = 0;
  f.jumps = f.airDash = 1;
  f.lastBy = f.link = f.plat = -1;
  f.lastByT = 0;
  f.parryLock = 99;
  f.ground = 1;
  f.inv = 0;
  set(f, St.Idle);
}

export function resetRound(c: MatchConfig, w: World) {
  w.phase = PHASE.COUNTDOWN;
  w.pt = 0;
  w.slow = 0;
  w.clock = c.time * TICK_RATE;
  w.p = [];
  w.pick = [];
  w.o = c.map.objs.map((o) => ({ hp: o.t === 'barrel' ? 8 : o.t === 'crate' ? 26 : 1, t: 0 }));
  for (const f of w.f) {
    placeFighter(c, w, f, spawnPoint(c, w, f));
    f.out = f.gone;
    f.place = 0;
    if (f.gone) {
      f.hp = 0;
      set(f, St.KO);
    }
  }
}

function set(f: Fighter, st: St, dur = 0) {
  f.st = st;
  f.t = 0;
  f.dur = dur;
  f.mv = -1;
}
const emit = (w: World, e: GameEvent) => void w.ev.push(e);
const free = (f: Fighter) => set(f, f.ground ? St.Idle : St.Air);

function spend(f: Fighter, v: number): boolean {
  if (f.sta < v) return false;
  f.sta -= v;
  f.staWait = 32;
  return true;
}

function startMove(c: MatchConfig, w: World, f: Fighter, id: number, input: number): boolean {
  const m = MOVES[id]!;
  // Leichte Angriffe gehen immer, kosten aber, was noch da ist.
  if (m.rank <= 2.5 && m.rank > 0) {
    f.sta = Math.max(0, f.sta - m.cost);
    f.staWait = 24;
  } else if (!spend(f, m.cost)) return false;
  if (input & BTN.LEFT && !(input & BTN.RIGHT)) f.dir = -1;
  else if (input & BTN.RIGHT && !(input & BTN.LEFT)) f.dir = 1;
  set(f, St.Attack);
  f.mv = id;
  f.hitMask = 0;
  f.conn = 0;
  f.bufT = 0;
  const st = w.stats[f.i];
  if (st && fighting(w)) {
    st.attacks++;
    if (m.rank === 4) st.specials++;
    if (m.rank === 5) st.ults++;
  }
  if (m.rank === 5) {
    f.met = 0;
    emit(w, [EV.ULT, f.x, f.y - 60, f.i, id, 0]);
    // Kurzer Moment Stillstand für alle anderen: Auftakt der Ultimate.
    if (c.mode !== 'royale') for (const o of w.f) if (o !== f && alive(o)) o.stop = Math.max(o.stop, 12);
  } else if (m.rank === 4) {
    f.cd = CHARACTERS[f.ch]!.specialCd;
    emit(w, [EV.SPECIAL, f.x, f.y - 60, f.i, id, 0]);
  }
  return true;
}

/** Versucht die gepufferte Aktion. `minRank`: nur Angriffe mit höherem Rang (Abbruch nach Treffer). */
function tryAction(c: MatchConfig, w: World, f: Fighter, input: number, minRank: number, next?: string): boolean {
  if (f.bufT <= 0) return false;
  const ch = CHARACTERS[f.ch]!;
  const down = (input & BTN.DOWN) !== 0;
  const go = (id: number) => {
    const m = MOVES[id]!;
    if (m.rank <= minRank && m.id !== next) return false;
    return startMove(c, w, f, id, input);
  };
  switch (f.buf) {
    case BTN.ULT:
      return f.met >= 100 && go(ch.ult);
    case BTN.SPECIAL:
      return f.cd <= 0 && go(ch.special);
    case BTN.GRAB:
      return minRank < 0 && f.ground === 1 && go(MOVE_ID.grab!);
    case BTN.HEAVY:
      return go(f.ground ? MOVE_ID.heavy! : MOVE_ID.ah!);
    case BTN.KICK:
      if (next === 'k2') return go(MOVE_ID.k2!);
      return go(f.ground ? (down ? MOVE_ID.sweep! : MOVE_ID.k1!) : down ? MOVE_ID.dive! : MOVE_ID.ak!);
    case BTN.PUNCH:
      if (next === 'p2' || next === 'p3') if (!down) return go(MOVE_ID[next]!);
      return go(f.ground ? (down ? MOVE_ID.up! : MOVE_ID.p1!) : MOVE_ID.ap!);
    case BTN.DASH: {
      if (minRank >= 0 || f.dashCd > 0 || (!f.ground && !f.airDash) || !spend(f, 15)) return false;
      if (input & BTN.LEFT && !(input & BTN.RIGHT)) f.dir = -1;
      else if (input & BTN.RIGHT && !(input & BTN.LEFT)) f.dir = 1;
      if (!f.ground) f.airDash = 0;
      set(f, St.Dash);
      f.inv = Math.max(f.inv, 8);
      f.dashCd = 34;
      f.bufT = 0;
      emit(w, [EV.DASH, f.x, f.y - 40, f.i, f.dir, 0]);
      return true;
    }
    case BTN.JUMP:
      return minRank < 0 && jump(w, f, input);
  }
  return false;
}

function jump(w: World, f: Fighter, input: number): boolean {
  const ch = CHARACTERS[f.ch]!;
  if (f.ground) {
    if (input & BTN.DOWN && f.plat >= 0) {
      // Durch Einwegplattform nach unten.
      f.drop = 12;
      f.ground = 0;
      f.plat = -1;
      f.vy = 2;
      set(f, St.Air);
      f.bufT = 0;
      return true;
    }
    f.vy = -JUMP * ch.jump;
  } else if (f.jumps > 0) {
    f.jumps--;
    f.vy = -AIR_JUMP * ch.jump;
  } else return false;
  f.ground = 0;
  f.plat = -1;
  f.bufT = 0;
  set(f, St.Air);
  emit(w, [EV.JUMP, f.x, f.y, f.i, 0, 0]);
  return true;
}

/** Ein Tick für eine Figur, ohne Treffer. Wird auch für die Vorhersage im Client verwendet. */
export function stepFighter(c: MatchConfig, w: World, f: Fighter, input: number, predict = false) {
  const pressed = input & ~f.prev;
  f.prev = input;
  if (f.gone) return;
  const act = pressed & ACTIONS;
  if (act) {
    f.buf = PRIORITY.find((b) => act & b)!;
    f.bufT = BUFFER;
  } else if (f.bufT > 0) f.bufT--;
  if (f.stop > 0) {
    f.stop--;
    return;
  }
  if (f.inv > 0) f.inv--;
  if (f.cd > 0) f.cd--;
  if (f.dashCd > 0) f.dashCd--;
  if (f.drop > 0) f.drop--;
  if (f.slowT > 0) f.slowT--;
  if (f.port > 0) f.port--;
  if (f.haz > 0) f.haz--;
  if (f.lastByT > 0) f.lastByT--;
  if (f.parryLock < 99) f.parryLock++;
  if (f.staWait > 0) f.staWait--;
  else if (f.st !== St.Block && f.st !== St.KO) f.sta = Math.min(MAX_STA, f.sta + 0.55);

  const ch = CHARACTERS[f.ch]!;
  const slow = f.slowT > 0 ? 0.55 : 1;
  const want = (input & BTN.RIGHT ? 1 : 0) - (input & BTN.LEFT ? 1 : 0);
  let gravity = G;
  f.t++;

  switch (f.st) {
    case St.Idle:
    case St.Run:
    case St.Air: {
      if (tryAction(c, w, f, input, -1)) break;
      if (input & BTN.BLOCK && f.ground && f.sta > 5) {
        // dur = 1: dieser Block darf parieren.
        const canParry = f.parryLock > 22 ? 1 : 0;
        set(f, St.Block, canParry);
        break;
      }
      if (want) f.dir = want;
      const target = want * RUN * ch.speed * slow;
      f.vx += clamp(target - f.vx, f.ground ? -1.15 : -0.5, f.ground ? 1.15 : 0.5);
      if (!f.ground) {
        if (f.st !== St.Air) set(f, St.Air);
        // Kürzer drücken = niedriger springen; nach unten = schneller fallen.
        if (f.vy < -5 && !(input & BTN.JUMP)) f.vy += 0.7;
        if (input & BTN.DOWN) gravity += 0.5;
      } else {
        const st = want ? St.Run : St.Idle;
        if (f.st !== st) set(f, st);
      }
      break;
    }
    case St.Attack: {
      const m = MOVES[f.mv]!;
      stepMove(c, w, f, m, input, predict);
      if (m.noGravity && f.t < m.s + m.a) {
        gravity = 0;
        f.vy *= 0.6;
      }
      break;
    }
    case St.Block:
      f.vx *= 0.7;
      f.sta -= 0.14;
      if (!(input & BTN.BLOCK) || !f.ground) {
        f.parryLock = 0;
        free(f);
      } else if (f.bufT > 0 && (f.buf === BTN.GRAB || f.buf === BTN.JUMP || f.buf === BTN.DASH)) {
        if (tryAction(c, w, f, input, -1)) f.parryLock = 0;
      } else if (f.sta <= 0) guardBreak(w, f);
      if (want && f.st === St.Block) f.dir = want;
      break;
    case St.BlockStun:
      f.vx *= 0.88;
      if (f.t >= f.dur) set(f, input & BTN.BLOCK && f.ground ? St.Block : f.ground ? St.Idle : St.Air);
      break;
    case St.Dash:
      f.vx = f.dir * DASH_V * ch.speed * slow;
      f.vy = 0;
      gravity = 0;
      if (f.t > 3 && f.bufT > 0) {
        if (f.ground && (f.buf === BTN.PUNCH || f.buf === BTN.KICK)) {
          startMove(c, w, f, MOVE_ID.dashatk!, input);
          break;
        }
        if (f.buf !== BTN.DASH && tryAction(c, w, f, input, -1)) break;
      }
      if (f.t >= DASH_T) {
        f.vx *= 0.45;
        free(f);
      }
      break;
    case St.Hit:
      if (f.ground) f.vx *= 0.9;
      if (f.t >= f.dur && (!f.kd || f.ground)) {
        if (f.kd) set(f, St.Down);
        else {
          f.taken = 0;
          free(f);
        }
      }
      break;
    case St.Down:
      f.vx *= 0.85;
      f.taken = 0;
      f.inv = Math.max(f.inv, 2);
      if (f.t >= 40 || (f.t >= 20 && input & (ACTIONS | BTN.LEFT | BTN.RIGHT))) {
        free(f);
        f.inv = 14;
      }
      break;
    case St.Stagger:
      f.vx *= 0.86;
      if (f.t >= f.dur) free(f);
      break;
    case St.Throw:
      f.vx = 0;
      if (!predict) stepThrow(c, w, f, input);
      else if (f.t > 40) free(f);
      break;
    case St.Grabbed:
      // Position setzt der Werfer.
      if (!predict) {
        const a = w.f[f.link];
        if (!a || a.st !== St.Throw || a.link !== f.i) {
          f.link = -1;
          free(f);
        }
      }
      return;
    case St.KO:
      if (f.ground) f.vx *= 0.9;
      if (!predict && f.resp > 0 && --f.resp === 0 && !f.gone) respawn(c, w, f);
      break;
    case St.Win:
      f.vx *= 0.8;
      if (!f.ground) break;
  }
  move(c, w, f, gravity);
  if (f.st !== St.KO) touchObjects(c, w, f, predict);
}

function stepMove(c: MatchConfig, w: World, f: Fighter, m: Move, input: number, predict: boolean) {
  const end = m.s + m.a + m.r;
  if (f.t === m.s && m.rank < 4) emit(w, [EV.SWING, f.x + f.dir * 30, f.y - 60, f.i, f.mv, 0]);
  if (m.inv && f.t >= m.inv[0] && f.t <= m.inv[1]) f.inv = Math.max(f.inv, 2);
  if (m.tele && f.t === m.tele.at && !predict) {
    const tgt = nearestEnemy(w, f, m.tele.range);
    if (tgt) {
      emit(w, [EV.TELEPORT, f.x, f.y - 50, f.i, 0, 0]);
      f.x = clamp(tgt.x - tgt.dir * 54, BODY_W, c.map.w - BODY_W);
      f.y = tgt.y - 1;
      f.ground = 0;
      f.plat = -1;
      f.vy = 0;
      f.dir = tgt.x >= f.x ? 1 : -1;
      emit(w, [EV.TELEPORT, f.x, f.y - 50, f.i, 1, 0]);
    }
  }
  if (m.heal && f.t === m.s) f.hp = Math.min(CHARACTERS[f.ch]!.hp, f.hp + m.heal);
  let driven = false;
  for (const v of m.vel ?? [])
    if (f.t === v.at) {
      if (v.vx !== undefined) f.vx = f.dir * v.vx;
      if (v.vy !== undefined) {
        f.vy = v.vy;
        if (v.vy < 0) {
          f.ground = 0;
          f.plat = -1;
        }
      }
      driven = true;
    }
  if (!predict)
    for (const s of m.spawn ?? []) if (f.t === s.at) spawnProj(w, PROJ_ID[s.proj]!, f, f.x + f.dir * s.x, f.y - s.y, f.dir * s.vx, s.vy);
  if (m.multi && f.t > m.s && f.t < m.s + m.a && (f.t - m.s) % m.multi === 0) f.hitMask = 0;

  if (!driven && f.ground && !(m.noGravity && f.t < m.s + m.a)) f.vx *= f.t < m.s ? 0.84 : 0.88;
  else if (!f.ground && m.air && !m.untilLand) {
    const want = (input & BTN.RIGHT ? 1 : 0) - (input & BTN.LEFT ? 1 : 0);
    f.vx += clamp(want * RUN - f.vx, -0.3, 0.3);
  }

  const landed = f.ground && (m.air || m.untilLand);
  if (m.untilLand && landed && f.t > m.s + 4 && f.t < m.s + m.a) f.t = m.s + m.a;
  else if (m.air && !m.untilLand && landed && f.t > 2) {
    // Landung beendet Luftangriffe; der schwere behält seine Erholung.
    if (m.id !== 'ah' || f.t > end - 6) return free(f);
    if (f.t < m.s + m.a) f.t = m.s + m.a;
  }
  // Abbrüche: nach Treffer/Block in höheren Rang, Schlagketten auch ohne Treffer in der Erholung.
  if (f.bufT > 0 && f.t > m.s) {
    if (f.conn) {
      if (m.id === 'up' && f.conn === 1 && f.buf === BTN.JUMP) {
        f.jumps = Math.max(f.jumps, 1);
        if (jump(w, f, input)) return;
      }
      if (tryAction(c, w, f, input, m.rank, m.next)) return;
    } else if (m.next && m.rank <= 2 && f.t > m.s + m.a + 1 && tryAction(c, w, f, input, 99, m.next)) return;
  }
  if (f.t >= end) free(f);
}

function nearestEnemy(w: World, f: Fighter, range: number): Fighter | undefined {
  let best: Fighter | undefined;
  let bd = range * range;
  for (const o of w.f) {
    if (o.team === f.team || !alive(o) || o.resp > 0) continue;
    const d = (o.x - f.x) * (o.x - f.x) + (o.y - f.y) * (o.y - f.y);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}

function stepThrow(c: MatchConfig, w: World, f: Fighter, input: number) {
  const v = w.f[f.link];
  const held = v && v.st === St.Grabbed && v.link === f.i;
  if (held && f.t <= 22) {
    // Griff lösen, wenn der Gegner rechtzeitig selbst greift.
    if (f.t < 14 && v.bufT > 0 && v.buf === BTN.GRAB) {
      for (const [a, d] of [[f, -f.dir], [v, f.dir]] as const) {
        free(a);
        a.vx = d * 7;
        a.link = -1;
        a.inv = 10;
      }
      v.bufT = 0;
      emit(w, [EV.TECH, (f.x + v.x) / 2, f.y - 60, f.i, v.i, 0]);
      return;
    }
    v.x = clamp(f.x + f.dir * 34, BODY_W, c.map.w - BODY_W);
    v.y = f.y - (f.t > 8 ? Math.min(34, (f.t - 8) * 4) : 0);
    v.vx = v.vy = 0;
    v.ground = 0;
    v.dir = -f.dir;
    if (f.t === 22) {
      const back = f.dir > 0 ? input & BTN.LEFT : input & BTN.RIGHT;
      if (back) f.dir = -f.dir;
      const up = input & BTN.JUMP;
      const st = w.stats[f.i]!;
      if (fighting(w)) st.throws++;
      v.link = -1;
      v.inv = 0;
      set(v, St.Air);
      emit(w, [EV.THROW, v.x, v.y - 50, f.i, v.i, f.dir]);
      hit(c, w, f, v, { dmg: 13, kx: up ? 3 : 13, ky: up ? -14 : -7, stun: 34, stop: 9, kd: true, rank: 3, unblockable: true }, f.dir, v.x, v.y - 50);
      f.link = -1;
    }
  } else if (!held && f.t < 22) {
    f.link = -1;
    return free(f);
  }
  if (f.t >= 40) {
    f.link = -1;
    free(f);
  }
}

function guardBreak(w: World, f: Fighter) {
  f.sta = 0;
  f.staWait = 50;
  f.parryLock = 0;
  set(f, St.Stagger, 62);
  emit(w, [EV.GUARD_BREAK, f.x, f.y - 60, f.i, 0, 0]);
}

/** Bewegung und Kollision mit Plattformen, Kisten und Fässern. */
function move(c: MatchConfig, w: World, f: Fighter, gravity: number) {
  const map = c.map;
  const wasGround = f.ground;
  const fallV = f.vy;
  if (f.ground && f.plat >= 0) {
    const p = map.plats[f.plat];
    if (p?.t === 'moving') {
      const a = platformPos(p, w.mt - 1);
      const b = platformPos(p, w.mt);
      f.x += b.x - a.x;
      f.y = b.y;
    }
  }
  f.vy = Math.min(MAX_FALL + (f.st === St.Attack ? 8 : 0), f.vy + gravity);
  // waagerecht
  f.x += f.vx;
  if (f.x < BODY_W) {
    f.x = BODY_W;
    if (f.st === St.Hit && f.vx < -6) f.vx *= -0.45;
    else f.vx = 0;
  } else if (f.x > map.w - BODY_W) {
    f.x = map.w - BODY_W;
    if (f.st === St.Hit && f.vx > 6) f.vx *= -0.45;
    else f.vx = 0;
  }
  const side = (x: number, y: number, pw: number, ph: number) => {
    if (f.y > y + 0.5 && f.y - BODY_H < y + ph - 0.5 && f.x + BODY_W > x && f.x - BODY_W < x + pw) {
      f.x = f.x < x + pw / 2 ? x - BODY_W : x + pw + BODY_W;
      f.vx = f.st === St.Hit && Math.abs(f.vx) > 6 ? f.vx * -0.45 : 0;
    }
  };
  for (const p of map.plats) if (p.t === 'solid') side(p.x, p.y, p.w, p.h);
  map.objs.forEach((o, i) => (o.t === 'crate' || o.t === 'barrel') && w.o[i]!.hp > 0 && side(o.x, o.y, o.w, o.h));
  // senkrecht
  const oldY = f.y;
  f.y += f.vy;
  f.ground = 0;
  f.plat = -1;
  let landY = Infinity;
  let landP = -1;
  const top = (x: number, y: number, pw: number, slack: number, idx: number) => {
    if (f.vy >= 0 && f.x + BODY_W - 4 > x && f.x - BODY_W + 4 < x + pw && oldY <= y + slack && f.y >= y - 0.01 && y < landY) {
      landY = y;
      landP = idx;
    }
  };
  map.plats.forEach((p, i) => {
    if (p.t === 'solid') {
      top(p.x, p.y, p.w, 1, -1);
      if (f.vy < 0 && f.x + BODY_W > p.x && f.x - BODY_W < p.x + p.w && oldY - BODY_H >= p.y + p.h - 1 && f.y - BODY_H < p.y + p.h) {
        f.y = p.y + p.h + BODY_H;
        f.vy = 0;
      }
    } else if (!f.drop) {
      const pos = platformPos(p, w.mt);
      top(pos.x, pos.y, p.w, p.t === 'moving' ? 1 + Math.abs(pos.y - platformPos(p, w.mt - 1).y) : 1, i);
    }
  });
  map.objs.forEach((o, i) => (o.t === 'crate' || o.t === 'barrel') && w.o[i]!.hp > 0 && top(o.x, o.y, o.w, 1, -1));
  if (landY < Infinity) {
    f.y = landY;
    f.vy = 0;
    f.ground = 1;
    f.plat = landP;
    f.jumps = 1;
    f.airDash = 1;
    if (!wasGround && fallV > 3) emit(w, [EV.LAND, f.x, f.y, f.i, fallV, 0]);
    if (f.st === St.Air) set(f, St.Idle);
  }
}

function touchObjects(c: MatchConfig, w: World, f: Fighter, predict: boolean) {
  const objs = c.map.objs;
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i]!;
    if (o.t === 'crate' || o.t === 'barrel') continue;
    if (f.x + BODY_W < o.x || f.x - BODY_W > o.x + o.w || f.y < o.y || f.y - BODY_H > o.y + o.h) continue;
    if (o.t === 'pad') {
      if (f.vy >= 0 && f.st !== St.Hit && f.y >= o.y && f.y <= o.y + o.h + 4) {
        f.vy = -23;
        f.ground = 0;
        f.plat = -1;
        f.jumps = f.airDash = 1;
        if (f.st !== St.Attack) set(f, St.Air);
        emit(w, [EV.PAD, o.x + o.w / 2, o.y, f.i, 0, 0]);
      }
    } else if (o.t === 'portal') {
      const to = o.to === undefined ? undefined : objs[o.to];
      if (to && f.port <= 0) {
        emit(w, [EV.TELEPORT, f.x, f.y - 50, f.i, 2, 0]);
        f.x = to.x + to.w / 2;
        f.y = to.y + to.h;
        f.ground = 0;
        f.plat = -1;
        f.port = 70;
        emit(w, [EV.TELEPORT, f.x, f.y - 50, f.i, 2, 0]);
      }
    } else if (predict) continue;
    else if (o.t === 'heal') {
      const max = CHARACTERS[f.ch]!.hp;
      if (w.o[i]!.t <= 0 && f.hp < max) {
        f.hp = Math.min(max, f.hp + 35);
        w.o[i]!.t = 20 * TICK_RATE;
        emit(w, [EV.PICKUP, o.x + o.w / 2, o.y + o.h / 2, f.i, 0, 0]);
      }
    } else if (f.haz <= 0 && f.inv <= 0 && fighting(w)) {
      f.haz = 40;
      const lava = o.t === 'lava';
      damage(c, w, f, lava ? 16 : 13, -1);
      emit(w, [EV.HURT, f.x, f.y - 20, f.i, lava ? 1 : 0, 0]);
      if (f.st !== (St.KO as St)) {
        set(f, St.Hit, 16);
        f.kd = 0;
        f.vy = lava ? -18 : -12;
        f.ground = 0;
        f.plat = -1;
        f.jumps = f.airDash = 1;
      }
    }
  }
}

interface HitDef {
  dmg: number;
  kx: number;
  ky: number;
  stun: number;
  stop: number;
  kd?: boolean;
  rank: number;
  unblockable?: boolean;
  slow?: boolean;
  /** Projektiltreffer: Hitstop nur für das Opfer. */
  proj?: boolean;
}

/** Zieht Leben ab und löst gegebenenfalls das KO aus. */
function damage(c: MatchConfig, w: World, v: Fighter, d: number, by: number) {
  if (by >= 0 && by !== v.i) {
    v.lastBy = by;
    v.lastByT = 300;
  }
  if (!fighting(w)) return;
  const dealt = Math.min(d, v.hp);
  v.hp -= dealt;
  w.stats[v.i]!.recv += dealt;
  if (by >= 0 && by !== v.i) w.stats[by]!.dealt += dealt;
  if (v.hp <= 0.001) {
    if (c.mode === 'training') v.hp = CHARACTERS[v.ch]!.hp;
    else knockOut(c, w, v);
  }
}

function knockOut(c: MatchConfig, w: World, v: Fighter, quiet = false) {
  if (v.st === St.KO) return;
  releaseLinks(w, v);
  v.hp = 0;
  v.deaths++;
  w.stats[v.i]!.deaths++;
  const killer = v.lastByT > 0 && v.lastBy >= 0 ? w.f[v.lastBy] : undefined;
  if (killer && killer !== v && !quiet) {
    killer.kills++;
    w.stats[killer.i]!.kills++;
    if (c.mode === 'ffa' || c.mode === 'royale') killer.hp = Math.min(CHARACTERS[killer.ch]!.hp, killer.hp + 25);
  }
  set(v, St.KO);
  v.stop = 0;
  v.taken = 0;
  if (c.mode === 'ffa' && !v.gone) v.resp = RESPAWN;
  else {
    v.out = 1;
    v.place = w.f.filter((f) => !f.out).length + 1;
  }
  emit(w, [EV.KO, v.x, v.y - 50, v.i, killer ? killer.i : -1, 0]);
}

function releaseLinks(w: World, v: Fighter) {
  if (v.st === St.Throw || v.st === St.Grabbed) {
    const o = w.f[v.link];
    if (o && (o.st === St.Grabbed || o.st === St.Throw) && o.link === v.i) {
      o.link = -1;
      free(o);
    }
  }
  v.link = -1;
}

/** Ergebnis: 0 = nichts, 1 = Treffer, 2 = geblockt, 3 = pariert, 4 = Panzerung. */
function hit(c: MatchConfig, w: World, a: Fighter | undefined, v: Fighter, h: HitDef, dx: number, x: number, y: number): number {
  if (v.out || v.st === St.KO || v.inv > 0 || v.resp > 0) return 0;
  if (v.st === St.Grabbed && v.link !== a?.i) return 0;
  const sa = a && fighting(w) ? w.stats[a.i] : undefined;
  if (h.slow) {
    v.slowT = Math.max(v.slowT, 30);
    damage(c, w, v, h.dmg, a ? a.i : -1);
    emit(w, [EV.HURT, v.x, v.y - 30, v.i, 2, 0]);
    return 1;
  }
  const guarding = (v.st === St.Block || v.st === St.BlockStun) && dx === -v.dir;
  if (guarding && !h.unblockable) {
    const sv = w.stats[v.i]!;
    if (v.st === St.Block && v.dur === 1 && v.t <= PARRY_WINDOW) {
      v.met = Math.min(100, v.met + 18);
      v.sta = Math.min(MAX_STA, v.sta + 20);
      v.stop = 10;
      v.inv = 12;
      if (a && !h.proj) {
        set(a, St.Stagger, 52);
        a.stop = 14;
        a.vx = -dx * 5;
      }
      if (fighting(w)) sv.parries++;
      free(v);
      emit(w, [EV.PARRY, x, y, v.i, a ? a.i : -1, 0]);
      return 3;
    }
    if (fighting(w)) sv.blocks++;
    v.sta -= h.dmg * 1.35 + 2;
    v.staWait = 40;
    const chip = Math.min(h.dmg * 0.12, Math.max(0, v.hp - 1));
    damage(c, w, v, chip, a ? a.i : -1);
    v.vx = dx * (h.kx * 0.55 + 2);
    v.stop = Math.ceil(h.stop * 0.7);
    if (a && !h.proj) a.stop = v.stop;
    emit(w, [EV.BLOCK, x, y, v.i, a ? a.i : -1, h.dmg]);
    if (v.sta <= 0) guardBreak(w, v);
    else set(v, St.BlockStun, Math.ceil(h.stun * 0.55));
    return 2;
  }
  const mv = v.st === St.Attack ? MOVES[v.mv] : undefined;
  const power = a ? CHARACTERS[a.ch]!.power : 1;
  if (mv?.armor && h.rank < 4 && v.t < mv.s + mv.a) {
    const d = h.dmg * power * 0.75;
    if (v.hp > d) {
      damage(c, w, v, d, a ? a.i : -1);
      v.stop = a ? 5 : 0;
      if (a && !h.proj) a.stop = 7;
      if (sa) sa.hits++;
      emit(w, [EV.HIT, x, y, d, a ? a.i : -1, v.i]);
      return 4;
    }
  }
  releaseLinks(w, v);
  const combo = v.st === St.Hit || v.taken > 0 ? v.taken + 1 : 1;
  v.taken = combo;
  let scale = 1;
  for (let n = 1; n < combo; n++) scale *= 0.91;
  const d = h.dmg * power * Math.max(0.35, scale);
  const max = CHARACTERS[v.ch]!.hp;
  const k = (1 + (1 - v.hp / max) * 0.3) / CHARACTERS[v.ch]!.weight;
  v.vx = dx * h.kx * k;
  const air = !v.ground;
  v.vy = h.ky ? h.ky * (h.ky < 0 ? 0.5 + k * 0.5 : 1) : air ? -3 : 0;
  if (v.vy < 0) {
    v.ground = 0;
    v.plat = -1;
  }
  v.dir = -dx;
  v.stop = h.stop;
  if (a) {
    if (!h.proj) a.stop = h.stop;
    if (a !== v) {
      if (combo === 1) a.comboDmg = 0;
      a.combo = combo;
      a.comboDmg += d;
      a.met = Math.min(100, a.met + (h.rank === 5 ? 0 : d * 0.85));
    }
    if (sa) {
      sa.hits++;
      sa.maxCombo = Math.max(sa.maxCombo, combo);
    }
  }
  v.met = Math.min(100, v.met + d * 0.5);
  set(v, St.Hit, Math.ceil(h.stun * Math.max(0.5, 1 - 0.045 * (combo - 1))));
  v.kd = h.kd ? 1 : 0;
  emit(w, [EV.HIT, x, y, d, a ? a.i : -1, v.i]);
  damage(c, w, v, d, a ? a.i : -1);
  return 1;
}

const overlap = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
  Math.abs(ax - bx) * 2 < aw + bw && Math.abs(ay - by) * 2 < ah + bh;
/** Trefferfläche einer Figur: Mittelpunkt und Größe. */
export const hurtbox = (f: Fighter) => ({ x: f.x, y: f.y - 48, w: 42, h: 94 });
export function hitbox(f: Fighter) {
  const m = f.st === St.Attack ? MOVES[f.mv] : undefined;
  if (!m?.box || f.t < m.s || f.t >= m.s + m.a) return undefined;
  return { x: f.x + f.dir * m.box.x, y: f.y - m.box.y, w: m.box.w, h: m.box.h, m };
}

function resolveAttacks(c: MatchConfig, w: World) {
  // Erst alle Treffer sammeln, dann anwenden: gleichzeitige Angriffe treffen sich gegenseitig.
  const hits: [Fighter, Fighter, Move, number, number][] = [];
  for (const a of w.f) {
    const b = hitbox(a);
    if (!b || a.stop > 0) continue;
    hitObjects(c, w, b.x, b.y, b.w, b.h, b.m.dmg, a.i, a);
    for (const v of w.f) {
      if (v === a || v.team === a.team || a.hitMask & (1 << v.i) || v.out) continue;
      const u = hurtbox(v);
      if (!overlap(b.x, b.y, b.w, b.h, u.x, u.y, u.w, u.h)) continue;
      const cx = clamp(u.x, b.x - b.w / 2, b.x + b.w / 2);
      hits.push([a, v, b.m, (cx + u.x) / 2, clamp(b.y, v.y - 90, v.y - 8)]);
    }
  }
  for (const [a, v, m, x, y] of hits) {
    if (m.grab) {
      if (!v.ground || v.inv > 0 || v.st === St.Hit || v.st === St.Down || v.st === St.KO || v.st === St.Grabbed || v.st === St.Throw || a.st !== St.Attack) continue;
      releaseLinks(w, v);
      set(a, St.Throw);
      a.link = v.i;
      set(v, St.Grabbed);
      v.link = a.i;
      v.vx = v.vy = 0;
      emit(w, [EV.GRAB, x, y, a.i, v.i, 0]);
      continue;
    }
    // Wurde der Angreifer im selben Tick pariert, zählt der Rest nicht mehr.
    if (a.st === St.Stagger) continue;
    const dx = Math.abs(v.x - a.x) < 6 || m.id === 'judgement' ? a.dir : m.box!.x < 16 ? sign(v.x - a.x) : a.dir;
    const r = hit(c, w, a, v, m, dx, x, y);
    if (r && r !== 3) {
      a.hitMask |= 1 << v.i;
      a.conn = a.conn === 1 || r !== 2 ? 1 : 2;
    }
  }
}

function hitObjects(c: MatchConfig, w: World, x: number, y: number, bw: number, bh: number, dmg: number, own: number, a?: Fighter) {
  c.map.objs.forEach((o, i) => {
    const s = w.o[i]!;
    if ((o.t !== 'crate' && o.t !== 'barrel') || s.hp <= 0 || s.t > 0) return;
    if (!overlap(x, y, bw, bh, o.x + o.w / 2, o.y + o.h / 2, o.w, o.h)) return;
    s.hp -= dmg;
    s.t = 12;
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    if (a) a.stop = Math.max(a.stop, 3);
    if (s.hp > 0) return emit(w, [EV.BREAK, cx, cy, i, 0, 0]);
    s.hp = 0;
    s.t = c.mode === 'ffa' || c.mode === 'training' ? 20 * TICK_RATE : 0;
    emit(w, [EV.BREAK, cx, cy, i, 1, 0]);
    if (o.t === 'barrel') explode(c, w, cx, cy, 150, { dmg: 24, kx: 11, ky: -11, stun: 32, stop: 10, kd: true, rank: 4, proj: true }, own, -1);
    else if (rand(w) < 0.65) w.pick.push({ id: w.nextId++, k: Math.floor(rand(w) * 3), x: cx, y: o.y + o.h, t: 0 });
  });
}

function explode(c: MatchConfig, w: World, x: number, y: number, r: number, h: HitDef, own: number, team: number) {
  emit(w, [EV.EXPLODE, x, y, r, own, 0]);
  for (const v of w.f) {
    if (v.team === team || v.out) continue;
    const u = hurtbox(v);
    const ex = Math.max(0, Math.abs(u.x - x) - u.w / 2);
    const ey = Math.max(0, Math.abs(u.y - y) - u.h / 2);
    if (ex * ex + ey * ey < r * r) hit(c, w, w.f[own], v, h, sign(v.x - x), u.x, u.y);
  }
  hitObjects(c, w, x, y, r * 1.6, r * 1.6, h.dmg, own);
}

function spawnProj(w: World, k: number, f: { i: number; team: number; dir: number }, x: number, y: number, vx: number, vy: number) {
  if (w.p.length >= 64) return;
  w.p.push({ id: w.nextId++, k, own: f.i, team: f.team, x, y, vx, vy, dir: f.dir, t: 0, hitMask: 0 });
  emit(w, [EV.SPAWN, x, y, f.i, k, 0]);
}

/** Oberkante des Bodens unter einem Punkt oder undefined. */
function groundAt(c: MatchConfig, w: World, x: number, y: number, reach: number): number | undefined {
  let best: number | undefined;
  for (const p of c.map.plats) {
    const q = platformPos(p, w.mt);
    if (x >= q.x && x <= q.x + p.w && q.y >= y - 14 && q.y <= y + reach && (best === undefined || q.y < best)) best = q.y;
  }
  return best;
}

function stepProjectiles(c: MatchConfig, w: World) {
  const next: Projectile[] = [];
  for (const p of w.p) if (stepProjectile(c, w, p)) next.push(p);
  // Währenddessen neu erzeugte Projektile (Folgeprojektile) anhängen.
  for (const p of w.p) if (p.t === 0 && !next.includes(p)) next.push(p);
  w.p = next;
}

function stepProjectile(c: MatchConfig, w: World, p: Projectile): boolean {
  const d: ProjDef = PROJECTILES[p.k]!;
  const own = w.f[p.own]!;
  const def: HitDef = { dmg: d.dmg, kx: d.kx, ky: d.ky, stun: d.stun, stop: d.stop, kd: d.kd, rank: d.slow ? 0 : 4, slow: d.slow, proj: true };
  const src = { i: p.own, team: p.team, dir: p.dir };
  const finish = () => {
    if (d.blast) explode(c, w, p.x, p.y, d.blast, def, p.own, p.team);
    else if (!d.ghost) emit(w, [EV.PROJ_HIT, p.x, p.y, p.own, p.k, 0]);
    if (d.into) {
      const g = groundAt(c, w, p.x, p.y, 220);
      if (g !== undefined) spawnProj(w, PROJ_ID[d.into]!, src, p.x, g - PROJECTILES[PROJ_ID[d.into]!]!.h / 2, 0, 0);
    }
    if (d.id === 'hole') spawnProj(w, PROJ_ID.holeburst!, src, p.x, p.y, 0, 0);
    return false;
  };
  p.t++;
  if (p.t > d.life) return finish();
  if (d.ret && p.t >= d.ret) {
    if (p.t === d.ret) p.hitMask = 0;
    const ex = own.x - p.x;
    const ey = own.y - 60 - p.y;
    const len = Math.sqrt(ex * ex + ey * ey) || 1;
    if (len < 34 || !alive(own)) return false;
    p.vx += ((ex / len) * 16 - p.vx) * 0.14;
    p.vy += ((ey / len) * 16 - p.vy) * 0.14;
  }
  if (d.grav) p.vy += d.grav;
  p.x += p.vx;
  const oldY = p.y;
  p.y += p.vy;
  if (p.x < -60 || p.x > c.map.w + 60 || p.y > c.map.h + 200) return false;
  if (d.hug) {
    const g = groundAt(c, w, p.x, p.y + d.h / 2, 30);
    if (g === undefined) return false;
    p.y = g - d.h / 2;
  } else if (!d.ghost) {
    for (const s of c.map.plats) {
      const q = platformPos(s, w.mt);
      if (p.x < q.x || p.x > q.x + s.w) continue;
      const fromTop = p.vy > 0 && oldY + d.h / 2 <= q.y + 6 && p.y + d.h / 2 >= q.y;
      const inside = s.t === 'solid' && p.y > q.y && p.y < q.y + s.h;
      if (fromTop && d.bounce && p.vy > 2.5) {
        p.y = q.y - d.h / 2;
        p.vy *= -d.bounce;
        p.vx *= 0.75;
      } else if (fromTop && d.bounce) {
        p.y = q.y - d.h / 2;
        p.vy = 0;
        p.vx *= 0.8;
      } else if (fromTop && d.grav) {
        p.y = q.y - 2;
        return finish();
      } else if (inside) {
        if (d.bounce) {
          p.x -= p.vx;
          p.vx *= -0.6;
        } else return finish();
      }
    }
  }
  if (d.pull)
    for (const v of w.f) {
      if (v.team === p.team || !alive(v) || v.inv > 0) continue;
      const ex = p.x - v.x;
      const ey = p.y - (v.y - 50);
      const len = Math.sqrt(ex * ex + ey * ey);
      if (len > 8 && len < d.pull) {
        v.vx += (ex / len) * 1.25;
        if (!v.ground || ey < -30) {
          v.vy += (ey / len) * 1.35;
          v.ground = 0;
        }
      }
    }
  if (d.arm && p.t < d.arm) return true;
  if (d.arm && p.t === d.arm) emit(w, [EV.EXPLODE, p.x, p.y - 20, 40, p.own, 1]);
  if (d.multi && p.t % d.multi === 0) p.hitMask = 0;
  // Reflexion (Aegis)
  if (!d.noReflect)
    for (const v of w.f) {
      if (v.team === p.team || v.st !== St.Attack) continue;
      const b = hitbox(v);
      if (b?.m.reflect && overlap(b.x, b.y, b.w, b.h, p.x, p.y, d.w, d.h)) {
        reflect(w, p, v);
        return true;
      }
    }
  if (d.blast && d.ghost) return true;
  for (const v of w.f) {
    if (v.team === p.team || p.hitMask & (1 << v.i) || v.out) continue;
    const u = hurtbox(v);
    if (!overlap(p.x, p.y, d.w, d.h, u.x, u.y, u.w, u.h)) continue;
    if (d.blast) {
      if (v.inv > 0) continue;
      if (v.st === St.Block && v.dur === 1 && v.t <= PARRY_WINDOW && sign(p.x - v.x) === v.dir) {
        hit(c, w, own, v, def, -v.dir, p.x, p.y);
        reflect(w, p, v);
        return true;
      }
      return finish();
    }
    const r = hit(c, w, own, v, def, p.vx ? sign(p.vx) : sign(v.x - own.x), p.x, clamp(p.y, v.y - 80, v.y - 10));
    if (!r) continue;
    if (r === 3) {
      if (d.noReflect) {
        p.hitMask |= 1 << v.i;
        continue;
      }
      reflect(w, p, v);
      return true;
    }
    p.hitMask |= 1 << v.i;
    if (!d.pierce) return finish();
  }
  if (!d.slow && !d.pull) {
    const before = w.ev.length;
    hitObjects(c, w, p.x, p.y, d.w, d.h, d.dmg, p.own);
    if (w.ev.length > before && !d.pierce) return finish();
  }
  return true;
}

function reflect(w: World, p: Projectile, v: Fighter) {
  p.own = v.i;
  p.team = v.team;
  p.dir = v.dir;
  const speed = Math.max(11, Math.abs(p.vx) * 1.25);
  p.vx = v.dir * speed;
  p.vy = Math.min(p.vy, 0) * 0.6;
  p.t = 1;
  p.hitMask = 0;
  emit(w, [EV.PARRY, p.x, p.y, v.i, -1, 0]);
}

function respawn(c: MatchConfig, w: World, f: Fighter) {
  // Spawnpunkt mit dem größten Abstand zu Gegnern.
  let best = c.map.spawns[0]!;
  let bd = -1;
  for (const s of c.map.spawns) {
    let d = Infinity;
    for (const o of w.f) if (o !== f && alive(o)) d = Math.min(d, Math.abs(o.x - s.x) + Math.abs(o.y - s.y));
    if (d > bd) {
      bd = d;
      best = s;
    }
  }
  const met = f.met;
  placeFighter(c, w, f, best);
  f.met = met;
  f.inv = 100;
  emit(w, [EV.RESPAWN, f.x, f.y - 50, f.i, 0, 0]);
}

function bounds(c: MatchConfig, w: World) {
  for (const f of w.f) {
    if (f.gone) continue;
    if (f.y > c.map.h + 180) {
      if (f.st === St.KO) {
        f.y = c.map.h + 180;
        f.vy = f.vx = 0;
        continue;
      }
      releaseLinks(w, f);
      emit(w, [EV.HURT, f.x, c.map.h - 30, f.i, 3, 0]);
      damage(c, w, f, 30, -1);
      if (!alive(f)) continue;
      let s = c.map.spawns[0]!;
      for (const o of c.map.spawns) if (Math.abs(o.x - f.x) < Math.abs(s.x - f.x)) s = o;
      f.x = s.x;
      f.y = s.y - 160;
      f.vx = f.vy = 0;
      f.jumps = f.airDash = 1;
      f.inv = 80;
      f.taken = 0;
      set(f, St.Air);
    }
  }
}

function separate(w: World, c: MatchConfig) {
  for (let i = 0; i < w.f.length; i++)
    for (let j = i + 1; j < w.f.length; j++) {
      const a = w.f[i]!;
      const b = w.f[j]!;
      if (!a.ground || !b.ground || !alive(a) || !alive(b) || a.team === b.team || a.st === St.Dash || b.st === St.Dash || a.st >= St.Hit && a.st !== St.BlockStun || b.st >= St.Hit && b.st !== St.BlockStun) continue;
      const dx = b.x - a.x;
      if (Math.abs(a.y - b.y) > 40 || Math.abs(dx) >= 32) continue;
      const push = (dx >= 0 ? 1 : -1) * Math.min(2, (32 - Math.abs(dx)) / 2);
      a.x = clamp(a.x - push, BODY_W, c.map.w - BODY_W);
      b.x = clamp(b.x + push, BODY_W, c.map.w - BODY_W);
    }
}

function stepZoneAndPickups(c: MatchConfig, w: World) {
  const time = c.time * TICK_RATE - w.clock;
  if (c.mode === 'royale') {
    const s = time / TICK_RATE;
    const full = c.map.w * 0.75;
    w.zoneR = s < 20 ? full : s < 130 ? full + (360 - full) * ((s - 20) / 110) : Math.max(0, 360 * (1 - (s - 130) / 50));
    if (time % 20 === 0)
      for (const f of w.f)
        if (alive(f) && Math.abs(f.x - w.zoneX) > w.zoneR) {
          damage(c, w, f, 2 + s / 40, -1);
          emit(w, [EV.HURT, f.x, f.y - 50, f.i, 4, 0]);
        }
    if (time % 300 === 0 && w.pick.length < 8 && w.zoneR > 200) {
      const x = clamp(w.zoneX + (rand(w) * 2 - 1) * w.zoneR * 0.9, 60, c.map.w - 60);
      const g = groundAt(c, w, x, 300, c.map.h);
      if (g !== undefined) w.pick.push({ id: w.nextId++, k: Math.floor(rand(w) * 3), x, y: g, t: 0 });
    }
  }
  w.pick = w.pick.filter((p) => {
    if (++p.t > 1500) return false;
    for (const f of w.f) {
      if (!alive(f) || Math.abs(f.x - p.x) > 34 || Math.abs(f.y - 40 - (p.y - 22)) > 62) continue;
      if (p.k === 0) f.hp = Math.min(CHARACTERS[f.ch]!.hp, f.hp + 30);
      else if (p.k === 1) f.met = Math.min(100, f.met + 35);
      else {
        f.sta = MAX_STA;
        f.cd = 0;
      }
      emit(w, [EV.PICKUP, p.x, p.y - 22, f.i, p.k, 0]);
      return false;
    }
    return true;
  });
}

function endMatch(w: World, winner: number) {
  w.phase = PHASE.MATCH_END;
  w.pt = 0;
  w.winner = winner;
  for (const f of w.f) if (f.team === winner && f.st !== St.KO) set(f, St.Win);
  emit(w, [EV.MATCH_END, 0, 0, winner, 0, 0]);
}

function checkRules(c: MatchConfig, w: World) {
  if (c.mode === 'training') return;
  const teamsLeft = new Set(w.f.filter((f) => !f.gone).map((f) => f.team));
  if (isElimination(c)) {
    const up = new Set(w.f.filter((f) => !f.out).map((f) => f.team));
    let win = -3;
    if (up.size <= 1) win = up.size ? [...up][0]! : -2;
    else if (w.clock <= 0) {
      const sum = w.wins.map((_, t) => w.f.reduce((s, f) => (f.team === t && !f.out ? s + f.hp / CHARACTERS[f.ch]!.hp : s), 0));
      win = Math.abs(sum[0]! - sum[1]!) < 0.001 ? -2 : sum[0]! > sum[1]! ? 0 : 1;
    }
    if (win === -3) return;
    w.lastWin = win;
    if (win >= 0) w.wins[win]!++;
    w.phase = PHASE.ROUND_END;
    w.pt = 0;
    w.slow = up.size <= 1 ? 72 : 0;
    for (const f of w.f) if (f.team === win && !f.out && f.st !== St.KO && w.clock <= 0) set(f, St.Win);
    emit(w, [EV.ROUND_END, 0, 0, win, 0, 0]);
    if (teamsLeft.size <= 1) endMatch(w, teamsLeft.size ? [...teamsLeft][0]! : -2);
    return;
  }
  if (c.mode === 'ffa') {
    const top = [...w.f].sort(rankFfa(w));
    if (top[0]!.kills >= c.score || w.clock <= 0 || teamsLeft.size <= 1) {
      const order = top.filter((f) => !f.gone).concat(top.filter((f) => f.gone));
      order.forEach((f, i) => (f.place = i + 1));
      endMatch(w, order[0]!.team);
    }
    return;
  }
  const up = w.f.filter((f) => !f.out);
  if (up.length <= 1) {
    if (up[0]) up[0].place = 1;
    const win = up[0] ?? w.f.find((f) => f.place === 1);
    endMatch(w, win ? win.team : -2);
  }
}
const rankFfa = (w: World) => (a: Fighter, b: Fighter) => b.kills - a.kills || a.deaths - b.deaths || w.stats[b.i]!.dealt - w.stats[a.i]!.dealt || a.i - b.i;

export function step(c: MatchConfig, w: World, inputs: readonly number[]) {
  w.tick++;
  w.ev = [];
  for (const f of w.f)
    if ((inputs[f.i] ?? 0) & BTN.FORFEIT && !f.gone) {
      f.gone = 1;
      f.resp = 0;
      if (f.st === St.KO) {
        if (!f.out) {
          f.out = 1;
          f.place = w.f.filter((o) => !o.out).length + 1;
        }
      } else knockOut(c, w, f);
    }
  if (w.slow > 0) {
    w.slow--;
    if (w.slow % 4) return;
  }
  w.mt++;
  w.pt++;
  switch (w.phase) {
    case PHASE.COUNTDOWN:
      for (const f of w.f) stepFighter(c, w, f, 0);
      if (w.pt >= COUNTDOWN) {
        w.phase = PHASE.FIGHT;
        w.pt = 0;
        emit(w, [EV.ROUND_START, 0, 0, w.round, 0, 0]);
      }
      return;
    case PHASE.FIGHT:
      if (c.mode !== 'training') w.clock--;
      break;
    case PHASE.ROUND_END: {
      if (w.pt >= ROUND_END) {
        const top = Math.max(...w.wins);
        const limit = c.rounds * 2 + 1;
        if (top >= c.rounds || w.round >= limit) {
          const best = w.wins.filter((v) => v === top).length === 1 ? w.wins.indexOf(top) : -2;
          endMatch(w, best);
        } else {
          w.round++;
          resetRound(c, w);
        }
        return;
      }
      break;
    }
  }
  const live = fighting(w);
  for (const o of w.o) {
    if (o.t > 0) o.t--;
  }
  c.map.objs.forEach((o, i) => {
    const s = w.o[i]!;
    if (s.hp <= 0 && s.t === 1 && (c.mode === 'ffa' || c.mode === 'training')) s.hp = o.t === 'barrel' ? 8 : 26;
  });
  for (const f of w.f) stepFighter(c, w, f, live ? (inputs[f.i] ?? 0) & ~BTN.FORFEIT : 0);
  if (live) separate(w, c);
  resolveAttacks(c, w);
  stepProjectiles(c, w);
  bounds(c, w);
  for (const f of w.f)
    if (f.combo > 0 && !w.f.some((v) => v.lastBy === f.i && v.taken > 0)) {
      f.combo = 0;
      f.comboDmg = 0;
    }
  if (!live) return;
  stepZoneAndPickups(c, w);
  if (c.mode === 'training') for (const f of w.f) if (f.st === St.Idle && f.t > 90 && f.i > 0) f.hp = Math.min(CHARACTERS[f.ch]!.hp, f.hp + 4);
  checkRules(c, w);
}

/** Prüfsumme für Tests und Replay-Verifikation. */
export function hashWorld(w: World): number {
  let h = 2166136261;
  const add = (n: number) => {
    h ^= Math.round(n * 1000) | 0;
    h = Math.imul(h, 16777619);
  };
  for (const f of w.f) [f.x, f.y, f.vx, f.vy, f.hp, f.sta, f.met, f.st, f.t, f.kills].forEach(add);
  add(w.tick);
  add(w.rng);
  add(w.p.length);
  return h >>> 0;
}
export const clampSafe = (v: number) => (v > 0 ? (v < 1 ? v : 1) : 0);
