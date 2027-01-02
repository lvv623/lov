import Phaser from 'phaser';
import {
  CHARACTERS, EV, MOVES, PHASE, PROJECTILES, St, clampSafe, hitbox, isElimination, platformPos, type Fighter, type GameEvent, type Projectile, type World,
} from '@afterverse/shared';
import { sfx } from '../audio';
import { currentDevice } from '../input';
import { onSetting, settings } from '../settings';
import { PALETTES, paintBackdrop, type Palette } from './backdrop';
import type { Driver } from './drivers';
import { haptic } from './haptics';
import { IDLE_POSE, drawStickman, mix, poseFor, skinOf, solve, type Joints, type Pen, type Pose } from './rig';

export const TEAM_COLORS = () => (settings.colorblind ? [0x4aa8ff, 0xffb000] : [0x8f7bff, 0xff5c7c]);

interface Rig {
  pose: Pose;
  run: number;
  tails: [number, number][];
  trail: { x: number; y: number; t: number }[];
  joints: Joints | null;
  lastX: number;
}
interface Spark {
  kind: 'line' | 'dot' | 'ring' | 'smoke' | 'shard' | 'flash';
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  t: number;
  life: number;
  size: number;
  c: number;
}
/** Was die Oberfläche von der Szene erfährt. */
export interface SceneHooks {
  frame(view: World, d: Driver, live: World): void;
  event(e: GameEvent, d: Driver): void;
  killcam(on: boolean, killer: string): void;
}

export class ArenaScene extends Phaser.Scene {
  driver: Driver | null = null;
  hooks: SceneHooks | null = null;
  /** Beim Zuschauen verfolgte Figur, -1 = alle. */
  follow = -1;
  private world!: Phaser.Cameras.Scene2D.Camera;
  private bg: Phaser.GameObjects.TileSprite[] = [];
  private g!: Record<'plats' | 'objs' | 'glow' | 'bodies' | 'fx' | 'over', Phaser.GameObjects.Graphics>;
  private names: Phaser.GameObjects.Text[] = [];
  private pops: { o: Phaser.GameObjects.Text; t: number; vy: number }[] = [];
  private rigs: Rig[] = [];
  private sparks: Spark[] = [];
  private cam = { x: 800, y: 500, h: 760 };
  private shake = 0;
  private shakeX = 0;
  private dim = 0;
  private pal: Palette = PALETTES.void;
  private time0 = 0;
  /** Zuletzt gezeigte Bilder für die Killcam. */
  private tape: { t: number; w: World }[] = [];
  private cut: { from: number; to: number; at: number; start: number; speed: number; a: number; b: number } | null = null;
  private ready = false;
  private pending: Driver | null = null;
  fps = 0;

  constructor() {
    super('arena');
  }
  create() {
    // Kamera 0 zeichnet den Hintergrund, die zweite die Spielwelt darüber.
    this.world = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    const layer = () => this.add.graphics();
    this.g = { plats: layer(), objs: layer(), glow: layer(), bodies: layer(), fx: layer(), over: layer() };
    this.g.glow.setBlendMode(Phaser.BlendModes.ADD);
    this.g.fx.setBlendMode(Phaser.BlendModes.ADD);
    Object.values(this.g).forEach((o) => this.cameras.main.ignore(o));
    this.scale.on('resize', () => this.layout());
    onSetting((k) => k === 'quality' && this.driver && this.buildMap());
    this.ready = true;
    if (this.pending) this.start(this.pending);
  }
  start(d: Driver) {
    if (!this.ready) {
      this.pending = d;
      return;
    }
    this.pending = null;
    this.driver = d;
    this.follow = -1;
    this.rigs = d.cfg.players.map(() => ({ pose: [...IDLE_POSE], run: 0, tails: [], trail: [], joints: null, lastX: 0 }));
    this.sparks = [];
    this.tape = [];
    this.cut = null;
    this.dim = this.shake = 0;
    this.cam = { x: d.cfg.map.w / 2, y: d.cfg.map.h / 2, h: 1000 };
    this.names.forEach((n) => n.destroy());
    this.pops.forEach((p) => p.o.destroy());
    this.pops = [];
    const show = d.cfg.players.length > 2;
    this.names = d.cfg.players.map((p) => {
      const o = this.add.text(0, 0, show ? p.name : '', { fontFamily: 'Archivo Variable, sans-serif', fontSize: '26px', fontStyle: '600', color: '#ffffff', stroke: '#050408', strokeThickness: 5 }).setOrigin(0.5, 1).setScale(0.5);
      this.cameras.main.ignore(o);
      return o;
    });
    this.buildMap();
    this.scene.setVisible(true);
  }
  stop() {
    this.driver = null;
    this.pending = null;
    if (!this.ready) return;
    Object.values(this.g).forEach((g) => g.clear());
    this.names.forEach((n) => n.destroy());
    this.names = [];
    this.pops.forEach((p) => p.o.destroy());
    this.pops = [];
    this.bg.forEach((b) => b.setVisible(false));
  }

  private buildMap() {
    const map = this.driver!.cfg.map;
    this.pal = PALETTES[map.bg];
    if (!this.textures.exists(`bg-${map.bg}-0`)) paintBackdrop(map.bg).forEach((c, i) => this.textures.addCanvas(`bg-${map.bg}-${i}`, c));
    this.bg.forEach((b) => b.destroy());
    const layers = settings.quality === 'low' ? [0, 1] : settings.quality === 'medium' ? [0, 1, 3] : [0, 1, 2, 3];
    this.bg = layers.map((i) => {
      const s = this.add.tileSprite(0, 0, 16, 16, `bg-${map.bg}-${i}`).setOrigin(0).setData('depth', i);
      this.world.ignore(s);
      return s;
    });
    const g = this.g.plats.clear();
    const { edge, body } = this.pal;
    for (const p of map.plats) {
      if (p.t === 'moving') continue;
      if (p.t === 'solid') {
        g.fillStyle(body, 1).fillRect(p.x, p.y, p.w, Math.max(p.h, 4));
        // dezente Schichtung im Gestein
        g.lineStyle(1, edge, 0.07);
        for (let y = p.y + 34; y < p.y + p.h; y += 34) g.lineBetween(p.x + 6, y, p.x + p.w - 6, y);
        g.fillStyle(edge, 0.05).fillRect(p.x, p.y, p.w, 14);
        g.lineStyle(1, edge, 0.28).strokeRect(p.x + 0.5, p.y, p.w - 1, p.h);
      } else {
        g.fillStyle(body, 0.96).fillRoundedRect(p.x, p.y, p.w, p.h, 5);
        g.lineStyle(1, edge, 0.3).strokeRoundedRect(p.x, p.y, p.w, p.h, 5);
      }
      g.fillStyle(edge, 0.95).fillRect(p.x + 2, p.y, p.w - 4, 2.5);
    }
    this.layout();
  }
  private layout() {
    const { width, height } = this.scale;
    for (const c of this.cameras.cameras) c.setSize(width, height);
    const k = height / 768;
    for (const b of this.bg) b.setSize(width / k + 2, 768).setScale(k);
  }

  /** Startet die Killcam für das letzte K. o. */
  private planCut(victim: number, killer: number, delay: number, before: number, after: number, speed: number) {
    if (killer < 0 || settings.reducedMotion && settings.shake === 0) return;
    const now = performance.now();
    this.cut = { from: now - before, to: now + after, at: now + delay, start: 0, speed, a: killer, b: victim };
  }
  skipCut() {
    if (this.cut?.start) this.endCut();
  }
  private endCut() {
    this.cut = null;
    this.hooks?.killcam(false, '');
  }
  get inCut() {
    return Boolean(this.cut?.start);
  }

  private last = 0;
  override update() {
    const d = this.driver;
    if (!d) return;
    // Eigene Zeitmessung: Phaser glättet sein Delta, die Simulation braucht echte Zeit.
    const time = performance.now();
    const delta = Math.min(250, time - (this.last || time - 16));
    this.last = time;
    this.fps += (1000 / Math.max(1, delta) - this.fps) * 0.05;
    this.time0 = time / 1000;
    d.update(delta);
    const live = d.view;
    for (const e of d.takeEvents()) {
      this.onEvent(e, d, live);
      this.hooks?.event(e, d);
    }
    if (!d.paused) this.tape.push({ t: time, w: live });
    while (this.tape.length && this.tape[0]!.t < time - 5500) this.tape.shift();
    let view = live;
    const cut = this.cut;
    if (cut && time >= cut.at) {
      if (!cut.start) {
        cut.start = time;
        this.hooks?.killcam(true, d.cfg.players[cut.a]?.name ?? '');
      }
      const t = cut.from + (time - cut.start) * cut.speed;
      if (t >= cut.to) this.endCut();
      else view = this.tape.find((f) => f.t >= t)?.w ?? live;
    }
    const k = Math.min(3, delta / 16.667);
    this.moveCamera(view, d, k);
    this.draw(view, d, k);
    this.hooks?.frame(view, d, live);
  }

  private moveCamera(w: World, d: Driver, k: number) {
    const map = d.cfg.map;
    const aspect = this.scale.width / this.scale.height;
    let x = this.cam.x;
    let y = this.cam.y;
    let h = 720;
    const me = this.cut?.start ? undefined : w.f[this.follow >= 0 ? this.follow : d.you];
    const up = w.f.filter((f) => !f.out && f.st !== St.KO);
    const box = (list: Fighter[], pad: number, min: number, max: number) => {
      if (!list.length) return;
      const xs = list.map((f) => f.x);
      const ys = list.map((f) => f.y);
      x = (Math.min(...xs) + Math.max(...xs)) / 2;
      // Am Handy liegen unten die Tasten, am Desktop darf der Boden tiefer sitzen.
      y = (Math.min(...ys) + Math.max(...ys)) / 2 - (currentDevice() === 'touch' ? 70 : 125);
      h = Math.max(min, Math.min(max, Math.max((Math.max(...xs) - Math.min(...xs) + pad) / aspect, Math.max(...ys) - Math.min(...ys) + 400)));
    };
    if (this.cut?.start) box([w.f[this.cut.a]!, w.f[this.cut.b]!], 300, 360, 620);
    else if (isElimination(d.cfg) || d.cfg.mode === 'training') {
      box(w.phase === PHASE.FIGHT || w.phase === PHASE.COUNTDOWN ? (up.length ? up : w.f) : w.f.filter((f) => !f.gone), 520, 500, 980);
      // Passt nicht jeder ins Bild, hat die eigene Figur Vorrang.
      if (me && h >= 980) x = Math.max(me.x - (h * aspect) / 2 + 180, Math.min(me.x + (h * aspect) / 2 - 180, x));
      if (w.slow > 0) h *= 0.82;
    } else if (me && !(me.out && d.you >= 0)) {
      x = me.x + me.dir * 70;
      y = me.y - 110;
      h = 720;
    } else if (up.length) {
      const lead = [...up].sort((a, b) => b.kills - a.kills || b.hp - a.hp)[0]!;
      x = lead.x;
      y = lead.y - 110;
    }
    const vw = h * aspect;
    x = vw >= map.w ? map.w / 2 : Math.max(vw / 2, Math.min(map.w - vw / 2, x));
    y = Math.min(map.h - h / 2 + 20, y);
    const s = 1 - Math.pow(1 - (this.cut?.start ? 0.2 : 0.085), k);
    this.cam.x += (x - this.cam.x) * s;
    this.cam.y += (y - this.cam.y) * s;
    this.cam.h += (h - this.cam.h) * s * 0.7;
    this.shake *= Math.pow(0.86, k);
    this.shakeX = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    const zoom = this.scale.height / this.cam.h;
    this.world.setZoom(zoom);
    this.world.centerOn(this.cam.x + this.shakeX, this.cam.y + sy);
    for (const b of this.bg) {
      const i = b.getData('depth') as number;
      const f = [0.02, 0.12, 0.24, 0.42][i]!;
      b.tilePositionX = this.cam.x * f;
      b.y = i ? (map.h - this.cam.y - map.h * 0.45) * f * 0.5 * (this.scale.height / 768) : 0;
    }
  }

  // ---------- Zeichnen ----------
  private pen(g: Phaser.GameObjects.Graphics): Pen {
    return {
      line: (x1, y1, x2, y2, w, c, a) => void g.lineStyle(w, c, a).lineBetween(x1, y1, x2, y2).fillStyle(c, a).fillCircle(x1, y1, w / 2).fillCircle(x2, y2, w / 2),
      circle: (x, y, r, c, a) => void g.fillStyle(c, a).fillCircle(x, y, r),
      ring: (x, y, rx, ry, w, c, a) => void g.lineStyle(w, c, a).strokeEllipse(x, y, rx * 2, ry * 2, 20),
      poly: (p, c, a) => {
        g.fillStyle(c, a).beginPath().moveTo(p[0]!, p[1]!);
        for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
        g.closePath().fillPath();
      },
    };
  }

  private draw(w: World, d: Driver, k: number) {
    const { objs, glow, bodies, fx, over } = this.g;
    [objs, glow, bodies, fx, over].forEach((g) => g.clear());
    const view = { l: this.cam.x - (this.cam.h * this.scale.width) / this.scale.height / 2 - 120, r: this.cam.x + (this.cam.h * this.scale.width) / this.scale.height / 2 + 120 };
    this.drawObjects(w, d);
    this.dim += ((w.f.some((f) => f.st === St.Attack && MOVES[f.mv]?.rank === 5 && f.t < MOVES[f.mv]!.s + 10) ? 0.55 : 0) - this.dim) * 0.15 * k;
    if (this.dim > 0.01) objs.fillStyle(0x030206, this.dim).fillRect(view.l, this.cam.y - this.cam.h, view.r - view.l, this.cam.h * 2);
    for (const p of w.p) this.drawProjectile(p, w, d);
    for (const f of w.f) {
      const visible = !(f.out && f.st !== St.KO) && !f.gone && f.x > view.l && f.x < view.r;
      this.names[f.i]?.setVisible(visible && f.st !== St.KO);
      if (visible) this.drawFighter(f, w, d, k);
    }
    this.drawSparks(k);
    if (d.cfg.mode === 'royale' && w.phase !== PHASE.COUNTDOWN) this.drawZone(w, d, view);
    this.pops = this.pops.filter((p) => {
      p.t += k;
      p.o.y += p.vy * k;
      p.vy *= 0.92;
      p.o.setAlpha(Math.min(1, (42 - p.t) / 14));
      if (p.t < 42) return true;
      p.o.destroy();
      return false;
    });
  }

  private drawFighter(f: Fighter, w: World, d: Driver, k: number) {
    const rig = this.rigs[f.i]!;
    const cfg = d.cfg.players[f.i]!;
    const skin = skinOf(f.ch, cfg.skin);
    const { bodies, glow, fx, over } = this.g;
    const frozen = f.stop > 0;
    if (Math.abs(f.x - rig.lastX) > 130) {
      rig.tails = [];
      rig.trail = [];
    }
    if (!frozen) {
      rig.run += (Math.abs(f.x - rig.lastX) / 21) * Math.sign((f.x - rig.lastX) * f.dir || 1);
      const { pose, rate } = poseFor(f, this.time0, rig.run);
      const s = 1 - Math.pow(1 - Math.min(0.98, rate), k);
      // Drehung über den kürzesten Weg, damit nach einem Salto nichts zurückschnellt.
      const from = [...rig.pose];
      const diff = pose[12]! - from[12]!;
      if (Math.abs(diff) > 200) from[12] = from[12]! + Math.round(diff / 360) * 360;
      rig.pose = mix(from, pose, s);
    }
    rig.lastX = f.x;
    const jitter = frozen && (f.st === St.Hit || f.st === St.Stagger) ? (Math.random() - 0.5) * 5 : 0;
    const x = f.x + jitter;
    const y = f.y;
    const j = solve(rig.pose, f.dir, !f.ground && f.st !== St.Down);
    rig.joints = j;

    // Schatten auf dem Boden
    if (f.ground && settings.quality !== 'low') bodies.fillStyle(0x000000, 0.35).fillEllipse(x, y + 1, 56, 8);

    // Band- und Schalphysik
    let tails: [number, number][] | undefined;
    if (skin.acc === 'band' || skin.acc === 'scarf') {
      const a: [number, number] = skin.acc === 'band' ? [x + j.head[0] - f.dir * 11, y + j.head[1] - 2] : [x + j.neck[0] - f.dir * 3, y + j.neck[1]];
      const n = skin.acc === 'band' ? 5 : 6;
      if (rig.tails.length !== n) rig.tails = Array.from({ length: n }, (_, i): [number, number] => [a[0] - f.dir * i * 6, a[1] + i * 2]);
      rig.tails[0] = a;
      for (let i = 1; i < n; i++) {
        const p = rig.tails[i]!;
        const q = rig.tails[i - 1]!;
        p[1] += 0.9 * k;
        p[0] -= f.dir * (0.5 + Math.sin(this.time0 * 8 + i) * 0.5) * k;
        const dx = p[0] - q[0];
        const dy = p[1] - q[1];
        const len = Math.hypot(dx, dy) || 1;
        if (len > 7.5) {
          p[0] = q[0] + (dx / len) * 7.5;
          p[1] = q[1] + (dy / len) * 7.5;
        }
      }
      tails = rig.tails;
    }

    // Nachbild bei Dash und Teleport-Angriffen
    const m = f.st === St.Attack ? MOVES[f.mv] : undefined;
    const fast = f.st === St.Dash || (m && Math.abs(f.vx) > 12) || (m?.rank === 5 && f.t % 2 === 0);
    if (fast && settings.quality !== 'low')
      for (const [off, a] of [[3.2, 0.1], [1.7, 0.2]] as const) drawStickman(this.pen(glow), j, { ...skin, acc: 'none' }, x - f.vx * off, y - f.vy * off * 0.5, f.dir, { alpha: a, line: skin.glow });

    const ghost = f.inv > 4 && f.st !== St.Down && f.st !== St.Attack && f.st !== St.Dash;
    const alpha = ghost ? 0.55 + Math.sin(this.time0 * 30) * 0.25 : f.st === St.KO && f.ground ? Math.max(0.25, 1 - f.t / 130) : 1;
    // Glühen: breite, schwache Linien darunter
    if (settings.quality === 'high') drawStickman(this.pen(glow), j, { ...skin, acc: 'none' }, x, y, f.dir, { alpha: 0.13 * alpha, line: skin.glow, heavy: true });
    if (settings.contrast) drawStickman(this.pen(bodies), j, { ...skin, acc: 'none' }, x, y, f.dir, { line: TEAM_COLORS()[this.side(f, d)]!, heavy: true });
    drawStickman(this.pen(bodies), j, skin, x, y, f.dir, {
      alpha, tails, heavy: f.ch === 1, flash: frozen && f.st === St.Hit && settings.flashes ? 1 : 0, line: settings.contrast ? 0xffffff : undefined,
    });

    // Schlagschweif entlang der führenden Hand oder des Fußes
    const clip = m ? poseFor(f, 0, 0).clip : undefined;
    if (m && clip?.tip && f.t >= m.s - 1 && f.t <= m.s + m.a + 3) {
      const tip = j[clip.tip];
      if (!frozen) rig.trail.push({ x: x + tip[0], y: y + tip[1], t: this.time0 });
      while (rig.trail.length > (m.rank >= 3 ? 11 : 8)) rig.trail.shift();
    } else if (rig.trail.length) rig.trail.shift();
    for (let i = 1; i < rig.trail.length; i++) {
      const a = rig.trail[i - 1]!;
      const b = rig.trail[i]!;
      const s = i / rig.trail.length;
      fx.lineStyle((m && m.rank >= 3 ? 20 : 12) * s, skin.fx, 0.4 * s).lineBetween(a.x, a.y, b.x, b.y);
      fx.lineStyle(4 * s, 0xffffff, 0.7 * s).lineBetween(a.x, a.y, b.x, b.y);
    }
    this.drawMoveFx(f, j, x, y, skin.fx);

    if (f.st === St.Block || f.st === St.BlockStun) {
      const parry = f.st === St.Block && f.dur === 1 && f.t <= 8;
      const c = parry ? 0xffffff : f.sta < 30 ? 0xff6a5c : skin.glow;
      const r = 46;
      const s0 = f.dir > 0 ? -1.05 : Math.PI - 1.05;
      fx.lineStyle(parry ? 5 : 3, c, 0.35 + (f.sta / 100) * 0.5).beginPath().arc(x + f.dir * 2, y - 52, r, s0, s0 + 2.1).strokePath();
      fx.lineStyle(14, c, 0.1).beginPath().arc(x + f.dir * 2, y - 52, r + 2, s0, s0 + 2.1).strokePath();
    }
    if (f.st === St.Stagger) for (let i = 0; i < 3; i++) fx.fillStyle(0xffe08a, 0.9).fillCircle(x + Math.cos(this.time0 * 6 + i * 2.1) * 20, y + j.head[1] - 20 + Math.sin(this.time0 * 6 + i * 2.1) * 5, 3);
    if (f.slowT > 0) fx.lineStyle(3, 0x6fe0a4, 0.5).strokeEllipse(x, y - 4, 46, 12);

    // Markierung und Kleinanzeige
    const many = d.cfg.players.length > 2;
    const top = y + Math.min(-104, j.head[1] - 22);
    const mine = f.i === d.you;
    if (mine || (this.follow === f.i && d.you < 0)) over.fillStyle(0xffffff, 0.95).fillTriangle(x - 6, top - (many ? 30 : 8), x + 6, top - (many ? 30 : 8), x, top - (many ? 23 : 0));
    if (many && f.st !== St.KO) {
      const c = TEAM_COLORS()[this.side(f, d)]!;
      const bw = 50;
      over.fillStyle(0x000000, 0.65).fillRect(x - bw / 2 - 1, top - 5, bw + 2, 6);
      over.fillStyle(c, 1).fillRect(x - bw / 2, top - 4, bw * clampSafe(f.hp / CHARACTERS[f.ch]!.hp), 4);
      this.names[f.i]?.setPosition(x, top - 6).setAlpha(mine ? 1 : 0.8);
      // Farbunabhängige Kennung: Gegner mit Raute
      if (settings.colorblind && this.side(f, d)) over.fillStyle(c, 1).fillTriangle(x - 34, top - 2, x - 30, top - 7, x - 30, top + 3);
    }
  }
  /** 0 = eigene Seite, 1 = Gegner. */
  private side(f: Fighter, d: Driver) {
    const t = d.you >= 0 ? d.cfg.players[d.you]!.team : 0;
    return f.team === t ? 0 : 1;
  }

  /** Zusätzliche Effekte einzelner Spezialangriffe. */
  private drawMoveFx(f: Fighter, j: Joints, x: number, y: number, c: number) {
    const m = f.st === St.Attack ? MOVES[f.mv] : undefined;
    if (!m || m.rank < 4) return;
    const { fx } = this.g;
    const act = f.t >= m.s && f.t < m.s + m.a;
    const charge = f.t < m.s ? f.t / m.s : 0;
    if (charge) {
      fx.lineStyle(2, c, charge * 0.8).strokeCircle(x, y - 52, 74 * (1 - charge) + 14);
      fx.fillStyle(c, 0.16 * charge).fillCircle(x + j.hf[0], y + j.hf[1], 18 * charge + 3);
    }
    if (!act) return;
    const k = (f.t - m.s) / m.a;
    if (m.id === 'aegis') {
      fx.lineStyle(5, 0xffffff, 1 - k).strokeCircle(x, y - 54, 40 + k * 32);
      fx.fillStyle(c, 0.28 * (1 - k)).fillCircle(x, y - 54, 72);
    } else if (m.id === 'judgement') {
      const b = hitbox(f);
      if (b) {
        const l = b.x - b.w / 2;
        const wob = Math.sin(this.time0 * 50) * 4;
        fx.fillStyle(c, 0.25).fillRect(l, b.y - 34 - wob, b.w, 68 + wob * 2);
        fx.fillStyle(0xffffff, 0.85).fillRect(l, b.y - 13 - wob / 2, b.w, 26 + wob);
      }
    } else if (m.id === 'phoenix') {
      for (let i = 0; i < 3; i++) this.spark({ kind: 'smoke', x: x + (Math.random() - 0.5) * 60, y: y - Math.random() * 90, vx: 0, vy: 3, c, size: 16, life: 16 });
      fx.fillStyle(c, 0.2).fillEllipse(x, y - 56, 120, 140);
    } else if (m.id === 'thousandcuts') {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.3;
        const r = 30 + Math.random() * 50;
        const cx = x + f.dir * 40;
        fx.lineStyle(2 + Math.random() * 3, i ? c : 0xffffff, 0.8).lineBetween(cx + Math.cos(a) * r, y - 58 + Math.sin(a) * r, cx - Math.cos(a) * r, y - 58 - Math.sin(a) * r);
      }
    } else if (m.id === 'boltdash') this.bolt(x - f.dir * 120, y - 56, x, y - 56, c, 3);
    else if (m.id === 'tombfall' && f.vy > 4) for (let i = 0; i < 4; i++) fx.lineStyle(3, c, 0.5).lineBetween(x - 40 + i * 26, y - 150 - i * 12, x - 40 + i * 26, y - 40);
    else if (m.id === 'plague') fx.lineStyle(6, c, 0.6 * (1 - k)).strokeCircle(x, y - 54, 30 + k * 110);
  }
  private bolt(x1: number, y1: number, x2: number, y2: number, c: number, w: number) {
    const { fx } = this.g;
    const n = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 34));
    const pts: [number, number][] = Array.from({ length: n + 1 }, (_, i) => {
      const o = i && i < n ? 15 : 0;
      return [x1 + ((x2 - x1) * i) / n + (Math.random() - 0.5) * o * 2, y1 + ((y2 - y1) * i) / n + (Math.random() - 0.5) * o * 2];
    });
    for (const [lw, col, a] of [[w * 4, c, 0.3], [w, 0xffffff, 0.95]] as const)
      for (let i = 1; i < pts.length; i++) fx.lineStyle(lw, col, a).lineBetween(pts[i - 1]![0], pts[i - 1]![1], pts[i]![0], pts[i]![1]);
  }

  private drawProjectile(p: Projectile, w: World, d: Driver) {
    const { fx, bodies } = this.g;
    const def = PROJECTILES[p.k]!;
    const own = d.cfg.players[p.own]!;
    const c = skinOf(own.ch, own.skin).fx;
    const t = this.time0;
    const trail = (size: number) => Math.random() < (settings.quality === 'low' ? 0.2 : 0.7) && this.spark({ kind: 'smoke', x: p.x, y: p.y, vx: -p.vx * 0.05, vy: -0.3, c, size, life: 16 });
    switch (def.id) {
      case 'ember':
        fx.fillStyle(c, 0.35).fillEllipse(p.x, p.y, 54, 30);
        fx.fillStyle(0xffffff, 0.95).fillEllipse(p.x + Math.sign(p.vx) * 5, p.y, 24, 13);
        trail(9);
        break;
      case 'quake':
        for (let i = -1; i <= 1; i++) {
          const h = 26 + Math.abs(Math.sin(t * 20 + i * 2)) * 24;
          fx.fillStyle(i ? c : 0xffffff, i ? 0.6 : 0.85).fillTriangle(p.x + i * 15 - 9, p.y + 20, p.x + i * 15 + 9, p.y + 20, p.x + i * 15 + Math.sign(p.vx) * 9, p.y + 20 - h);
        }
        break;
      case 'bolt':
        if (p.t < (def.arm ?? 0)) fx.lineStyle(2, c, 0.35 + (p.t % 4) / 8).lineBetween(p.x, p.y, p.x, p.y - 900);
        else this.bolt(p.x + 30, p.y - 900, p.x, p.y, c, 5 * (1 - (p.t - 10) / 14));
        break;
      case 'mireball':
      case 'frag':
      case 'rocket':
        bodies.fillStyle(0x100c18, 1).fillCircle(p.x, p.y, 10);
        fx.lineStyle(3, c, 1).strokeCircle(p.x, p.y, 10);
        fx.fillStyle(def.id === 'frag' && p.t % 10 < 5 ? 0xffffff : c, 0.9).fillCircle(p.x, p.y, 4);
        trail(7);
        break;
      case 'mire':
      case 'plague': {
        const a = Math.min(1, p.t / 12, (def.life - p.t) / 20);
        fx.fillStyle(c, (def.id === 'mire' ? 0.3 : 0.1) * a).fillEllipse(p.x, p.y, def.w, def.h);
        fx.lineStyle(2, c, 0.55 * a).strokeEllipse(p.x, p.y, def.w, def.h);
        if (Math.random() < 0.3) this.spark({ kind: 'dot', x: p.x + (Math.random() - 0.5) * def.w * 0.8, y: p.y + (Math.random() - 0.5) * def.h * 0.5, vx: 0, vy: -1, c, size: 4, life: 30 });
        break;
      }
      case 'ring':
        fx.lineStyle(12, c, 0.25).strokeEllipse(p.x, p.y, 46, 20 + Math.sin(t * 30) * 9);
        fx.lineStyle(4, 0xffffff, 0.95).strokeEllipse(p.x, p.y, 46, 20 + Math.sin(t * 30) * 9);
        break;
      case 'hole': {
        bodies.fillStyle(0x000000, 1).fillCircle(p.x, p.y, 44);
        for (let i = 0; i < 4; i++) {
          const r = 50 + ((t * 160 + i * 42) % 168);
          fx.lineStyle(3, c, 0.7 * (1 - r / 220)).strokeCircle(p.x, p.y, 268 - r);
        }
        fx.lineStyle(5, 0xffffff, 0.8).strokeEllipse(p.x, p.y, 96, 90 + Math.sin(t * 20) * 6);
        break;
      }
    }
    void w;
  }

  private drawObjects(w: World, d: Driver) {
    const { objs: g, fx } = this.g;
    const map = d.cfg.map;
    const { edge, body } = this.pal;
    const t = this.time0;
    for (const p of map.plats) {
      if (p.t !== 'moving') continue;
      const q = platformPos(p, w.mt);
      g.fillStyle(body, 1).fillRoundedRect(q.x, q.y, p.w, p.h, 6).lineStyle(1, edge, 0.4).strokeRoundedRect(q.x, q.y, p.w, p.h, 6);
      g.fillStyle(0xffffff, 0.95).fillRect(q.x + 4, q.y, p.w - 8, 2.5);
      for (let i = 0; i < 3; i++) g.fillStyle(edge, 0.5).fillCircle(q.x + p.w / 2 + (i - 1) * 16, q.y + 11, 2);
    }
    map.objs.forEach((o, i) => {
      const s = w.o[i]!;
      const cx = o.x + o.w / 2;
      const cy = o.y + o.h / 2;
      const shake = s.t > 0 && s.hp > 0 && (o.t === 'crate' || o.t === 'barrel') ? (Math.random() - 0.5) * 5 : 0;
      switch (o.t) {
        case 'spikes':
          for (let x = o.x; x < o.x + o.w - 6; x += 20) g.fillStyle(0xd8dee8, 0.95).fillTriangle(x + 1, o.y + o.h, x + 19, o.y + o.h, x + 10, o.y);
          fx.fillStyle(0xff4d5e, 0.1).fillRect(o.x, o.y - 6, o.w, o.h + 6);
          break;
        case 'lava': {
          g.fillStyle(0xd8441a, 1).fillRect(o.x, o.y + 6, o.w, o.h - 6);
          for (let x = o.x; x < o.x + o.w; x += 14) g.fillStyle(0xffa23c, 1).fillRect(x, o.y + 4 + Math.sin(t * 2.4 + x * 0.05) * 3, 14, 5);
          fx.fillStyle(0xff6a2e, 0.12).fillRect(o.x - 20, o.y - 46, o.w + 40, 50);
          if (Math.random() < 0.12) this.spark({ kind: 'dot', x: o.x + Math.random() * o.w, y: o.y + 4, vx: (Math.random() - 0.5) * 0.6, vy: -1.5 - Math.random() * 2, c: 0xffa23c, size: 3, life: 50 });
          break;
        }
        case 'pad':
          g.fillStyle(0x14101f, 1).fillRoundedRect(o.x, o.y + 6, o.w, o.h - 6, 4);
          for (let n = 0; n < 2; n++) {
            const yy = o.y + 4 - ((t * 26 + n * 14) % 28);
            fx.lineStyle(3, 0x7ff0c8, 0.75 * (1 - (o.y + 4 - yy) / 30)).beginPath().moveTo(cx - 14, yy + 6).lineTo(cx, yy - 2).lineTo(cx + 14, yy + 6).strokePath();
          }
          g.fillStyle(0x7ff0c8, 1).fillRect(o.x + 4, o.y + 4, o.w - 8, 3);
          break;
        case 'barrel':
          if (s.hp <= 0) break;
          g.fillStyle(0x2a1114, 1).fillRoundedRect(o.x + shake, o.y, o.w, o.h, 6).lineStyle(2, 0xff5a4d, 0.9).strokeRoundedRect(o.x + shake, o.y, o.w, o.h, 6);
          g.fillStyle(0xff5a4d, 0.9).fillTriangle(cx - 8 + shake, cy + 7, cx + 8 + shake, cy + 7, cx + shake, cy - 8);
          break;
        case 'crate':
          if (s.hp <= 0) break;
          g.fillStyle(0x191422, 1).fillRect(o.x + shake, o.y, o.w, o.h).lineStyle(2.5, 0xb9a88a, 0.85).strokeRect(o.x + 2 + shake, o.y + 2, o.w - 4, o.h - 4);
          g.lineBetween(o.x + 4 + shake, o.y + 4, o.x + o.w - 4 + shake, o.y + o.h - 4).lineBetween(o.x + o.w - 4 + shake, o.y + 4, o.x + 4 + shake, o.y + o.h - 4);
          break;
        case 'portal':
          for (let n = 0; n < 4; n++) {
            const k = 1 - ((t * 0.7 + n / 4) % 1);
            fx.lineStyle(3, n % 2 ? 0x8f7bff : 0x5ce0ff, 0.8 * (1 - k * 0.6)).strokeEllipse(cx, cy, o.w * k * 1.25, o.h * k);
          }
          break;
        case 'heal':
          if (s.t > 0) {
            g.lineStyle(2, 0x7ff0a8, 0.25).strokeCircle(cx, cy, 16);
            break;
          }
          this.orb(cx, cy + Math.sin(t * 2.6) * 4, 0x7ff0a8, 0);
      }
    });
    for (const p of w.pick) this.orb(p.x, p.y - 24 + Math.sin(t * 3 + p.id) * 4, [0x7ff0a8, 0xc49bff, 0xffd76a][p.k]!, p.k);
  }
  private orb(x: number, y: number, c: number, k: number) {
    const { objs: g, fx } = this.g;
    fx.fillStyle(c, 0.14).fillCircle(x, y, 26);
    g.fillStyle(0x0b0812, 0.9).fillCircle(x, y, 16).lineStyle(2, c, 1).strokeCircle(x, y, 16);
    g.fillStyle(c, 1);
    if (k === 0) g.fillRect(x - 7, y - 2, 14, 4).fillRect(x - 2, y - 7, 4, 14);
    else if (k === 1) g.fillTriangle(x + 3, y - 9, x - 6, y + 2, x + 1, y + 2).fillTriangle(x - 3, y + 9, x + 6, y - 2, x - 1, y - 2);
    else g.fillTriangle(x - 6, y - 6, x - 6, y + 6, x + 1, y).fillTriangle(x + 1, y - 6, x + 1, y + 6, x + 8, y);
  }
  private drawZone(w: World, d: Driver, v: { l: number; r: number }) {
    const { over, fx } = this.g;
    const c = settings.colorblind ? 0xffb000 : 0xff3d6a;
    const top = this.cam.y - this.cam.h;
    const h = this.cam.h * 2;
    for (const s of [-1, 1]) {
      const e = w.zoneX + s * w.zoneR;
      const [a, b] = s < 0 ? [v.l, e] : [e, v.r];
      if (b <= a) continue;
      over.fillStyle(c, 0.13).fillRect(a, top, b - a, h);
      fx.lineStyle(5, c, 0.8).lineBetween(e, top, e, top + h);
      fx.lineStyle(24, c, 0.14).lineBetween(e, top, e, top + h);
    }
    void d;
  }

  // ---------- Partikel ----------
  private spark(s: Partial<Spark> & Pick<Spark, 'x' | 'y' | 'kind'>) {
    const max = { low: 90, medium: 240, high: 520 }[settings.quality];
    if (this.sparks.length >= max) return;
    this.sparks.push({ vx: 0, vy: 0, g: 0, t: 0, life: 20, size: 4, c: 0xffffff, ...s });
  }
  private burst(n: number, x: number, y: number, c: number, speed: number, dir = 0, kind: Spark['kind'] = 'line') {
    const m = { low: 0.35, medium: 0.7, high: 1 }[settings.quality];
    for (let i = 0; i < n * m; i++) {
      const a = dir ? (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.7 : Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.9);
      this.spark({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, g: 0.22, c: Math.random() < 0.35 ? 0xffffff : c, size: 1.5 + Math.random() * 2.5, life: 14 + Math.random() * 18 });
    }
  }
  private drawSparks(k: number) {
    const g = this.g.fx;
    this.sparks = this.sparks.filter((s) => {
      s.t += k;
      if (s.t >= s.life) return false;
      s.x += s.vx * k;
      s.y += s.vy * k;
      s.vy += s.g * k;
      s.vx *= Math.pow(0.95, k);
      const q = 1 - s.t / s.life;
      if (s.kind === 'line') g.lineStyle(s.size * q + 0.5, s.c, q).lineBetween(s.x, s.y, s.x - s.vx * 2.2, s.y - s.vy * 2.2);
      else if (s.kind === 'dot') g.fillStyle(s.c, q).fillCircle(s.x, s.y, s.size * q);
      else if (s.kind === 'smoke') g.fillStyle(s.c, q * 0.22).fillCircle(s.x, s.y, s.size * (1.6 - q * 0.8));
      else if (s.kind === 'ring') g.lineStyle(7 * q + 1, s.c, q).strokeCircle(s.x, s.y, s.size * (1 - q * q));
      else if (s.kind === 'flash') g.fillStyle(s.c, q * 0.85).fillCircle(s.x, s.y, s.size * (0.5 + q * 0.5));
      else g.fillStyle(s.c, q).fillTriangle(s.x - s.size * 2, s.y, s.x + s.size * 2, s.y + s.size, s.x, s.y - s.size * 2);
      return true;
    });
  }
  private kick(v: number, x: number) {
    // Weit entfernte Treffer wackeln weniger.
    const far = Math.max(0.15, 1 - Math.abs(x - this.cam.x) / 1400);
    this.shake = Math.min(46, this.shake + v * settings.shake * far);
  }
  private pop(x: number, y: number, text: string, color: string, size = 26) {
    if (settings.quality === 'low' && this.pops.length > 4) return;
    const o = this.add.text(x + (Math.random() - 0.5) * 24, y, text, { fontFamily: 'Archivo Variable, sans-serif', fontSize: `${size * 2}px`, fontStyle: '800', color, stroke: '#050408', strokeThickness: 7 }).setOrigin(0.5).setScale(0.5);
    this.cameras.main.ignore(o);
    this.pops.push({ o, t: 0, vy: -2.6 });
  }

  private onEvent([type, x, y, a, b, c]: GameEvent, d: Driver, w: World) {
    const pan = Math.max(-0.8, Math.min(0.8, (x - this.cam.x) / 700));
    const near = Math.abs(x - this.cam.x) < this.cam.h * 1.6;
    const fxOf = (i: number) => (d.cfg.players[i] ? skinOf(d.cfg.players[i]!.ch, d.cfg.players[i]!.skin).fx : 0xffffff);
    switch (type) {
      case EV.HIT: {
        if (!near) return;
        const col = fxOf(b);
        const dir = w.f[b] && w.f[c] ? Math.sign(w.f[c]!.x - w.f[b]!.x) || 1 : 0;
        const big = a >= 12;
        this.spark({ kind: 'flash', x, y, c: 0xffffff, size: 14 + a * 1.6, life: 7 });
        this.spark({ kind: 'ring', x, y, c: col, size: 26 + a * 3.4, life: 15 });
        this.burst(8 + a * 1.3, x, y, col, 6 + a * 0.45, dir);
        if (big) this.burst(8, x, y, col, 5, 0, 'shard');
        this.kick(a * 0.95, x);
        sfx.hit(a, pan);
        this.pop(x, y - 30, String(Math.max(1, Math.round(a))), big ? '#ffd9a0' : '#ffffff', 20 + Math.min(22, a));
        if (c === d.you) haptic(big ? 'heavy' : 'medium');
        else if (b === d.you) haptic('light');
        break;
      }
      case EV.BLOCK:
        this.burst(7, x, y, 0xbfc8ff, 5);
        this.spark({ kind: 'ring', x, y, c: 0xbfc8ff, size: 30, life: 10 });
        this.kick(c * 0.3, x);
        sfx.block(pan);
        break;
      case EV.PARRY:
        this.spark({ kind: 'flash', x, y, size: 50, life: 10 });
        this.spark({ kind: 'ring', x, y, size: 120, life: 20 });
        this.spark({ kind: 'ring', x, y, c: 0xffe9a8, size: 78, life: 26 });
        this.burst(22, x, y, 0xffe9a8, 10);
        this.kick(9, x);
        sfx.parry(pan);
        this.pop(x, y - 46, 'PARRY', '#ffe9a8', 30);
        if (a === d.you) haptic('success');
        break;
      case EV.GUARD_BREAK:
        this.burst(26, x, y, 0xff6a5c, 9, 0, 'shard');
        this.kick(14, x);
        sfx.guardBreak();
        this.pop(x, y - 46, 'BREAK', '#ff9b8f', 30);
        break;
      case EV.KO: {
        this.spark({ kind: 'flash', x, y, size: 120, life: 12 });
        this.spark({ kind: 'ring', x, y, c: fxOf(a), size: 240, life: 30 });
        this.burst(60, x, y, fxOf(a), 15);
        this.burst(18, x, y, fxOf(a), 9, 0, 'shard');
        if (near) {
          this.kick(30, x);
          sfx.ko();
        }
        if (a === d.you) haptic('error');
        if (d.cfg.mode === 'ffa' && a === d.you) this.planCut(a, b, 450, 1000, 150, 0.52);
        else if (d.cfg.mode === 'royale' && a === d.you) this.planCut(a, b, 900, 1400, 350, 0.55);
        else if (isElimination(d.cfg)) this.lastKo = { victim: a, killer: b };
        break;
      }
      case EV.ROUND_END: {
        const o = this.lastKo;
        this.lastKo = null;
        if (o && d.kind !== 'replay') this.planCut(o.victim, o.killer, 1750, 1100, 500, 0.5);
        break;
      }
      case EV.ROUND_START:
        sfx.go();
        this.endCut();
        break;
      case EV.JUMP:
        for (let i = 0; i < 4; i++) this.spark({ kind: 'smoke', x: x + (Math.random() - 0.5) * 24, y, vx: (Math.random() - 0.5) * 2, vy: -0.4, c: this.pal.ambient, size: 9, life: 16 });
        if (near) sfx.jump(pan);
        break;
      case EV.LAND:
        for (let i = 0; i < Math.min(8, b * 0.6); i++) this.spark({ kind: 'smoke', x, y: y - 2, vx: (Math.random() - 0.5) * 6, vy: -0.5, c: this.pal.ambient, size: 8 + b * 0.5, life: 18 });
        if (near && b > 7) sfx.land(pan);
        if (b > 16) this.kick(5, x);
        break;
      case EV.DASH:
        this.burst(6, x - b * 10, y, fxOf(a), 6, -b);
        if (near) sfx.dash(pan);
        break;
      case EV.SWING:
        if (near) sfx.swing(pan, MOVES[b]?.rank === 3);
        break;
      case EV.SPAWN:
        this.spark({ kind: 'ring', x, y, c: fxOf(a), size: 44, life: 12 });
        if (near && PROJECTILES[b]?.id !== 'mire') sfx.shoot(pan);
        break;
      case EV.PROJ_HIT:
        this.burst(10, x, y, fxOf(a), 6);
        break;
      case EV.EXPLODE:
        if (c === 1) {
          this.burst(20, x, y, fxOf(b), 9);
          this.kick(7, x);
        } else {
          this.spark({ kind: 'flash', x, y, size: a * 0.9, life: 12, c: 0xffe2b8 });
          this.spark({ kind: 'ring', x, y, c: fxOf(b), size: a * 1.25, life: 22 });
          this.burst(34, x, y, 0xffb066, 12);
          for (let i = 0; i < 12; i++) this.spark({ kind: 'smoke', x, y, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.7) * 6, c: fxOf(b), size: 26, life: 30 });
          this.kick(18, x);
        }
        if (near) sfx.explode(pan);
        break;
      case EV.GRAB:
        sfx.grab(pan);
        break;
      case EV.THROW:
        sfx.throwIt(pan);
        this.kick(6, x);
        break;
      case EV.TECH:
        this.burst(14, x, y, 0xffffff, 7);
        this.pop(x, y - 40, 'TECH', '#bfe6ff', 24);
        sfx.block(pan);
        break;
      case EV.PICKUP:
        this.burst(16, x, y, [0x7ff0a8, 0xc49bff, 0xffd76a][b] ?? 0xffffff, 6);
        if (near) sfx.pickup();
        break;
      case EV.PAD:
        this.burst(12, x, y, 0x7ff0c8, 8);
        if (near) sfx.pad(pan);
        break;
      case EV.ULT:
        this.spark({ kind: 'ring', x, y, c: fxOf(a), size: 320, life: 34 });
        this.spark({ kind: 'flash', x, y, c: fxOf(a), size: 150, life: 14 });
        this.kick(10, x);
        if (near) sfx.ult();
        if (a === d.you) haptic('heavy');
        break;
      case EV.SPECIAL:
        if (near) sfx.special(pan);
        break;
      case EV.TELEPORT:
        this.burst(18, x, y, b === 2 ? 0x5ce0ff : fxOf(a), 7);
        this.spark({ kind: 'ring', x, y, c: fxOf(a), size: 70, life: 16 });
        if (near) sfx.teleport(pan);
        break;
      case EV.BREAK:
        this.burst(b ? 26 : 8, x, y, 0xb9a88a, b ? 9 : 5, 0, 'shard');
        sfx.hit(b ? 14 : 6, pan);
        break;
      case EV.RESPAWN:
        this.spark({ kind: 'ring', x, y, c: fxOf(a), size: 130, life: 26 });
        this.burst(20, x, y, fxOf(a), 8);
        break;
      case EV.HURT:
        if (b !== 2 && b !== 4) {
          this.burst(16, x, y, b === 1 ? 0xff8a3c : 0xff5a6e, 8);
          this.kick(7, x);
        }
        if (near && b !== 2) sfx.hurt(pan);
        if (a === d.you) haptic('light');
        break;
      case EV.MATCH_END:
        if (d.you >= 0) (d.cfg.players[d.you]!.team === a ? sfx.win : sfx.lose)();
        break;
    }
  }
  private lastKo: { victim: number; killer: number } | null = null;
}

let game: Phaser.Game | null = null;
export const scene = new ArenaScene();
export function bootGame(parent: HTMLElement) {
  game = new Phaser.Game({
    type: Phaser.AUTO, parent, backgroundColor: '#050408', scene, banner: false, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false, gamepad: false },
    scale: { mode: Phaser.Scale.NONE, width: 320, height: 180 }, render: { antialias: true, powerPreference: 'high-performance' }, fps: { limit: 60, smoothStep: false },
  });
  game.events.once('ready', () => {
    applyResolution();
    applyFps();
    sleepGame();
  });
  addEventListener('resize', applyResolution);
  onSetting((k) => {
    if (k === 'resolution' || k === 'quality') applyResolution();
    if (k === 'fps') applyFps();
  });
}
/** Canvas in Gerätepixeln mal Auflösungsfaktor, per CSS auf volle Größe gezogen. */
function applyResolution() {
  if (!game?.isBooted) return;
  const r = Math.min(2, devicePixelRatio || 1) * (settings.resolution / 100);
  game.scale.resize(Math.max(320, Math.round(innerWidth * r)), Math.max(180, Math.round(innerHeight * r)));
  game.canvas.style.width = '100%';
  game.canvas.style.height = '100%';
}
function applyFps() {
  if (!game?.isBooted) return;
  const loop = game.loop as unknown as { fpsLimit: number; hasFpsLimit: boolean; _limitRate: number; running: boolean; sleep(): void; wake(): void };
  const was = loop.running;
  loop.sleep();
  loop.fpsLimit = settings.fps;
  loop.hasFpsLimit = settings.fps > 0;
  // Etwas Spielraum, damit 60 Hz nicht jedes zweite Bild auslassen.
  loop._limitRate = settings.fps ? 1000 / settings.fps - 1 : 0;
  if (was) loop.wake();
}
/** Im Menü rechnet Phaser nicht mit. */
export const sleepGame = () => game?.loop.sleep();
export const wakeGame = () => game?.loop.wake();
