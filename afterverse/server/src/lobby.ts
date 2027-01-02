import {
  MAPS, MODE_INFO, RECONNECT_MS, DUEL_MAPS, FFA_MAPS, ROYALE_MAPS, TEAM_MAPS, validateMap,
  type LobbyMember, type LobbyState, type MapData, type MatchConfig, type OnlineMode, type PlayerConfig, type PublicProfile,
} from '@afterverse/shared';
import { randomInt } from 'node:crypto';
import { Oops, need } from './errors';
import type { Hub } from './hub';
import { code } from './store';

export const mapsFor = (m: OnlineMode) => (m === 'royale' ? ROYALE_MAPS : m === 'ffa' ? FFA_MAPS : m === 'duel' ? DUEL_MAPS : TEAM_MAPS);
export const pick = <T>(a: readonly T[]): T => a[randomInt(a.length)]!;

export function buildConfig(mode: OnlineMode, map: MapData, people: { p: PublicProfile; team: number; bot: number }[], o: Partial<Pick<MatchConfig, 'rounds' | 'time' | 'score'>> = {}): MatchConfig {
  const info = MODE_INFO[mode];
  const players: PlayerConfig[] = people.map(({ p, team, bot }, i) => ({ id: p.id, name: p.name, ch: p.ch, skin: p.skin, team: info.teams ? team : i, bot, ...(p.badge ? { badge: p.badge } : {}) }));
  return { mode, map, players, rounds: o.rounds ?? info.rounds, time: o.time ?? info.time, score: o.score ?? info.score, seed: randomInt(2 ** 31 - 1) };
}

export class Lobby {
  readonly code = code(5);
  members: LobbyMember[] = [];
  map: string;
  mapName: string;
  /** Daten und Code einer eigenen Map. */
  custom?: { data: MapData; code: string };
  rounds: number;
  time: number;
  score: number;
  state: LobbyState['state'] = 'open';
  roomId?: string;
  private timers = new Map<string, NodeJS.Timeout>();
  private botNo = 0;

  constructor(readonly hub: Hub, public mode: OnlineMode, public isPublic: boolean, public hostId: string) {
    const i = MODE_INFO[mode];
    this.map = mapsFor(mode)[0]!;
    this.mapName = MAPS[this.map]!.name;
    this.rounds = i.rounds;
    this.time = i.time;
    this.score = i.score;
  }
  get max() {
    return MODE_INFO[this.mode].lobbyMax;
  }
  get players() {
    return this.members.filter((m) => !m.spectator);
  }
  view(): LobbyState {
    return {
      code: this.code, hostId: this.hostId, isPublic: this.isPublic, mode: this.mode, map: this.map, mapName: this.mapName, rounds: this.rounds, time: this.time, score: this.score,
      members: this.members, max: this.max, state: this.state,
    };
  }
  sync() {
    for (const m of this.members) if (!m.bot) this.hub.push(m.id, 'lobby', this.view());
  }
  private smallerTeam() {
    const n = [0, 0];
    for (const m of this.players) n[m.team]!++;
    return n[0]! <= n[1]! ? 0 : 1;
  }
  async join(userId: string, spectate = false) {
    const old = this.members.find((m) => m.id === userId);
    if (old) {
      old.online = true;
      clearTimeout(this.timers.get(userId));
      return this.sync();
    }
    if (this.members.length >= 24) throw new Oops('lobby_full');
    const spectator = spectate || this.state === 'match';
    if (!spectator && this.players.length >= this.max) throw new Oops('lobby_full');
    const p = await this.hub.store.publicProfile(userId);
    // Nach dem Warten erneut prüfen: Ein anderer könnte den Platz bekommen haben.
    if (!spectator && this.players.length >= this.max) throw new Oops('lobby_full');
    this.members.push({ ...p, team: this.smallerTeam(), ready: userId === this.hostId, bot: 0, spectator, online: true });
    this.sync();
    if (this.state === 'match' && this.roomId) this.hub.rooms.get(this.roomId)?.addSpectator(userId);
  }
  leave(userId: string) {
    clearTimeout(this.timers.get(userId));
    this.members = this.members.filter((m) => m.id !== userId);
    const humans = this.members.filter((m) => !m.bot);
    if (!humans.length) return this.hub.closeLobby(this);
    if (this.hostId === userId) {
      const h = humans.find((m) => m.online) ?? humans[0]!;
      this.hostId = h.id;
      h.ready = true;
    }
    if (this.state === 'queue') this.hub.queues.leave(this.hostId, true);
    this.sync();
  }
  offline(userId: string) {
    const m = this.members.find((x) => x.id === userId);
    if (!m) return;
    m.online = false;
    if (userId !== this.hostId) m.ready = false;
    clearTimeout(this.timers.get(userId));
    this.timers.set(userId, setTimeout(() => this.hub.leaveLobby(userId), RECONNECT_MS).unref());
    this.sync();
  }
  async refreshMember(userId: string) {
    const m = this.members.find((x) => x.id === userId);
    if (!m) return;
    Object.assign(m, await this.hub.store.publicProfile(userId));
    this.sync();
  }

  async update(userId: string, u: { mode?: OnlineMode; isPublic?: boolean; map?: string; rounds?: number; time?: number; score?: number }) {
    this.host(userId);
    if (u.mode && u.mode !== this.mode) {
      const info = MODE_INFO[u.mode];
      this.mode = u.mode;
      this.rounds = info.rounds;
      this.time = info.time;
      this.score = info.score;
      if (!this.custom) this.setMap(mapsFor(u.mode)[0]!);
      // Überzählige Bots entfernen, überzählige Menschen werden Zuschauer.
      while (this.players.length > this.max) {
        const bot = [...this.players].reverse().find((m) => m.bot);
        if (bot) this.members = this.members.filter((m) => m !== bot);
        else [...this.players].reverse().find((m) => m.id !== this.hostId)!.spectator = true;
      }
      const all = this.players;
      all.forEach((m, i) => (m.team = i % 2));
    }
    if (u.isPublic !== undefined) this.isPublic = u.isPublic;
    if (u.rounds) this.rounds = u.rounds;
    if (u.time) this.time = u.time;
    if (u.score) this.score = u.score;
    if (u.map) {
      if (u.map.startsWith('code:')) {
        const m = await this.hub.store.mapByCode(u.map.slice(5));
        const v = validateMap(m.data);
        if (!v.ok) throw new Oops('map_invalid');
        // Öffentliche Lobbys nur mit veröffentlichten Maps.
        if (this.isPublic && !m.info.isPublic) throw new Oops('map_private');
        this.custom = { data: v.map, code: m.info.code };
        this.map = `code:${m.info.code}`;
        this.mapName = v.map.name;
      } else this.setMap(u.map);
    }
    if (this.isPublic && this.custom && !(await this.hub.store.mapByCode(this.custom.code)).info.isPublic) this.setMap(mapsFor(this.mode)[0]!);
    for (const m of this.players) if (!m.bot && m.id !== this.hostId) m.ready = false;
    this.sync();
  }
  private setMap(id: string) {
    if (!mapsFor(this.mode).includes(id) && id !== 'random') throw new Oops('invalid');
    this.map = id;
    this.custom = undefined;
    this.mapName = id === 'random' ? '' : MAPS[id]!.name;
  }
  host(userId: string) {
    if (this.hostId !== userId) throw new Oops('host_only');
    if (this.state === 'match') throw new Oops('in_match');
    if (this.state === 'queue') this.hub.queues.leave(userId);
  }
  member(userId: string) {
    return need(this.members.find((m) => m.id === userId), 'not_found');
  }
  ready(userId: string, ready: boolean) {
    this.member(userId).ready = ready || userId === this.hostId;
    this.sync();
  }
  team(userId: string, team: number) {
    const m = this.member(userId);
    if (MODE_INFO[this.mode].teams) m.team = team;
    this.sync();
  }
  spectate(userId: string, on: boolean) {
    const m = this.member(userId);
    if (!on && m.spectator && this.players.length >= this.max) throw new Oops('lobby_full');
    m.spectator = on;
    if (!on) m.team = this.smallerTeam();
    this.sync();
  }
  bot(userId: string, add?: number, remove?: string) {
    this.host(userId);
    if (remove) this.members = this.members.filter((m) => !(m.bot && m.id === remove));
    if (add) {
      if (this.players.length >= this.max) throw new Oops('lobby_full');
      const no = ++this.botNo;
      this.members.push({
        id: `bot:${no}`, name: `Bot ${no}`, level: 0, rating: 0, badge: null, ch: randomInt(8), skin: 0, team: this.smallerTeam(), ready: true, bot: add, spectator: false, online: true,
      });
    }
    this.sync();
  }
  kick(userId: string, id: string) {
    this.host(userId);
    if (id === userId) throw new Oops('self');
    this.member(id);
    this.hub.leaveLobby(id);
    this.hub.push(id, 'lobby', null);
  }

  start(userId: string) {
    this.host(userId);
    const ps = this.players;
    if (ps.length < 2) throw new Oops('need_players');
    if (ps.some((m) => !m.ready || !m.online)) throw new Oops('not_ready');
    if (MODE_INFO[this.mode].teams) {
      const a = ps.filter((m) => m.team === 0).length;
      if (a !== ps.length - a) throw new Oops('need_teams');
    }
    if (ps.some((m) => !m.bot && this.hub.roomOf(m.id))) throw new Oops('in_match');
    // Teams abwechselnd aufstellen, damit Spawnpunkte passen.
    const order = [...ps].sort((a, b) => a.team - b.team);
    const map = this.custom?.data ?? MAPS[this.map === 'random' ? pick(mapsFor(this.mode)) : this.map]!;
    const cfg = buildConfig(this.mode, map, order.map((p) => ({ p, team: p.team, bot: p.bot })), this);
    this.state = 'match';
    const room = this.hub.openRoom({
      cfg, ranked: false, hidden: !this.isPublic, mapCode: this.custom?.code, spectators: this.members.filter((m) => m.spectator && !m.bot && m.online).map((m) => m.id),
      onEnd: () => {
        this.state = 'open';
        this.roomId = undefined;
        for (const m of this.members) if (!m.bot && m.id !== this.hostId) m.ready = false;
        this.sync();
      },
    });
    this.roomId = room.id;
    this.sync();
  }
}
