import { MAPS, MODE_INFO, type OnlineMode, type PublicProfile } from '@afterverse/shared';
import { Oops } from './errors';
import type { Hub } from './hub';
import { buildConfig, mapsFor, pick } from './lobby';

interface Ticket {
  owner: string;
  members: PublicProfile[];
  since: number;
  rating: number;
}
/** Nach dieser Wartezeit starten FFA und Battle Royale auch mit weniger als voller Besetzung. */
const PARTIAL_AFTER = { ffa: 15_000, royale: 30_000 } as Partial<Record<OnlineMode, number>>;

export class Queues {
  private q = new Map<string, Ticket[]>();
  constructor(readonly hub: Hub) {}
  private key = (mode: OnlineMode, ranked: boolean) => (ranked ? `${mode}:r` : mode);

  async join(userId: string, mode: OnlineMode, ranked: boolean) {
    const lobby = this.hub.lobbyOf(userId);
    let ids = [userId];
    if (lobby) {
      lobby.host(userId);
      ids = lobby.players.filter((m) => !m.bot).map((m) => m.id);
      if (ids.length > 1 && lobby.players.some((m) => !m.ready)) throw new Oops('not_ready');
    }
    if (ranked && (mode !== 'duel' || ids.length > 1)) throw new Oops('ranked_solo');
    const info = MODE_INFO[mode];
    if (ids.length > (info.teams ? info.size / 2 : info.size)) throw new Oops('party_size');
    if (ids.some((id) => this.hub.roomOf(id))) throw new Oops('in_match');
    for (const id of ids) this.leave(id);
    const members = await Promise.all(ids.map((id) => this.hub.store.publicProfile(id)));
    const t: Ticket = { owner: userId, members, since: Date.now(), rating: members.reduce((s, m) => s + m.rating, 0) / members.length };
    const k = this.key(mode, ranked);
    this.q.set(k, [...(this.q.get(k) ?? []), t]);
    if (lobby) {
      lobby.state = 'queue';
      lobby.sync();
    }
    this.announce(k);
    for (const id of ids) this.hub.presenceChanged(id);
    this.match();
  }
  find(userId: string): { k: string; t: Ticket } | undefined {
    for (const [k, list] of this.q) for (const t of list) if (t.members.some((m) => m.id === userId)) return { k, t };
  }
  /** Nimmt das Ticket des Spielers (und damit seiner Gruppe) aus der Warteschlange. */
  leave(userId: string, quietLobby = false) {
    const f = this.find(userId);
    if (!f) return;
    this.q.set(f.k, this.q.get(f.k)!.filter((t) => t !== f.t));
    this.release(f.t, quietLobby);
    this.announce(f.k);
  }
  private release(t: Ticket, quiet = false) {
    for (const m of t.members) {
      this.hub.push(m.id, 'queue', null);
      this.hub.presenceChanged(m.id);
    }
    const lobby = this.hub.lobbyOf(t.owner);
    if (lobby?.state === 'queue') {
      lobby.state = 'open';
      if (!quiet) lobby.sync();
    }
  }
  private announce(k: string) {
    const list = this.q.get(k) ?? [];
    const waiting = list.reduce((s, t) => s + t.members.length, 0);
    const [mode, r] = k.split(':') as [OnlineMode, string?];
    for (const t of list) for (const m of t.members) this.hub.push(m.id, 'queue', { mode, ranked: Boolean(r), since: t.since, waiting });
  }
  waiting(mode: OnlineMode) {
    return (this.q.get(mode) ?? []).reduce((s, t) => s + t.members.length, 0);
  }

  /** Wird regelmäßig aufgerufen und stellt Matches zusammen. */
  match(now = Date.now()) {
    for (const [k, list] of this.q) {
      const [mode, r] = k.split(':') as [OnlineMode, string?];
      const info = MODE_INFO[mode];
      let again = true;
      while (again && list.length) {
        again = false;
        const pool = this.q.get(k)!;
        const first = pool[0];
        if (!first) break;
        for (const seed of pool) {
          const group = this.compose(pool, seed, mode, Boolean(r), now);
          if (!group) continue;
          this.q.set(k, pool.filter((t) => !group.tickets.includes(t)));
          for (const t of group.tickets) this.release(t);
          const cfg = buildConfig(mode, MAPS[pick(mapsFor(mode))]!, group.people.map(({ p, team }) => ({ p, team, bot: 0 })), info);
          this.hub.openRoom({ cfg, ranked: Boolean(r) });
          this.announce(k);
          again = true;
          break;
        }
      }
    }
  }
  private compose(pool: Ticket[], seed: Ticket, mode: OnlineMode, ranked: boolean, now: number) {
    const info = MODE_INFO[mode];
    // Der erlaubte Wertungsabstand wächst mit der Wartezeit beider Seiten.
    const near = (t: Ticket) => !ranked || Math.abs(t.rating - seed.rating) <= 100 + ((now - Math.min(t.since, seed.since)) / 1000) * 20;
    const cand = pool.filter((t) => t !== seed && near(t)).sort((a, b) => Math.abs(a.rating - seed.rating) - Math.abs(b.rating - seed.rating) || a.since - b.since);
    if (!info.teams) {
      const tickets = [seed];
      let n = seed.members.length;
      for (const t of cand) if (n + t.members.length <= info.size) {
        tickets.push(t);
        n += t.members.length;
      }
      const oldest = Math.min(...tickets.map((t) => t.since));
      const wait = PARTIAL_AFTER[mode] ?? 0;
      if (n < info.size && (n < info.min || now - oldest < wait)) return null;
      return { tickets, people: tickets.flatMap((t) => t.members).map((p, i) => ({ p, team: i })) };
    }
    const side = info.size / 2;
    const teams: Ticket[][] = [[seed], []];
    const room = [side - seed.members.length, side];
    // Größte Gruppen zuerst einsortieren, Einzelspieler füllen auf.
    for (const t of [...cand].sort((a, b) => b.members.length - a.members.length)) {
      const i = room[1]! >= t.members.length && (room[1]! >= room[0]! || room[0]! < t.members.length) ? 1 : room[0]! >= t.members.length ? 0 : -1;
      if (i < 0) continue;
      teams[i]!.push(t);
      room[i]! -= t.members.length;
    }
    if (room[0] || room[1]) return null;
    return { tickets: teams.flat(), people: teams.flatMap((l, team) => l.flatMap((t) => t.members.map((p) => ({ p, team })))) };
  }
}
