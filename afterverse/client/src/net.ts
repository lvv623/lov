/** Verbindung zum Spielserver und gemeinsamer Zustand aller Menüs. */
import { io, type Socket } from 'socket.io-client';
import {
  ERRORS, PROTOCOL, type ChatMessage, type ErrorCode, type Friend, type LobbyState, type MatchResult, type Me, type PushMap, type PushName, type RpcMap, type RpcName, type ServerInfo, type Snapshot,
} from '@afterverse/shared';
import { settings, tt } from './settings';

export class NetError extends Error {
  constructor(readonly code: ErrorCode) {
    super(tt(ERRORS[code] ?? ERRORS.internal));
  }
}
export type Status = 'offline' | 'connecting' | 'online';
export interface State {
  status: Status;
  /** Anmeldung nötig (Supabase ohne Sitzung). */
  needLogin: boolean;
  me: Me | null;
  lobby: LobbyState | null;
  queue: PushMap['queue'];
  friends: Friend[];
  chats: Record<string, ChatMessage[]>;
  /** Ungelesenes je Kanal (global, lobby, Nutzer-ID). */
  unread: Record<string, number>;
  info: ServerInfo | null;
}
export const state: State = { status: 'offline', needLogin: false, me: null, lobby: null, queue: null, friends: [], chats: {}, unread: {}, info: null };
type Key = keyof State;
const subs = new Set<(k: Key) => void>();
export const watch = (f: (k: Key) => void) => (subs.add(f), () => void subs.delete(f));
export function setState<K extends Key>(k: K, v: State[K]) {
  state[k] = v;
  subs.forEach((f) => f(k));
}

/** Gebaute App: Adresse aus VITE_SERVER_URL oder den Einstellungen, im Web derselbe Ursprung. */
const native = location.protocol === 'capacitor:' || (location.hostname === 'localhost' && location.protocol === 'https:');
export const serverUrl = () => (settings.server || (import.meta.env.VITE_SERVER_URL as string | undefined) || (native ? '' : location.origin)).replace(/\/$/, '');

let socket: Socket | null = null;
type Handler = (d: any) => void;
const handlers = new Map<string, Set<Handler>>();
export function on<K extends PushName>(name: K, f: (d: PushMap[K]) => void): () => void;
export function on(name: 's', f: (d: Snapshot) => void): () => void;
export function on(name: 'voice.signal', f: (d: { from: string; data: any }) => void): () => void;
export function on(name: string, f: Handler) {
  if (!handlers.has(name)) handlers.set(name, new Set());
  handlers.get(name)!.add(f);
  return () => void handlers.get(name)!.delete(f);
}
export const sendInput = (seq: number, mask: number) => void (socket?.connected && socket.emit('i', seq, mask));
export const sendSignal = (to: string, data: unknown) => void socket?.emit('voice.signal', { to, data });

export async function rpc<K extends RpcName>(name: K, ...p: RpcMap[K][0] extends void ? [] : [RpcMap[K][0]]): Promise<RpcMap[K][1]> {
  if (!socket?.connected) throw new NetError('offline');
  let r: { ok: true; data: RpcMap[K][1] } | { ok: false; error: ErrorCode };
  try {
    r = await socket.timeout(12_000).emitWithAck('rpc', name, p[0] ?? null);
  } catch {
    throw new NetError('offline');
  }
  if (!r.ok) throw new NetError(r.error);
  return r.data;
}

export async function fetchInfo(): Promise<ServerInfo | null> {
  if (!serverUrl()) return null;
  try {
    const r = await fetch(`${serverUrl()}/api/info`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return null;
    const info = (await r.json()) as ServerInfo;
    setState('info', info);
    return info;
  } catch {
    return null;
  }
}

export function connect(getToken: () => Promise<string | null>) {
  disconnect();
  setState('status', 'connecting');
  const s = io(serverUrl(), {
    transports: ['websocket'], reconnectionDelay: 500, reconnectionDelayMax: 4000,
    auth: (cb) => void getToken().then((token) => cb({ token, protocol: PROTOCOL }), () => cb({ token: null, protocol: PROTOCOL })),
  });
  socket = s;
  s.onAny((name: string, d: unknown) => handlers.get(name)?.forEach((f) => f(d)));
  s.on('connect', () => setState('status', 'online'));
  s.on('disconnect', (why) => {
    if (socket !== s) return;
    setState('status', why === 'io server disconnect' || why === 'io client disconnect' ? 'offline' : 'connecting');
  });
  s.on('connect_error', (e) => {
    if (e.message === 'auth') {
      s.disconnect();
      setState('status', 'offline');
      setState('needLogin', true);
    } else if (!s.active) setTimeout(() => socket === s && s.connect(), 3000);
  });
}
export function disconnect() {
  const s = socket;
  socket = null;
  s?.disconnect();
  setState('status', 'offline');
}
/** Nur für Tests: Verbindung hart kappen, als wäre das Netz weg. */
export const dropConnection = () => void (socket?.io.engine as unknown as { close(): void } | undefined)?.close();

on('me', (m) => setState('me', m));
on('lobby', (l) => {
  if (!l) delete state.chats.lobby;
  setState('lobby', l);
});
on('queue', (q) => setState('queue', q));
on('friends', (f) => setState('friends', f));
on('presence', (p) => setState('friends', state.friends.map((f) => (f.id === p.id ? { ...f, presence: p.presence, matchId: p.matchId } : f))));
export const chatKey = (m: ChatMessage) => (m.ch === 'dm' ? (m.from.id === state.me?.id ? m.to! : m.from.id) : m.ch);
/** Gerade geöffneter Kanal: dort entsteht nichts Ungelesenes. */
export const openChat = { key: '' };
on('chat', (m) => {
  if (state.friends.some((f) => f.status === 'blocked' && f.id === m.from.id)) return;
  pushChat(m);
  const k = chatKey(m);
  if (m.from.id !== state.me?.id && openChat.key !== k && k !== 'match') setState('unread', { ...state.unread, [k]: (state.unread[k] ?? 0) + 1 });
});
export function pushChat(m: ChatMessage) {
  const k = chatKey(m);
  const list = state.chats[k] ?? [];
  if (list.some((x) => x.id === m.id)) return;
  setState('chats', { ...state.chats, [k]: [...list, m].slice(-100) });
}
export type { MatchResult };
