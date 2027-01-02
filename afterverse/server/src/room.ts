/** Ein laufendes Match. Der Server rechnet allein; Clients schicken nur Tasten. */
import { randomUUID } from 'node:crypto';
import {
  BTN, CLIENT_MASK, PHASE, RECONNECT_MS, SNAP_RATE, TICK_RATE, botInput, createWorld, hashWorld, newMind, packEvent, packWorld, rlePush, step,
  type BotMind, type MatchConfig, type MatchResult, type World,
} from '@afterverse/shared';
import type { Hub, Session } from './hub';
import type { Gain } from './store';

interface Slot {
  userId: string | null;
  queue: { seq: number; mask: number }[];
  last: number;
  ack: number;
  /** Zeitpunkt des Verbindungsabbruchs, 0 = verbunden. */
  lost: number;
  quit: boolean;
  forfeit: boolean;
  mind: BotMind | null;
  track: number[];
}
export interface RoomOptions {
  cfg: MatchConfig;
  ranked: boolean;
  mapCode?: string;
  tournament?: string;
  /** Wird nach dem Speichern aufgerufen. */
  onEnd?: (r: MatchResult) => void;
  spectators?: string[];
  /** Aus einer privaten Lobby: nicht öffentlich aufführen. */
  hidden?: boolean;
}
const SNAP_EVERY = TICK_RATE / SNAP_RATE;
/** Notbremse, falls ein Match nie endet. */
const MAX_TICKS = TICK_RATE * 60 * 20;

export class Room {
  readonly id = randomUUID();
  readonly world: World;
  readonly slots: Slot[];
  readonly spectators = new Set<string>();
  private events: number[][] = [];
  private acc = 0;
  private endAt = 0;
  private closing = false;
  done = false;
  readonly started = Date.now();

  constructor(readonly hub: Hub, readonly o: RoomOptions) {
    this.world = createWorld(o.cfg);
    this.slots = o.cfg.players.map((p, i) => ({
      userId: p.bot ? null : p.id, queue: [], last: 0, ack: 0, lost: 0, quit: false, forfeit: false, track: [], mind: p.bot ? newMind(p.bot, o.cfg.seed + i * 97) : null,
    }));
    for (const s of o.spectators ?? []) this.spectators.add(s);
  }

  get viewers(): string[] {
    return [...this.slots.flatMap((s) => (s.userId && !s.quit ? [s.userId] : [])), ...this.spectators];
  }
  indexOf(userId: string) {
    return this.slots.findIndex((s) => s.userId === userId && !s.quit);
  }

  /** Schickt den Startzustand, auch nach einem Reconnect. */
  sendStart(userId: string, resumed = false) {
    this.hub.push(userId, 'match.start', {
      id: this.id, cfg: this.o.cfg, you: this.indexOf(userId), ranked: this.o.ranked, resumed, offline: this.slots.flatMap((s, i) => (s.lost ? [i] : [])),
    });
  }
  begin() {
    for (const v of this.viewers) this.sendStart(v);
  }

  input(userId: string, seq: number, mask: number) {
    const s = this.slots[this.indexOf(userId)];
    if (!s) return;
    const prev = s.queue.at(-1)?.seq ?? s.ack;
    if (seq <= prev) return;
    s.queue.push({ seq, mask: mask & CLIENT_MASK });
    // Mehr als eine halbe Sekunde Vorlauf ist nie legitim: Älteres verwerfen.
    if (s.queue.length > 30) s.queue.splice(0, s.queue.length - 30);
  }

  connection(userId: string, online: boolean) {
    const i = this.indexOf(userId);
    const s = this.slots[i];
    if (!s) return;
    s.lost = online ? 0 : Date.now();
    s.queue = [];
    s.last = 0;
    if (online) {
      // Der neue Client zählt wieder ab 1.
      s.ack = 0;
      this.sendStart(userId, true);
    }
    for (const v of this.viewers) if (v !== userId) this.hub.push(v, 'match.peer', { i, online, until: online ? 0 : s.lost + RECONNECT_MS });
  }
  quit(userId: string) {
    const s = this.slots[this.indexOf(userId)];
    if (s) {
      if (this.world.phase !== PHASE.MATCH_END) s.forfeit = true;
      s.quit = true;
    }
    this.removeSpectator(userId);
  }
  addSpectator(userId: string) {
    this.spectators.add(userId);
    this.sendStart(userId);
    this.announceSpectators();
  }
  removeSpectator(userId: string) {
    if (this.spectators.delete(userId)) this.announceSpectators();
  }
  private announceSpectators() {
    for (const v of this.viewers) this.hub.push(v, 'match.spectators', this.spectators.size);
  }

  /** Wird von der Hauptschleife aufgerufen. `dt` in Millisekunden. */
  advance(dt: number) {
    if (this.done) return;
    this.acc = Math.min(this.acc + dt, 250);
    while (this.acc >= 1000 / TICK_RATE && !this.done) {
      this.acc -= 1000 / TICK_RATE;
      this.tick();
    }
  }

  private nextMask(s: Slot, i: number): number {
    if (s.forfeit) return BTN.FORFEIT;
    if (s.mind) return botInput(this.o.cfg, this.world, this.world.f[i]!, s.mind);
    if (s.lost) {
      if (Date.now() - s.lost > RECONNECT_MS) s.forfeit = s.quit = true;
      return 0;
    }
    const q = s.queue.shift();
    if (!q) return s.last;
    s.ack = q.seq;
    let mask = q.mask;
    // Rückstau abbauen, damit die Verzögerung nicht wächst; Tastendrücke bleiben dabei erhalten.
    if (s.queue.length > 4) {
      const n = s.queue.shift()!;
      s.ack = n.seq;
      mask = n.mask | (q.mask & ~s.last);
    }
    s.last = mask;
    return mask;
  }

  private tick() {
    const w = this.world;
    const inputs = this.slots.map((s, i) => this.nextMask(s, i));
    if (w.phase !== PHASE.MATCH_END) inputs.forEach((v, i) => rlePush(this.slots[i]!.track, v));
    const was = w.phase;
    step(this.o.cfg, w, inputs);
    for (const e of w.ev) this.events.push(packEvent(w.tick, e));
    if (w.phase === PHASE.MATCH_END && was !== PHASE.MATCH_END) {
      this.endAt = w.tick + 100;
      this.result = this.build();
    }
    if (w.tick % SNAP_EVERY === 0) this.broadcast();
    if (w.tick > MAX_TICKS && !this.endAt) for (const s of this.slots) s.forfeit = true;
    if (this.endAt && w.tick >= this.endAt && !this.closing) {
      this.closing = true;
      void this.finish();
    }
  }

  private broadcast() {
    const snap = packWorld(this.world, this.events);
    this.events = [];
    for (const s of this.slots) if (s.userId && !s.quit && !s.lost) this.hub.socketOf(s.userId)?.emit('s', { ...snap, a: s.ack });
    for (const v of this.spectators) this.hub.socketOf(v)?.volatile.emit('s', { ...snap, a: 0 });
  }

  private result!: MatchResult;
  private replay!: { v: 1; cfg: MatchConfig; tracks: number[][]; ticks: number; hash: number };
  private build(): MatchResult {
    const w = this.world;
    const teams = this.o.cfg.mode === 'duel' || this.o.cfg.mode === 'team2' || this.o.cfg.mode === 'team3';
    this.replay = { v: 1, cfg: this.o.cfg, tracks: this.slots.map((s) => [...s.track]), ticks: w.tick, hash: hashWorld(w) };
    return {
      matchId: this.id, mode: this.o.cfg.mode, ranked: this.o.ranked, winner: w.winner, wins: [...w.wins], seconds: Math.round(w.tick / TICK_RATE), replay: true,
      players: this.o.cfg.players.map((p, i) => ({
        id: p.id, name: p.name, ch: p.ch, skin: p.skin, team: p.team, bot: p.bot, place: teams ? (w.winner === p.team ? 1 : 2) : w.f[i]!.place || 1, quit: this.slots[i]!.forfeit,
        stats: Object.fromEntries(Object.entries(w.stats[i]!).map(([k, v]) => [k, Math.round(v)])) as unknown as (typeof w.stats)[0],
      })),
    };
  }

  private async finish() {
    const r = this.result;
    let gains = new Map<string, Gain>();
    try {
      gains = await this.hub.store.recordMatch({
        id: this.id, mode: r.mode, mapName: this.o.cfg.map.name, mapCode: this.o.mapCode, ranked: r.ranked, tournament: Boolean(this.o.tournament), winner: r.winner, seconds: r.seconds,
        replay: this.replay,
        players: r.players.map((p) => ({ userId: p.bot ? null : p.id, name: p.name, ch: p.ch, skin: p.skin, team: p.team, bot: p.bot, place: p.place, won: p.team === r.winner, quit: p.quit, stats: p.stats })),
      });
    } catch (e) {
      console.error('[match] Speichern fehlgeschlagen', e);
      r.replay = false;
    }
    this.done = true;
    for (const v of this.viewers) this.hub.push(v, 'match.end', { ...r, gain: gains.get(v) });
    this.hub.rooms.delete(this.id);
    for (const s of this.slots) if (s.userId) void this.hub.refresh(s.userId);
    for (const v of this.viewers) this.hub.presenceChanged(v);
    this.o.onEnd?.(r);
  }
}
export type { Session };
