import type { Mode, Stats, Theme } from './sim/types';
import type { Totals } from './data/progression';

export const PROTOCOL = 1;
/** Snapshots pro Sekunde. */
export const SNAP_RATE = 30;
export const RECONNECT_MS = 30_000;

export interface PublicProfile {
  id: string;
  name: string;
  level: number;
  rating: number;
  badge: string | null;
  ch: number;
  skin: number;
}
export interface Me extends PublicProfile {
  xp: number;
  shards: number;
  friendCode: string;
  /** Namen noch nicht selbst gewählt. */
  fresh: boolean;
  items: string[];
  totals: Totals;
  seasonWins: number;
  seasonLosses: number;
  peak: number;
  daily: { streak: number; available: boolean };
  missions: { id: string; progress: number; claimed: boolean }[];
  achievements: string[];
  /** Ausgerüsteter Skin je Figur (Index). */
  skins: Record<string, number>;
  season: { id: number; name: string; ends: string };
}
export type Presence = 'offline' | 'online' | 'lobby' | 'match' | 'queue';
export interface Friend extends PublicProfile {
  status: 'friend' | 'incoming' | 'outgoing' | 'blocked';
  presence: Presence;
  matchId: string | null;
  unread: number;
}
export interface LobbyMember extends PublicProfile {
  team: number;
  ready: boolean;
  bot: number;
  spectator: boolean;
  online: boolean;
}
export interface LobbyState {
  code: string;
  hostId: string;
  isPublic: boolean;
  mode: Mode;
  map: string;
  mapName: string;
  rounds: number;
  time: number;
  score: number;
  members: LobbyMember[];
  max: number;
  /** Laufendes Match oder Warteschlange. */
  state: 'open' | 'queue' | 'match';
}
export interface LobbyListing {
  code: string;
  host: string;
  mode: Mode;
  mapName: string;
  players: number;
  max: number;
  state: LobbyState['state'];
}
export interface LiveMatch {
  id: string;
  mode: Mode;
  mapName: string;
  players: string[];
  spectators: number;
  ranked: boolean;
}
export type Channel = 'global' | 'lobby' | 'match' | 'dm';
export interface ChatMessage {
  id: string;
  ch: Channel;
  from: { id: string; name: string };
  /** Empfänger bei Direktnachrichten. */
  to?: string;
  text: string;
  at: number;
}
export interface PlayerResult {
  id: string;
  name: string;
  ch: number;
  skin: number;
  team: number;
  bot: number;
  place: number;
  quit: boolean;
  stats: Stats;
}
export interface MatchResult {
  matchId: string;
  mode: Mode;
  ranked: boolean;
  winner: number;
  wins: number[];
  seconds: number;
  players: PlayerResult[];
  /** Persönlicher Ertrag, fehlt bei Zuschauern. */
  gain?: { xp: number; shards: number; rating: number; levelBefore: number; levelAfter: number; achievements: string[] };
  replay: boolean;
}
export interface HistoryEntry {
  matchId: string;
  mode: Mode;
  mapName: string;
  ranked: boolean;
  at: string;
  seconds: number;
  won: boolean;
  place: number;
  ch: number;
  ratingDelta: number;
  stats: Stats;
  opponents: string[];
  replay: boolean;
}
export interface MapListing {
  id: string;
  code: string;
  name: string;
  owner: string;
  ownerId: string;
  bg: Theme;
  isPublic: boolean;
  plays: number;
  updated: string;
}
export interface BracketMatch {
  a: string | null;
  b: string | null;
  winner: string | null;
  matchId?: string;
  state: 'wait' | 'ready' | 'live' | 'done';
}
export interface TournamentState {
  id: string;
  name: string;
  size: number;
  status: 'open' | 'running' | 'done' | 'cancelled';
  hostId: string;
  players: { id: string; name: string; ch: number; skin: number }[];
  bracket: BracketMatch[][];
  winner: string | null;
  created: string;
}
export interface LeaderRow extends PublicProfile {
  rank: number;
  wins: number;
  losses: number;
}
export interface ServerInfo {
  protocol: number;
  auth: 'supabase' | 'local';
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  ice: RTCIceServerLike[];
}
export interface RTCIceServerLike {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/** Spieler je Modus: kleinste/größte Zahl im Matchmaking und Obergrenze in Lobbys. */
export const MODE_INFO: Record<Exclude<Mode, 'training'>, { teams: boolean; min: number; size: number; lobbyMax: number; rounds: number; time: number; score: number }> = {
  duel: { teams: true, min: 2, size: 2, lobbyMax: 2, rounds: 2, time: 99, score: 0 },
  team2: { teams: true, min: 4, size: 4, lobbyMax: 4, rounds: 2, time: 120, score: 0 },
  team3: { teams: true, min: 6, size: 6, lobbyMax: 6, rounds: 2, time: 150, score: 0 },
  ffa: { teams: false, min: 3, size: 6, lobbyMax: 6, rounds: 1, time: 240, score: 10 },
  royale: { teams: false, min: 4, size: 12, lobbyMax: 12, rounds: 1, time: 300, score: 0 },
};
export type OnlineMode = keyof typeof MODE_INFO;

/** Alle Anfragen Client → Server: [Parameter, Antwort]. */
export interface RpcMap {
  'me.get': [void, Me];
  'me.rename': [{ name: string }, Me];
  'me.equip': [{ ch: string; skin?: number }, Me];
  'me.badge': [{ id: string | null }, Me];
  'me.delete': [void, null];
  'daily.claim': [void, { shards: number; me: Me }];
  'mission.claim': [{ id: string }, { shards: number; xp: number; me: Me }];
  'shop.buy': [{ item: string }, Me];
  'profile.get': [{ id: string }, { profile: PublicProfile; totals: Totals; achievements: string[]; wins: number; losses: number; peak: number; since: string }];
  'history.list': [{ id?: string }, HistoryEntry[]];
  'replay.get': [{ matchId: string }, import('./sim/codec').ReplayData];
  'ladder.get': [{ season?: number; scope: 'global' | 'friends' }, { rows: LeaderRow[]; me: LeaderRow | null; seasons: { id: number; name: string; ends: string }[]; season: number }];
  'friends.list': [void, Friend[]];
  'friends.add': [{ query: string }, Friend[]];
  'friends.accept': [{ id: string }, Friend[]];
  'friends.remove': [{ id: string }, Friend[]];
  'friends.block': [{ id: string }, Friend[]];
  'user.report': [{ id: string; reason: string; details?: string }, null];
  'chat.send': [{ ch: Channel; to?: string; text: string }, ChatMessage];
  'chat.history': [{ ch: Channel; to?: string }, ChatMessage[]];
  'lobby.create': [{ mode: OnlineMode; isPublic: boolean }, LobbyState];
  'lobby.join': [{ code: string; spectate?: boolean }, LobbyState];
  'lobby.leave': [void, null];
  'lobby.update': [{ mode?: OnlineMode; isPublic?: boolean; map?: string; rounds?: number; time?: number; score?: number }, LobbyState];
  'lobby.ready': [{ ready: boolean }, LobbyState];
  'lobby.team': [{ team: number }, LobbyState];
  'lobby.spectate': [{ spectate: boolean }, LobbyState];
  'lobby.bot': [{ add?: number; remove?: string }, LobbyState];
  'lobby.kick': [{ id: string }, LobbyState];
  'lobby.invite': [{ id: string }, null];
  'lobby.start': [void, null];
  'lobby.list': [void, LobbyListing[]];
  'queue.join': [{ mode: OnlineMode; ranked: boolean }, null];
  'queue.leave': [void, null];
  'match.leave': [void, null];
  'match.spectate': [{ id: string }, null];
  'match.live': [void, LiveMatch[]];
  'maps.save': [{ id?: string; data: unknown; isPublic: boolean }, MapListing];
  'maps.mine': [void, MapListing[]];
  'maps.browse': [{ query?: string }, MapListing[]];
  'maps.get': [{ code: string }, { info: MapListing; data: import('./sim/types').MapData }];
  'maps.delete': [{ id: string }, null];
  'tour.list': [void, TournamentState[]];
  'tour.get': [{ id: string }, TournamentState];
  'tour.create': [{ name: string; size: number }, TournamentState];
  'tour.join': [{ id: string }, TournamentState];
  'tour.leave': [{ id: string }, TournamentState];
  'tour.start': [{ id: string }, TournamentState];
  'voice.join': [void, { self: string; peers: { sid: string; id: string; name: string }[] }];
  'voice.leave': [void, null];
}
export type RpcName = keyof RpcMap;
export type RpcReply<K extends RpcName> = { ok: true; data: RpcMap[K][1] } | { ok: false; error: ErrorCode };

/** Nachrichten Server → Client. */
export interface PushMap {
  me: Me;
  'lobby': LobbyState | null;
  'lobby.invite': { code: string; from: string; mode: Mode };
  'queue': { mode: OnlineMode; ranked: boolean; since: number; waiting: number } | null;
  'match.start': { id: string; cfg: import('./sim/types').MatchConfig; you: number; ranked: boolean; resumed: boolean; offline: number[] };
  'match.peer': { i: number; online: boolean; until: number };
  'match.end': MatchResult;
  'match.spectators': number;
  'chat': ChatMessage;
  'friends': Friend[];
  'presence': { id: string; presence: Presence; matchId: string | null };
  'tour': TournamentState;
  'tour.call': { id: string; name: string; opponent: string; deadline: number };
  'voice.peer': { sid: string; id: string; name: string; joined: boolean };
  'kicked': { reason: 'replaced' | 'abuse' | 'version' };
}
export type PushName = keyof PushMap;

/** Fehlercodes mit Übersetzung; der Server sendet nur den Code. */
export const ERRORS = {
  internal: ['Da ist etwas schiefgelaufen. Versuch es noch einmal.', 'Something went wrong. Please try again.'],
  invalid: ['Ungültige Eingabe.', 'Invalid input.'],
  rate: ['Zu viele Anfragen. Warte kurz.', 'Too many requests. Wait a moment.'],
  name_taken: ['Dieser Name ist schon vergeben.', 'This name is already taken.'],
  name_invalid: ['3–16 Zeichen: Buchstaben, Ziffern, _ und -.', '3–16 characters: letters, digits, _ and -.'],
  not_owned: ['Das gehört dir noch nicht.', 'You do not own this yet.'],
  owned: ['Das besitzt du schon.', 'You already own this.'],
  poor: ['Du hast nicht genug Shards.', 'You do not have enough shards.'],
  claimed: ['Schon abgeholt.', 'Already claimed.'],
  not_done: ['Noch nicht geschafft.', 'Not completed yet.'],
  not_found: ['Nicht gefunden.', 'Not found.'],
  self: ['Das bist du selbst.', 'That is you.'],
  blocked: ['Das geht nicht, weil eine Blockierung besteht.', 'Not possible because of a block.'],
  friends_only: ['Nachrichten gehen nur an Freunde.', 'You can only message friends.'],
  lobby_full: ['Diese Lobby ist voll.', 'This lobby is full.'],
  lobby_none: ['Keine Lobby mit diesem Code.', 'No lobby with this code.'],
  lobby_busy: ['In dieser Lobby läuft gerade ein Match. Du kannst zuschauen.', 'A match is running in this lobby. You can spectate.'],
  host_only: ['Das darf nur der Host.', 'Only the host can do that.'],
  need_players: ['Es fehlen noch Spieler.', 'More players are needed.'],
  need_teams: ['Beide Teams brauchen gleich viele Spieler.', 'Both teams need the same number of players.'],
  not_ready: ['Es sind noch nicht alle bereit.', 'Not everyone is ready.'],
  in_match: ['Du bist gerade in einem Match.', 'You are in a match right now.'],
  party_size: ['Deine Gruppe ist für diesen Modus zu groß.', 'Your party is too large for this mode.'],
  ranked_solo: ['Ranglisten-Matches gehen nur allein.', 'Ranked matches are solo only.'],
  map_invalid: ['Diese Map ist unvollständig oder ungültig.', 'This map is incomplete or invalid.'],
  map_limit: ['Du hast das Limit von 30 Maps erreicht.', 'You reached the limit of 30 maps.'],
  map_private: ['Diese Map ist nicht öffentlich.', 'This map is not public.'],
  tour_closed: ['Dieses Turnier nimmt niemanden mehr auf.', 'This tournament is closed.'],
  tour_limit: ['Du richtest schon ein Turnier aus.', 'You already host a tournament.'],
  replay_old: ['Dieses Replay stammt aus einer älteren Spielversion.', 'This replay is from an older game version.'],
  offline: ['Keine Verbindung zum Server.', 'No connection to the server.'],
} as const satisfies Record<string, readonly [string, string]>;
export type ErrorCode = keyof typeof ERRORS;
