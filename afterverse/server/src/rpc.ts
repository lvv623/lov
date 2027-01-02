/** Anfragen der Clients: jede wird mit zod geprüft, bevor sie den Hub erreicht. */
import { z } from 'zod';
import { MODE_INFO, validateMap, type OnlineMode, type RpcMap, type RpcName } from '@afterverse/shared';
import { Oops, need } from './errors';
import type { Hub, Session } from './hub';

type Handler<K extends RpcName> = { schema: z.ZodType; run: (hub: Hub, s: Session, p: RpcMap[K][0]) => Promise<RpcMap[K][1]> | RpcMap[K][1] };
type Handlers = { [K in RpcName]: Handler<K> };

const none = z.unknown().transform(() => undefined);
const uuid = z.uuid();
const mode = z.enum(Object.keys(MODE_INFO) as [OnlineMode, ...OnlineMode[]]);
const short = z.string().min(1).max(40);
const def = <K extends RpcName>(schema: z.ZodType, run: Handler<K>['run']): Handler<K> => ({ schema, run });
const clean = (t: string) => t.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim();
const lobbyOf = (h: Hub, s: Session) => need(h.lobbyOf(s.id), 'not_found');

export const handlers: Handlers = {
  'me.get': def(none, (h, s) => h.store.me(s.id)),
  'me.rename': def(z.object({ name: z.string().max(40) }), async (h, s, p) => {
    await h.store.rename(s.id, p.name.trim());
    s.name = p.name.trim();
    await h.lobbyOf(s.id)?.refreshMember(s.id);
    return h.store.me(s.id);
  }),
  'me.equip': def(z.object({ ch: short, skin: z.int().min(0).max(9).optional() }), async (h, s, p) => {
    await h.store.equip(s.id, p.ch, p.skin);
    await h.lobbyOf(s.id)?.refreshMember(s.id);
    return h.store.me(s.id);
  }),
  'me.badge': def(z.object({ id: short.nullable() }), async (h, s, p) => {
    await h.store.setBadge(s.id, p.id);
    return h.store.me(s.id);
  }),
  'me.delete': def(none, async (h, s) => {
    h.leaveMatch(s.id);
    h.leaveLobby(s.id);
    await h.store.deleteAccount(s.id);
    setTimeout(() => s.socket.disconnect(true), 200);
    return null;
  }),
  'daily.claim': def(none, async (h, s) => ({ shards: await h.store.claimDaily(s.id), me: await h.store.me(s.id) })),
  'mission.claim': def(z.object({ id: short }), async (h, s, p) => ({ ...(await h.store.claimMission(s.id, p.id)), me: await h.store.me(s.id) })),
  'shop.buy': def(z.object({ item: short }), async (h, s, p) => {
    await h.store.buy(s.id, p.item);
    return h.store.me(s.id);
  }),
  'profile.get': def(z.object({ id: uuid }), (h, _s, p) => h.store.profilePage(p.id)),
  'history.list': def(z.object({ id: uuid.optional() }), (h, s, p) => h.store.history(p.id ?? s.id)),
  'replay.get': def(z.object({ matchId: uuid }), (h, _s, p) => h.store.replay(p.matchId)),
  'ladder.get': def(z.object({ season: z.int().optional(), scope: z.enum(['global', 'friends']) }), (h, s, p) => h.store.ladder(s.id, p.season, p.scope)),

  'friends.list': def(none, (h, s) => h.friendList(s.id)),
  'friends.add': def(z.object({ query: short }), async (h, s, p) => {
    const other = await h.store.addFriend(s.id, p.query);
    await h.friendsChanged(s.id, other);
    return h.friendList(s.id);
  }),
  'friends.accept': def(z.object({ id: uuid }), async (h, s, p) => {
    await h.store.acceptFriend(s.id, p.id);
    await h.friendsChanged(s.id, p.id);
    return h.friendList(s.id);
  }),
  'friends.remove': def(z.object({ id: uuid }), async (h, s, p) => {
    await h.store.removeFriend(s.id, p.id);
    await h.friendsChanged(s.id, p.id);
    return h.friendList(s.id);
  }),
  'friends.block': def(z.object({ id: uuid }), async (h, s, p) => {
    await h.store.block(s.id, p.id);
    await h.friendsChanged(s.id, p.id);
    return h.friendList(s.id);
  }),
  'user.report': def(z.object({ id: uuid, reason: z.enum(['chat', 'name', 'cheating', 'map']), details: z.string().max(500).optional() }), async (h, s, p) => {
    await h.store.report(s.id, p.id, p.reason, clean(p.details ?? ''));
    return null;
  }),

  'chat.send': def(z.object({ ch: z.enum(['global', 'lobby', 'match', 'dm']), to: uuid.optional(), text: z.string().max(300) }), async (h, s, p) => {
    const text = clean(p.text);
    if (!text) throw new Oops('invalid');
    if (p.ch !== 'dm') return h.say(s, p.ch, text);
    const m = await h.store.sendDm({ id: s.id, name: s.name }, need(p.to, 'invalid'), text);
    h.push(m.to!, 'chat', m);
    return m;
  }),
  'chat.history': def(z.object({ ch: z.enum(['global', 'lobby', 'match', 'dm']), to: uuid.optional() }), (h, s, p) => (p.ch === 'dm' ? h.store.dmHistory(s.id, need(p.to, 'invalid')) : h.history(s.id, p.ch))),

  'lobby.create': def(z.object({ mode, isPublic: z.boolean() }), async (h, s, p) => (await h.createLobby(s.id, p.mode, p.isPublic)).view()),
  'lobby.join': def(z.object({ code: short, spectate: z.boolean().optional() }), async (h, s, p) => (await h.joinLobby(s.id, p.code, p.spectate)).view()),
  'lobby.leave': def(none, (h, s) => {
    h.leaveLobby(s.id);
    return null;
  }),
  'lobby.update': def(
    z.object({ mode: mode.optional(), isPublic: z.boolean().optional(), map: short.optional(), rounds: z.int().min(1).max(5).optional(), time: z.int().min(30).max(600).optional(), score: z.int().min(3).max(30).optional() }),
    async (h, s, p) => {
      const l = lobbyOf(h, s);
      await l.update(s.id, p);
      return l.view();
    },
  ),
  'lobby.ready': def(z.object({ ready: z.boolean() }), (h, s, p) => (lobbyOf(h, s).ready(s.id, p.ready), lobbyOf(h, s).view())),
  'lobby.team': def(z.object({ team: z.int().min(0).max(1) }), (h, s, p) => (lobbyOf(h, s).team(s.id, p.team), lobbyOf(h, s).view())),
  'lobby.spectate': def(z.object({ spectate: z.boolean() }), (h, s, p) => (lobbyOf(h, s).spectate(s.id, p.spectate), lobbyOf(h, s).view())),
  'lobby.bot': def(z.object({ add: z.int().min(1).max(3).optional(), remove: short.optional() }), (h, s, p) => (lobbyOf(h, s).bot(s.id, p.add, p.remove), lobbyOf(h, s).view())),
  'lobby.kick': def(z.object({ id: short }), (h, s, p) => (lobbyOf(h, s).kick(s.id, p.id), lobbyOf(h, s).view())),
  'lobby.invite': def(z.object({ id: uuid }), (h, s, p) => {
    const l = lobbyOf(h, s);
    if (!s.friends.has(p.id)) throw new Oops('friends_only');
    if (!h.sessions.has(p.id)) throw new Oops('not_found');
    h.push(p.id, 'lobby.invite', { code: l.code, from: s.name, mode: l.mode });
    return null;
  }),
  'lobby.start': def(none, (h, s) => {
    lobbyOf(h, s).start(s.id);
    return null;
  }),
  'lobby.list': def(none, (h) =>
    [...h.lobbies.values()]
      .filter((l) => l.isPublic)
      .slice(0, 60)
      .map((l) => ({ code: l.code, host: l.members.find((m) => m.id === l.hostId)?.name ?? '?', mode: l.mode, mapName: l.mapName, players: l.players.length, max: l.max, state: l.state })),
  ),

  'queue.join': def(z.object({ mode, ranked: z.boolean() }), async (h, s, p) => {
    await h.queues.join(s.id, p.mode, p.ranked);
    return null;
  }),
  'queue.leave': def(none, (h, s) => {
    h.queues.leave(s.id);
    return null;
  }),
  'match.leave': def(none, (h, s) => {
    h.leaveMatch(s.id);
    return null;
  }),
  'match.spectate': def(z.object({ id: uuid }), (h, s, p) => {
    h.spectate(s.id, p.id);
    return null;
  }),
  'match.live': def(none, (h) => h.live()),

  'maps.save': def(z.object({ id: uuid.optional(), data: z.unknown(), isPublic: z.boolean() }), (h, s, p) => {
    const v = validateMap(p.data);
    if (!v.ok) throw new Oops('map_invalid');
    return h.store.saveMap(s.id, p.id, v.map, p.isPublic);
  }),
  'maps.mine': def(none, (h, s) => h.store.myMaps(s.id)),
  'maps.browse': def(z.object({ query: z.string().max(40).optional() }), (h, _s, p) => h.store.browseMaps(p.query ?? '')),
  'maps.get': def(z.object({ code: short }), (h, _s, p) => h.store.mapByCode(p.code)),
  'maps.delete': def(z.object({ id: uuid }), async (h, s, p) => {
    await h.store.deleteMap(s.id, p.id);
    return null;
  }),

  'tour.list': def(none, (h) => h.tours.list()),
  'tour.get': def(z.object({ id: uuid }), (h, _s, p) => h.tours.get(p.id)),
  'tour.create': def(z.object({ name: z.string().min(3).max(32), size: z.union([z.literal(4), z.literal(8), z.literal(16)]) }), (h, s, p) => h.tours.create(s.id, clean(p.name), p.size)),
  'tour.join': def(z.object({ id: uuid }), (h, s, p) => h.tours.join(s.id, p.id)),
  'tour.leave': def(z.object({ id: uuid }), (h, s, p) => h.tours.leave(s.id, p.id)),
  'tour.start': def(z.object({ id: uuid }), (h, s, p) => h.tours.start(s.id, p.id)),

  'voice.join': def(none, (h, s) => h.joinVoice(s)),
  'voice.leave': def(none, (h, s) => {
    h.leaveVoice(s);
    return null;
  }),
};
