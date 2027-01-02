/** Quellen für die Darstellung: lokaler Kampf, Online-Match oder Replay – alle liefern dieselbe World. */
import {
  CLIENT_MASK, EV, PHASE, St, TICK_RATE, botInput, createWorld, newMind, rleReader, step, stepFighter, unpackFighter, unpackWorld,
  type BotMind, type Fighter, type GameEvent, type MatchConfig, type ReplayData, type Snapshot, type World,
} from '@afterverse/shared';
import { sample } from '../input';
import { sendInput } from '../net';

export interface Driver {
  readonly cfg: MatchConfig;
  /** Eigene Figur, -1 beim Zuschauen. */
  readonly you: number;
  readonly kind: 'local' | 'online' | 'replay';
  /** Zu zeichnender Zustand, bereits zwischen Ticks interpoliert. */
  view: World;
  update(dt: number): void;
  /** Ereignisse seit dem letzten Aufruf. */
  takeEvents(): GameEvent[];
  paused: boolean;
}
const TICK = 1000 / TICK_RATE;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const copy = (f: Fighter): Fighter => ({ ...f });
/** Kopie für Anzeige und Killcam. */
export const cloneView = (w: World): World => ({ ...w, f: w.f.map(copy), p: w.p.map((p) => ({ ...p })), o: w.o.map((o) => ({ ...o })), pick: w.pick.map((p) => ({ ...p })), ev: [], stats: w.stats });
export function blend(a: World, b: World, k: number): World {
  return {
    ...b, mt: lerp(a.mt, b.mt, k), zoneR: lerp(a.zoneR, b.zoneR, k),
    f: b.f.map((f, i) => {
      const o = a.f[i]!;
      // Teleports und Wiedereinstiege nicht verschmieren.
      const jump = Math.abs(f.x - o.x) + Math.abs(f.y - o.y) > 130;
      return jump ? f : { ...f, x: lerp(o.x, f.x, k), y: lerp(o.y, f.y, k) };
    }),
    p: b.p.map((p) => {
      const o = a.p.find((q) => q.id === p.id);
      return o && Math.abs(o.x - p.x) < 90 ? { ...p, x: lerp(o.x, p.x, k), y: lerp(o.y, p.y, k) } : p;
    }),
  };
}

export class LocalDriver implements Driver {
  readonly kind = 'local';
  readonly you = 0;
  view: World;
  paused = false;
  readonly world: World;
  private prev: World;
  private acc = 0;
  private ev: GameEvent[] = [];
  private minds: (BotMind | null)[];
  /** Verhalten der Trainingspuppe. */
  dummy: 'stand' | 'block' | 'jump' | 'fight' = 'stand';

  constructor(readonly cfg: MatchConfig, readonly versus = false) {
    this.world = createWorld(cfg);
    this.prev = cloneView(this.world);
    this.view = this.prev;
    this.minds = cfg.players.map((p, i) => (p.bot ? newMind(p.bot, cfg.seed + i * 131) : null));
  }
  private input(f: Fighter): number {
    if (f.i === 0) return sample(0, this.versus);
    if (this.versus && f.i === 1) return sample(1, true);
    const mind = this.minds[f.i];
    if (!mind) return 0;
    if (this.cfg.mode === 'training' && this.dummy !== 'fight') {
      const face = this.world.f[0]!.x < f.x ? 1 : 2;
      return this.dummy === 'block' ? 128 | (f.dir === (face === 1 ? -1 : 1) ? 0 : face) : this.dummy === 'jump' && f.ground && f.t > 25 ? 4 : 0;
    }
    return botInput(this.cfg, this.world, f, mind);
  }
  update(dt: number) {
    if (this.paused) return;
    this.acc = Math.min(this.acc + dt, 200);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.prev = cloneView(this.world);
      step(this.cfg, this.world, this.world.f.map((f) => this.input(f)));
      this.ev.push(...this.world.ev);
    }
    this.view = blend(this.prev, cloneView(this.world), this.acc / TICK);
  }
  takeEvents() {
    return this.ev.splice(0);
  }
}

/** Ereignisse, die die Vorhersage der eigenen Figur selbst erzeugt. */
const OWN = new Set<number>([EV.JUMP, EV.LAND, EV.DASH, EV.SWING, EV.SPECIAL, EV.ULT, EV.PAD]);

export class OnlineDriver implements Driver {
  readonly kind = 'online';
  view: World;
  paused = false;
  private snaps: World[] = [];
  private events: number[][] = [];
  private ready: GameEvent[] = [];
  private acc = 0;
  private seq = 0;
  private pending: { seq: number; mask: number }[] = [];
  /** Vorhergesagte Welt: nur die eigene Figur wird darin bewegt. */
  private pred: World;
  private predPrev: { x: number; y: number } = { x: 0, y: 0 };
  /** Abweichung zur Korrektur, klingt weich ab. */
  private err = { x: 0, y: 0 };
  /** Serverzeit in Ticks, geglättet. */
  private clock = -1;
  private delay = 3;
  private jitter = 0;
  private lastArrival = 0;
  rtt = 0;
  private sent = new Map<number, number>();
  stale = 0;

  constructor(readonly cfg: MatchConfig, readonly you: number) {
    this.view = createWorld(cfg);
    this.pred = cloneView(this.view);
  }
  /**
   * Nach einem Reconnect. Die Zählung läuft weiter: Eingaben, die noch vor dem neuen Startsignal
   * unterwegs waren, hätten sonst höhere Nummern als alle folgenden, und der Server verwirft ältere.
   */
  reset() {
    this.pending = [];
    this.sent.clear();
    this.clock = -1;
    this.snaps = [];
  }

  snapshot(s: Snapshot) {
    const w = unpackWorld(s);
    const last = this.snaps.at(-1);
    if (last && w.tick <= last.tick) return;
    const now = performance.now();
    if (this.lastArrival) {
      const gap = Math.abs(now - this.lastArrival - 2 * TICK);
      this.jitter += (Math.min(gap, 120) - this.jitter) * 0.08;
      // Puffer wächst bei unruhiger Leitung: mindestens 3, höchstens 10 Ticks.
      this.delay += (Math.max(3, Math.min(10, 2.2 + (this.jitter * 2) / TICK)) - this.delay) * 0.05;
    }
    this.lastArrival = now;
    this.stale = 0;
    this.snaps.push(w);
    if (this.snaps.length > 40) this.snaps.shift();
    this.events.push(...s.e);
    this.clock = this.clock < 0 ? w.tick : this.clock + (w.tick - this.clock) * (Math.abs(w.tick - this.clock) > 20 ? 1 : 0.1);
    if (this.you >= 0) this.reconcile(s, w);
  }

  private predicting(w: World) {
    return w.phase === PHASE.FIGHT && w.slow === 0;
  }
  private reconcile(s: Snapshot, w: World) {
    const t = this.sent.get(s.a);
    if (t) this.rtt += (performance.now() - t - this.rtt) * 0.15;
    for (const k of this.sent.keys()) if (k <= s.a) this.sent.delete(k);
    this.pending = this.pending.filter((p) => p.seq > s.a);
    const old = this.pred.f[this.you]!;
    const before = { x: old.x, y: old.y };
    const p = cloneView(w);
    p.f[this.you] = unpackFighter(s.f[this.you]!);
    const me = p.f[this.you]!;
    if (this.predicting(w))
      for (const i of this.pending) {
        p.mt++;
        stepFighter(this.cfg, p, me, i.mask, true);
      }
    this.pred = p;
    const dx = before.x - me.x;
    const dy = before.y - me.y;
    if (Math.abs(dx) + Math.abs(dy) < 110) {
      this.err.x += dx;
      this.err.y += dy;
      this.predPrev.x -= dx;
      this.predPrev.y -= dy;
    } else {
      this.err = { x: 0, y: 0 };
      this.predPrev = { x: me.x, y: me.y };
    }
  }

  update(dt: number) {
    this.stale += dt;
    if (this.clock < 0) return;
    this.clock += dt / TICK;
    this.acc = Math.min(this.acc + dt, 200);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      if (this.you < 0) continue;
      const mask = sample(0) & CLIENT_MASK;
      const n = ++this.seq;
      sendInput(n, mask);
      this.sent.set(n, performance.now());
      this.pending.push({ seq: n, mask });
      if (this.pending.length > 90) this.pending.shift();
      const me = this.pred.f[this.you]!;
      this.predPrev = { x: me.x, y: me.y };
      if (this.predicting(this.pred)) {
        this.pred.ev = [];
        this.pred.mt++;
        stepFighter(this.cfg, this.pred, me, mask, true);
        this.ready.push(...this.pred.ev);
      }
      this.err.x *= 0.86;
      this.err.y *= 0.86;
    }
    this.compose();
  }

  private compose() {
    const at = this.clock - this.delay;
    const s = this.snaps;
    if (!s.length) return;
    while (s.length > 2 && s[1]!.tick <= at) s.shift();
    const a = s[0]!;
    const b = s[1] ?? a;
    const k = b === a ? 1 : Math.max(0, Math.min(1, (at - a.tick) / (b.tick - a.tick)));
    const v = blend(a, b, k);
    const latest = s.at(-1)!;
    // HUD-Werte immer vom neuesten Stand.
    Object.assign(v, { clock: latest.clock, wins: latest.wins, round: latest.round });
    if (this.you >= 0) {
      const me = this.pred.f[this.you]!;
      if (this.predicting(latest) && me.st !== St.Grabbed) {
        const q = this.acc / TICK;
        const far = Math.abs(me.x - this.predPrev.x) + Math.abs(me.y - this.predPrev.y) > 130;
        v.f[this.you] = { ...me, x: (far ? me.x : lerp(this.predPrev.x, me.x, q)) + this.err.x, y: (far ? me.y : lerp(this.predPrev.y, me.y, q)) + this.err.y };
      }
    }
    this.view = v;
    // Ereignisse zum passenden Anzeigezeitpunkt auslösen; eigene Treffer sofort.
    this.events = this.events.filter((e) => {
      const ev = e.slice(1) as GameEvent;
      const mine = this.you >= 0 && ev[3] === this.you;
      if (mine && OWN.has(ev[0]) && this.predicting(latest)) return false;
      if (e[0]! > at && !(ev[0] === EV.HIT && ev[4] === this.you)) return true;
      this.ready.push(ev);
      return false;
    });
  }
  takeEvents() {
    return this.ready.splice(0);
  }
  get finished() {
    return this.view.phase === PHASE.MATCH_END;
  }
}

export class ReplayDriver implements Driver {
  readonly kind = 'replay';
  readonly you = -1;
  readonly cfg: MatchConfig;
  view: World;
  paused = false;
  speed = 1;
  private world!: World;
  private prev!: World;
  private read!: (() => number)[];
  private acc = 0;
  private ev: GameEvent[] = [];
  constructor(readonly data: ReplayData) {
    this.cfg = data.cfg;
    this.restart();
    this.view = this.prev;
  }
  private restart() {
    this.world = createWorld(this.cfg);
    this.prev = cloneView(this.world);
    this.read = this.data.tracks.map(rleReader);
  }
  get tick() {
    return this.world.tick;
  }
  private one() {
    step(this.cfg, this.world, this.read.map((f) => f()));
  }
  /** Springt zu einem Tick; rückwärts wird von vorn gerechnet (dauert Millisekunden). */
  seek(tick: number) {
    if (tick < this.world.tick) this.restart();
    while (this.world.tick < Math.min(tick, this.data.ticks)) this.one();
    this.prev = cloneView(this.world);
    this.view = this.prev;
    this.ev = [];
    this.acc = 0;
  }
  update(dt: number) {
    if (this.paused) return;
    this.acc = Math.min(this.acc + dt * this.speed, 400);
    while (this.acc >= TICK && this.world.tick < this.data.ticks + 60) {
      this.acc -= TICK;
      this.prev = cloneView(this.world);
      this.one();
      this.ev.push(...this.world.ev);
    }
    if (this.world.tick >= this.data.ticks + 60) {
      this.acc = 0;
      this.paused = true;
    }
    this.view = blend(this.prev, cloneView(this.world), Math.min(1, this.acc / TICK));
  }
  takeEvents() {
    return this.ev.splice(0);
  }
}
