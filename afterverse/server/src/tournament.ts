import { randomUUID } from 'node:crypto';
import { MAPS, type BracketMatch, type MatchResult, type TournamentState } from '@afterverse/shared';
import { Oops, need } from './errors';
import type { Hub } from './hub';
import { buildConfig, mapsFor, pick } from './lobby';

/** So lange wartet ein Turniermatch auf einen fehlenden Spieler, dann gewinnt der Gegner kampflos. */
const NO_SHOW_MS = Number(process.env.TOURNAMENT_NO_SHOW_MS ?? 60_000);
const PAUSE_MS = Number(process.env.TOURNAMENT_PAUSE_MS ?? 8_000);

export class Tournaments {
  readonly all = new Map<string, TournamentState>();
  /** Frist je Match (`id:runde:index`) und frühester Start. */
  private due = new Map<string, { start: number; deadline: number }>();
  constructor(readonly hub: Hub) {}

  async load() {
    for (const t of await this.hub.store.loadTournaments()) {
      if (t.status === 'running') {
        // Laufende Partien haben den Neustart nicht überlebt: offene Begegnungen neu ansetzen.
        for (const r of t.bracket) for (const m of r) if (m.state === 'live') m.state = 'ready';
      }
      this.all.set(t.id, t);
    }
  }
  list(): TournamentState[] {
    return [...this.all.values()].sort((a, b) => rank(a) - rank(b) || b.created.localeCompare(a.created)).slice(0, 40);
  }
  get(id: string) {
    return need(this.all.get(id), 'not_found');
  }
  private async changed(t: TournamentState) {
    await this.hub.store.saveTournament(t);
    for (const s of this.hub.sessions.values()) this.hub.push(s.id, 'tour', t);
  }
  async create(userId: string, name: string, size: number) {
    if ([...this.all.values()].some((t) => t.hostId === userId && (t.status === 'open' || t.status === 'running'))) throw new Oops('tour_limit');
    const t: TournamentState = { id: randomUUID(), name, size, status: 'open', hostId: userId, players: [], bracket: [], winner: null, created: new Date().toISOString() };
    this.all.set(t.id, t);
    return this.join(userId, t.id);
  }
  async join(userId: string, id: string) {
    const t = this.get(id);
    if (t.players.some((p) => p.id === userId)) return t;
    const p = await this.hub.store.publicProfile(userId);
    if (t.status !== 'open' || t.players.length >= t.size) throw new Oops('tour_closed');
    t.players.push({ id: p.id, name: p.name, ch: p.ch, skin: p.skin });
    if (t.players.length === t.size) this.begin(t);
    await this.changed(t);
    return t;
  }
  async leave(userId: string, id: string) {
    const t = this.get(id);
    if (t.status === 'open') {
      t.players = t.players.filter((p) => p.id !== userId);
      if (t.hostId === userId) t.status = 'cancelled';
    } else if (t.status === 'running') {
      // Aufgabe: offene Begegnung geht an den Gegner.
      t.bracket.forEach((r, ri) => r.forEach((m, mi) => m.state !== 'done' && m.state !== 'live' && (m.a === userId || m.b === userId) && (m.a && m.b ? this.decide(t, ri, mi, m.a === userId ? m.b : m.a) : this.withdrawn.add(`${t.id}:${userId}`))));
    }
    await this.changed(t);
    return t;
  }
  private withdrawn = new Set<string>();
  async start(userId: string, id: string) {
    const t = this.get(id);
    if (t.hostId !== userId) throw new Oops('host_only');
    if (t.status !== 'open') throw new Oops('tour_closed');
    if (t.players.length < 3) throw new Oops('need_players');
    this.begin(t);
    await this.changed(t);
    return t;
  }

  private begin(t: TournamentState) {
    t.status = 'running';
    // Auslosung (Fisher-Yates mit Node-Zufall), dann freie Plätze als Freilose verteilen.
    const ids: (string | null)[] = t.players.map((p) => p.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    }
    let size = 2;
    while (size < ids.length) size *= 2;
    const first: BracketMatch[] = Array.from({ length: size / 2 }, () => ({ a: null, b: null, winner: null, state: 'wait' }));
    first.forEach((m) => (m.a = ids.shift() ?? null));
    first.forEach((m) => (m.b = ids.shift() ?? null));
    t.bracket = [first];
    for (let n = first.length / 2; n >= 1; n /= 2) t.bracket.push(Array.from({ length: n }, () => ({ a: null, b: null, winner: null, state: 'wait' })));
    first.forEach((m, i) => {
      if (m.b) m.state = 'ready';
      else this.decide(t, 0, i, m.a!);
    });
  }

  private decide(t: TournamentState, round: number, index: number, winner: string) {
    const m = t.bracket[round]![index]!;
    m.winner = winner;
    m.state = 'done';
    this.due.delete(`${t.id}:${round}:${index}`);
    const next = t.bracket[round + 1]?.[index >> 1];
    if (!next) {
      t.winner = winner;
      t.status = 'done';
      void this.hub.store.tournamentWon(winner, t.id, 60 * t.players.length).then(() => this.hub.refresh(winner));
      return;
    }
    if (index % 2 === 0) next.a = winner;
    else next.b = winner;
    if (next.a && next.b) {
      next.state = 'ready';
      const gone = [next.a, next.b].find((p) => this.withdrawn.has(`${t.id}:${p}`));
      if (gone) this.decide(t, round + 1, index >> 1, gone === next.a ? next.b : next.a);
    }
  }

  /** Regelmäßiger Takt: fällige Begegnungen starten oder kampflos werten. */
  tick(now = Date.now()) {
    for (const t of this.all.values()) {
      if (t.status !== 'running') continue;
      t.bracket.forEach((r, ri) =>
        r.forEach((m, mi) => {
          if (m.state !== 'ready' || !m.a || !m.b) return;
          const key = `${t.id}:${ri}:${mi}`;
          let d = this.due.get(key);
          const name = (id: string) => t.players.find((p) => p.id === id)?.name ?? '?';
          if (!d) {
            d = { start: now + PAUSE_MS, deadline: now + PAUSE_MS + NO_SHOW_MS };
            this.due.set(key, d);
            for (const [me, opp] of [[m.a, m.b], [m.b, m.a]] as const) this.hub.push(me, 'tour.call', { id: t.id, name: t.name, opponent: name(opp), deadline: d.start });
          }
          if (now < d.start) return;
          const free = (id: string) => this.hub.sessions.has(id) && !this.hub.roomOf(id);
          const fa = free(m.a);
          const fb = free(m.b);
          if (fa && fb) return void this.play(t, ri, mi, m);
          if (now < d.deadline || (this.hub.roomOf(m.a) && this.hub.roomOf(m.b))) return;
          // Kampflos: wer da ist, gewinnt; sind beide weg, entscheidet die Setzung.
          this.decide(t, ri, mi, fb && !fa ? m.b : m.a);
          void this.changed(t);
        }),
      );
    }
  }
  private async play(t: TournamentState, ri: number, mi: number, m: BracketMatch) {
    m.state = 'live';
    const people = await Promise.all([m.a!, m.b!].map((id) => this.hub.store.publicProfile(id)));
    for (const id of [m.a!, m.b!]) this.hub.queues.leave(id);
    const cfg = buildConfig('duel', MAPS[pick(mapsFor('duel'))]!, people.map((p, team) => ({ p, team, bot: 0 })));
    const room = this.hub.openRoom({
      cfg, ranked: false, tournament: t.id,
      onEnd: (r: MatchResult) => {
        // Unentschieden: mehr verursachter Schaden entscheidet.
        const w = r.winner >= 0 ? r.players.find((p) => p.team === r.winner)! : [...r.players].sort((a, b) => b.stats.dealt - a.stats.dealt)[0]!;
        this.decide(t, ri, mi, w.id);
        void this.changed(t);
      },
    });
    m.matchId = room.id;
    await this.changed(t);
  }
}
const rank = (t: TournamentState) => ({ open: 0, running: 1, done: 2, cancelled: 3 })[t.status];
