/** Verwaltet angemeldete Spieler, Räume, Lobbys und Warteschlangen. */
import type { Server, Socket } from 'socket.io';
import { TICK_RATE, type ChatMessage, type Friend, type LiveMatch, type OnlineMode, type Presence, type PushMap, type PushName } from '@afterverse/shared';
import { Oops, need } from './errors';
import { Lobby } from './lobby';
import { Queues } from './queue';
import { Room, type RoomOptions } from './room';
import type { Store } from './store';
import { Tournaments } from './tournament';

export interface Session {
  id: string;
  name: string;
  socket: Socket;
  friends: Set<string>;
  voice: string | null;
}

export class Hub {
  readonly sessions = new Map<string, Session>();
  readonly rooms = new Map<string, Room>();
  readonly lobbies = new Map<string, Lobby>();
  private inLobby = new Map<string, Lobby>();
  readonly queues = new Queues(this);
  readonly tours = new Tournaments(this);
  readonly chats = new Map<string, ChatMessage[]>();
  private timers: NodeJS.Timeout[] = [];
  private msg = 0;
  /** Zeitfaktor der Simulation, nur für Tests verändert. */
  speed = 1;

  constructor(readonly io: Server, readonly store: Store) {}

  async start() {
    await this.store.ensureSeason();
    await this.tours.load();
    let last = performance.now();
    const loop = () => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      for (const r of this.rooms.values()) {
        try {
          r.advance(dt * this.speed);
        } catch (e) {
          console.error('[match] abgebrochen', e);
          r.done = true;
          this.rooms.delete(r.id);
        }
      }
    };
    this.timers.push(
      setInterval(loop, 1000 / TICK_RATE / 2),
      setInterval(() => {
        this.queues.match();
        this.tours.tick();
      }, 1000),
      setInterval(() => void this.store.ensureSeason().catch((e) => console.error('[season]', e)), 60_000),
    );
  }
  stop() {
    this.timers.forEach(clearInterval);
  }

  socketOf(id: string) {
    return this.sessions.get(id)?.socket;
  }
  push<K extends PushName>(userId: string, name: K, data: PushMap[K]) {
    this.sessions.get(userId)?.socket.emit(name, data);
  }
  async refresh(userId: string) {
    if (this.sessions.has(userId)) this.push(userId, 'me', await this.store.me(userId));
  }

  // ---------- Anmeldung ----------
  async connect(userId: string, socket: Socket): Promise<Session> {
    await this.store.ensureProfile(userId);
    const [p, friends] = await Promise.all([this.store.publicProfile(userId), this.store.friends(userId)]);
    const old = this.sessions.get(userId);
    const s: Session = { id: userId, name: p.name, socket, friends: new Set(friends.filter((f) => f.status === 'friend').map((f) => f.id)), voice: null };
    if (old) {
      this.leaveVoice(old);
      old.socket.emit('kicked', { reason: 'replaced' });
      old.socket.disconnect(true);
    }
    this.sessions.set(userId, s);
    return s;
  }
  /** Nach der Anmeldung: laufendes Match, Lobby und Status wiederherstellen. */
  async resume(s: Session) {
    this.push(s.id, 'me', await this.store.me(s.id));
    this.push(s.id, 'friends', await this.friendList(s.id));
    this.push(s.id, 'queue', null);
    const lobby = this.inLobby.get(s.id);
    if (lobby) await lobby.join(s.id);
    this.push(s.id, 'lobby', lobby?.view() ?? null);
    this.roomOf(s.id)?.connection(s.id, true);
    this.presenceChanged(s.id);
  }
  disconnect(s: Session) {
    // Wurde die Sitzung bereits ersetzt, gehört der Zustand der neuen.
    if (this.sessions.get(s.id) !== s) return;
    this.leaveVoice(s);
    this.sessions.delete(s.id);
    this.queues.leave(s.id);
    this.inLobby.get(s.id)?.offline(s.id);
    for (const r of this.rooms.values()) r.removeSpectator(s.id);
    this.roomOf(s.id)?.connection(s.id, false);
    this.presenceChanged(s.id, s.friends);
  }

  // ---------- Status ----------
  presence(id: string): { presence: Presence; matchId: string | null } {
    if (!this.sessions.has(id)) return { presence: 'offline', matchId: null };
    const r = this.roomOf(id);
    if (r) return { presence: 'match', matchId: r.id };
    if (this.queues.find(id)) return { presence: 'queue', matchId: null };
    return { presence: this.inLobby.has(id) ? 'lobby' : 'online', matchId: null };
  }
  presenceChanged(id: string, friends = this.sessions.get(id)?.friends) {
    const p = this.presence(id);
    for (const f of friends ?? []) this.push(f, 'presence', { id, ...p });
  }
  async friendList(id: string): Promise<Friend[]> {
    return (await this.store.friends(id)).map((f) => ({ ...f, ...(f.status === 'friend' ? this.presence(f.id) : { presence: 'offline' as const, matchId: null }) }));
  }
  async friendsChanged(...ids: string[]) {
    for (const id of ids) {
      const s = this.sessions.get(id);
      if (!s) continue;
      const list = await this.friendList(id);
      s.friends = new Set(list.filter((f) => f.status === 'friend').map((f) => f.id));
      this.push(id, 'friends', list);
    }
  }

  // ---------- Räume ----------
  roomOf(userId: string): Room | undefined {
    for (const r of this.rooms.values()) if (!r.done && r.indexOf(userId) >= 0) return r;
  }
  openRoom(o: RoomOptions): Room {
    const r = new Room(this, o);
    this.rooms.set(r.id, r);
    for (const v of r.viewers) for (const other of this.rooms.values()) if (other !== r) other.removeSpectator(v);
    r.begin();
    // Wer beim Start gerade nicht verbunden ist, hat die übliche Frist.
    r.slots.forEach((s) => s.userId && !this.sessions.has(s.userId) && r.connection(s.userId, false));
    for (const v of r.viewers) this.presenceChanged(v);
    return r;
  }
  spectate(userId: string, id: string) {
    const r = need(this.rooms.get(id), 'not_found');
    if (this.roomOf(userId)) throw new Oops('in_match');
    // Matches aus privaten Lobbys sehen nur deren Mitglieder und Freunde der Spieler.
    const friends = this.sessions.get(userId)?.friends;
    const near = this.inLobby.get(userId)?.roomId === id || r.viewers.some((v) => friends?.has(v));
    if (r.o.hidden && !near) throw new Oops('not_found');
    this.queues.leave(userId);
    for (const o of this.rooms.values()) o.removeSpectator(userId);
    r.addSpectator(userId);
  }
  leaveMatch(userId: string) {
    const r = this.roomOf(userId);
    for (const o of this.rooms.values()) o.removeSpectator(userId);
    r?.quit(userId);
    this.presenceChanged(userId);
  }
  live(): LiveMatch[] {
    return [...this.rooms.values()]
      .filter((r) => !r.done && !r.o.hidden)
      .slice(-50)
      .map((r) => ({ id: r.id, mode: r.o.cfg.mode, mapName: r.o.cfg.map.name, players: r.o.cfg.players.map((p) => p.name), spectators: r.spectators.size, ranked: r.o.ranked }));
  }

  // ---------- Lobbys ----------
  lobbyOf(id: string) {
    return this.inLobby.get(id);
  }
  async createLobby(userId: string, mode: OnlineMode, isPublic: boolean) {
    if (this.roomOf(userId)) throw new Oops('in_match');
    this.leaveLobby(userId);
    const l = new Lobby(this, mode, isPublic, userId);
    this.lobbies.set(l.code, l);
    this.inLobby.set(userId, l);
    await l.join(userId);
    this.presenceChanged(userId);
    return l;
  }
  async joinLobby(userId: string, c: string, spectate?: boolean) {
    const l = need(this.lobbies.get(c.trim().toUpperCase()), 'lobby_none');
    if (this.roomOf(userId)) throw new Oops('in_match');
    if (this.inLobby.get(userId) !== l) this.leaveLobby(userId);
    this.queues.leave(userId);
    await l.join(userId, spectate);
    this.inLobby.set(userId, l);
    this.presenceChanged(userId);
    return l;
  }
  leaveLobby(userId: string) {
    const l = this.inLobby.get(userId);
    if (!l) return;
    this.queues.leave(userId);
    this.inLobby.delete(userId);
    l.leave(userId);
    const s = this.sessions.get(userId);
    if (s?.voice === `lobby:${l.code}`) this.leaveVoice(s);
    this.presenceChanged(userId);
  }
  closeLobby(l: Lobby) {
    this.lobbies.delete(l.code);
    this.chats.delete(`lobby:${l.code}`);
    for (const [id, x] of this.inLobby) if (x === l) this.inLobby.delete(id);
  }

  // ---------- Chat ----------
  /** Raumschlüssel und Empfänger für Lobby- und Matchchat. */
  private audience(userId: string, ch: 'global' | 'lobby' | 'match'): { key: string; ids: Iterable<string> } {
    if (ch === 'global') return { key: 'global', ids: this.sessions.keys() };
    if (ch === 'lobby') {
      const l = need(this.inLobby.get(userId), 'not_found');
      return { key: `lobby:${l.code}`, ids: l.members.filter((m) => !m.bot).map((m) => m.id) };
    }
    const r = need([...this.rooms.values()].find((x) => x.viewers.includes(userId)), 'not_found');
    return { key: `match:${r.id}`, ids: r.viewers };
  }
  say(s: Session, ch: 'global' | 'lobby' | 'match', text: string): ChatMessage {
    const a = this.audience(s.id, ch);
    const m: ChatMessage = { id: `m${++this.msg}`, ch, from: { id: s.id, name: s.name }, text, at: Date.now() };
    if (ch !== 'match') {
      const log = this.chats.get(a.key) ?? [];
      log.push(m);
      if (log.length > 60) log.shift();
      this.chats.set(a.key, log);
    }
    for (const id of a.ids) this.push(id, 'chat', m);
    return m;
  }
  history(userId: string, ch: 'global' | 'lobby' | 'match') {
    try {
      return this.chats.get(this.audience(userId, ch).key) ?? [];
    } catch {
      return [];
    }
  }

  // ---------- Sprachchat (nur Vermittlung, Ton läuft direkt zwischen den Geräten) ----------
  private voiceRoom(userId: string): string {
    const r = [...this.rooms.values()].find((x) => x.indexOf(userId) >= 0);
    const l = this.inLobby.get(userId);
    // Lobby hat Vorrang, damit das Gespräch beim Matchstart weiterläuft.
    if (l) return `lobby:${l.code}`;
    return `match:${need(r, 'not_found').id}`;
  }
  joinVoice(s: Session) {
    this.leaveVoice(s);
    const room = this.voiceRoom(s.id);
    const peers = [...this.sessions.values()].filter((o) => o.voice === room);
    if (peers.length >= 12) throw new Oops('lobby_full');
    s.voice = room;
    for (const p of peers) p.socket.emit('voice.peer', { sid: s.socket.id, id: s.id, name: s.name, joined: true });
    return { self: s.socket.id, peers: peers.map((p) => ({ sid: p.socket.id, id: p.id, name: p.name })) };
  }
  leaveVoice(s: Session) {
    if (!s.voice) return;
    const room = s.voice;
    s.voice = null;
    for (const o of this.sessions.values()) if (o.voice === room) o.socket.emit('voice.peer', { sid: s.socket.id, id: s.id, name: s.name, joined: false });
  }
  signal(s: Session, to: string, data: unknown) {
    if (!s.voice) return;
    for (const o of this.sessions.values()) if (o.socket.id === to && o.voice === s.voice) o.socket.emit('voice.signal', { from: s.socket.id, data });
  }
}
