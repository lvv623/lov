/** Alle Datenbankzugriffe des Spielservers. */
import { randomBytes } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  ACHIEVEMENTS, CHARACTERS, CHAR_BY_ID, DAILY, SIM_VERSION, SKINS, START_RATING, eloDelta, levelOf, levelReward, matchReward, missionsFor,
  type ChatMessage, type Friend, type HistoryEntry, type LeaderRow, type MapData, type MapListing, type MatchConfig, type Me, type Mode, type PublicProfile, type ReplayData, type Stats,
  type Totals, type TournamentState,
} from '@afterverse/shared';
import type { Db, Row } from './db';
import { Oops, need } from './errors';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function code(n: number): string {
  return [...randomBytes(n)].map((b) => ABC[b % ABC.length]).join('');
}
export const today = () => new Date().toISOString().slice(0, 10);
const isUnique = (e: unknown) => (e as { code?: string })?.code === '23505';
const day = (v: unknown) => (v instanceof Date ? new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null);
const iso = (v: unknown) => (v instanceof Date ? v : new Date(String(v))).toISOString();

const STAT_COLS: [keyof Totals, string][] = [
  ['matches', 'matches'], ['wins', 'wins'], ['losses', 'losses'], ['online', 'online'], ['seconds', 'seconds'], ['dealt', 'dealt'], ['recv', 'recv'], ['hits', 'hits'], ['attacks', 'attacks'],
  ['kills', 'kills'], ['deaths', 'deaths'], ['parries', 'parries'], ['blocks', 'blocks'], ['throws', 'throws'], ['specials', 'specials'], ['ults', 'ults'], ['maxCombo', 'max_combo'],
];
const totalsOf = (r: Row): Totals => Object.fromEntries(STAT_COLS.map(([k, c]) => [k, Number(r[c] ?? 0)])) as unknown as Totals;

export interface RecordPlayer {
  userId: string | null;
  name: string;
  ch: number;
  skin: number;
  team: number;
  bot: number;
  place: number;
  won: boolean;
  quit: boolean;
  stats: Stats;
}
export interface RecordInput {
  id: string;
  mode: Mode;
  mapName: string;
  mapCode?: string;
  ranked: boolean;
  tournament: boolean;
  winner: number;
  seconds: number;
  players: RecordPlayer[];
  replay?: ReplayData;
}
export interface Gain {
  xp: number;
  shards: number;
  rating: number;
  levelBefore: number;
  levelAfter: number;
  achievements: string[];
}

export class Store {
  season = { id: 0, name: '', ends: '' };
  constructor(readonly db: Db) {}

  /** Eine Saison je Quartal; legt die laufende an, falls sie fehlt. */
  async ensureSeason() {
    const now = new Date();
    const quarter = Math.floor(now.getUTCMonth() / 3);
    const id = now.getUTCFullYear() * 10 + quarter + 1;
    if (this.season.id === id) return;
    const start = new Date(Date.UTC(now.getUTCFullYear(), quarter * 3, 1));
    const end = new Date(Date.UTC(now.getUTCFullYear(), quarter * 3 + 3, 1));
    const name = `${now.getUTCFullYear()} · ${quarter + 1}`;
    await this.db.q('insert into seasons (id, name, starts_at, ends_at) values ($1,$2,$3,$4) on conflict (id) do nothing', [id, name, start.toISOString(), end.toISOString()]);
    this.season = { id, name, ends: end.toISOString() };
  }

  // ---------- Profile ----------
  async ensureProfile(id: string) {
    for (let i = 0; i < 5; i++) {
      const r = await this.db.q(
        `insert into profiles (id, name, friend_code, shards) values ($1,$2,$3,300) on conflict (id) do update set last_seen = now() returning id`,
        [id, `Echo-${code(5)}`, `${code(4)}-${code(4)}`],
      ).catch((e) => {
        if (isUnique(e)) return null;
        throw e;
      });
      if (r) break;
    }
    await this.db.q('insert into player_stats (user_id) values ($1) on conflict do nothing', [id]);
  }

  /** Bewertung der laufenden Saison; zur neuen Saison wird halb zum Startwert zurückgesetzt. */
  private async rating(db: Db, id: string) {
    const [r] = await db.q('select * from season_ratings where season_id = $1 and user_id = $2', [this.season.id, id]);
    if (r) return { rating: r.rating as number, peak: r.peak as number, wins: r.wins as number, losses: r.losses as number };
    const [old] = await db.q('select rating from season_ratings where user_id = $1 order by season_id desc limit 1', [id]);
    const rating = old ? Math.round((old.rating + START_RATING) / 2) : START_RATING;
    return { rating, peak: rating, wins: 0, losses: 0 };
  }

  private pub(r: Row): PublicProfile {
    const ch = CHAR_BY_ID[r.equipped_char] ?? 0;
    return { id: r.id, name: r.name, level: levelOf(r.xp).level, rating: r.rating ?? START_RATING, badge: r.badge, ch, skin: Number(r.skins?.[r.equipped_char] ?? 0) };
  }
  private pubSelect = `p.id, p.name, p.xp, p.badge, p.equipped_char, p.skins,
    (select rating from season_ratings s where s.user_id = p.id and s.season_id = $1) as rating`;

  async publicProfile(id: string): Promise<PublicProfile> {
    const [r] = await this.db.q(`select ${this.pubSelect} from profiles p where id = $2`, [this.season.id, id]);
    const p = this.pub(need(r, 'not_found'));
    if (r!.rating === null) p.rating = (await this.rating(this.db, id)).rating;
    return p;
  }

  async me(id: string): Promise<Me> {
    await this.ensureSeason();
    const [[p], inv, [st], ms, ach, rt] = await Promise.all([
      this.db.q('select * from profiles where id = $1', [id]),
      this.db.q('select item_id from inventory where user_id = $1', [id]),
      this.db.q('select * from player_stats where user_id = $1', [id]),
      this.db.q('select * from missions where user_id = $1 and day = $2', [id, today()]),
      this.db.q('select achievement_id from achievements where user_id = $1 order by unlocked_at', [id]),
      this.rating(this.db, id),
    ]);
    const r = need(p, 'not_found');
    const on = day(r.daily_on);
    const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    return {
      ...this.pub({ ...r, rating: rt.rating }), xp: r.xp, shards: r.shards, friendCode: r.friend_code, fresh: r.fresh, items: inv.map((i) => i.item_id), totals: totalsOf(st ?? {}),
      seasonWins: rt.wins, seasonLosses: rt.losses, peak: rt.peak,
      daily: { streak: on === today() || on === yesterday ? r.daily_streak : 0, available: on !== today() },
      missions: missionsFor(today()).map((m) => {
        const row = ms.find((x) => x.mission_id === m.id);
        return { id: m.id, progress: Math.min(m.goal, Math.floor(row?.progress ?? 0)), claimed: row?.claimed ?? false };
      }),
      achievements: ach.map((a) => a.achievement_id), skins: r.skins, season: this.season,
    };
  }

  async rename(id: string, name: string) {
    if (!/^[\p{L}\p{N}_-]{3,16}$/u.test(name)) throw new Oops('name_invalid');
    try {
      await this.db.q('update profiles set name = $2, fresh = false where id = $1', [id, name]);
    } catch (e) {
      throw isUnique(e) ? new Oops('name_taken') : e;
    }
  }

  async owns(id: string, ch: string, skin: number): Promise<boolean> {
    const c = CHARACTERS[CHAR_BY_ID[ch] ?? -1];
    const s = c?.skins[skin];
    if (!c || !s) return false;
    const [r] = await this.db.q('select xp, array(select item_id from inventory where user_id = $1) as items from profiles where id = $1', [id]);
    if (!r) return false;
    const char = c.price === 0 || r.items.includes(c.id) || levelOf(r.xp).level >= c.level;
    return char && (s.price === 0 || r.items.includes(s.id));
  }
  async equip(id: string, ch: string, skin?: number) {
    const [r] = await this.db.q('select skins from profiles where id = $1', [id]);
    const s = skin ?? Number(r?.skins?.[ch] ?? 0);
    if (!(await this.owns(id, ch, s))) throw new Oops('not_owned');
    await this.db.q('update profiles set equipped_char = $2, skins = skins || jsonb_build_object($2::text, $3::int) where id = $1', [id, ch, s]);
  }
  async setBadge(id: string, badge: string | null) {
    if (badge) need((await this.db.q('select 1 from achievements where user_id = $1 and achievement_id = $2', [id, badge]))[0], 'not_owned');
    await this.db.q('update profiles set badge = $2 where id = $1', [id, badge]);
  }
  async deleteAccount(id: string) {
    await this.db.q('delete from auth.users where id = $1', [id]);
  }

  private async pay(db: Db, id: string, delta: number, reason: string, ref?: string) {
    if (!delta) return;
    const r = await db.q('update profiles set shards = shards + $2 where id = $1 and shards + $2 >= 0 returning shards', [id, delta]);
    if (!r.length) throw new Oops('poor');
    await db.q('insert into ledger (user_id, delta, reason, ref) values ($1,$2,$3,$4)', [id, delta, reason, ref ?? null]);
  }
  /** XP gutschreiben, Levelaufstiege belohnen. */
  private async addXp(db: Db, id: string, xp: number): Promise<{ before: number; after: number; shards: number }> {
    const [r] = await db.q('update profiles set xp = xp + $2 where id = $1 returning xp', [id, xp]);
    const before = levelOf(r!.xp - xp).level;
    const after = levelOf(r!.xp).level;
    let shards = 0;
    for (let l = before + 1; l <= after; l++) shards += levelReward(l);
    await this.pay(db, id, shards, 'level', String(after));
    return { before, after, shards };
  }

  async buy(id: string, item: string) {
    const ch = CHARACTERS[CHAR_BY_ID[item] ?? -1];
    const skin = SKINS[item];
    const price = need(ch?.price || skin?.skin.price || undefined, 'not_found');
    if (ch ? await this.owns(id, ch.id, 0) : false) throw new Oops('owned');
    // Skins nur für Figuren, die man spielen kann.
    if (skin && !(await this.owns(id, CHARACTERS[skin.ch]!.id, 0))) throw new Oops('not_owned');
    await this.db.tx(async (t) => {
      const r = await t.q(`insert into inventory (user_id, item_id, source) values ($1,$2,'shop') on conflict do nothing returning item_id`, [id, item]);
      if (!r.length) throw new Oops('owned');
      await this.pay(t, id, -price, 'shop', item);
    });
    await this.checkAchievements(this.db, id);
  }

  async claimDaily(id: string): Promise<number> {
    return this.db.tx(async (t) => {
      const [r] = await t.q(
        `update profiles set daily_streak = case when daily_on = $2::date - 1 then daily_streak + 1 else 1 end, daily_on = $2::date
         where id = $1 and (daily_on is null or daily_on < $2::date) returning daily_streak`,
        [id, today()],
      );
      if (!r) throw new Oops('claimed');
      const shards = DAILY[(r.daily_streak - 1) % DAILY.length]!;
      await this.pay(t, id, shards, 'daily', today());
      return shards;
    });
  }
  async claimMission(id: string, mission: string): Promise<{ xp: number; shards: number }> {
    const m = need(missionsFor(today()).find((x) => x.id === mission), 'not_found');
    await this.db.tx(async (t) => {
      const r = await t.q('update missions set claimed = true where user_id = $1 and day = $2 and mission_id = $3 and not claimed and progress >= $4 returning 1 as ok', [id, today(), m.id, m.goal]);
      if (!r.length) {
        const [row] = await t.q('select claimed from missions where user_id = $1 and day = $2 and mission_id = $3', [id, today(), m.id]);
        throw new Oops(row?.claimed ? 'claimed' : 'not_done');
      }
      await this.pay(t, id, m.shards, 'mission', m.id);
      await this.addXp(t, id, m.xp);
    });
    return { xp: m.xp, shards: m.shards };
  }

  async checkAchievements(db: Db, id: string): Promise<string[]> {
    const [r] = await db.q(
      `select p.xp, s.*,
        (select count(*)::int from friendships f where f.status = 'accepted' and $1 in (f.requester, f.addressee)) as friends,
        (select count(*)::int from maps m where m.owner = $1 and m.is_public) as maps,
        (select count(*)::int from inventory i where i.user_id = $1 and i.source = 'shop') as items,
        (select coalesce(max(peak), 0)::int from season_ratings q where q.user_id = $1) as best,
        array(select achievement_id from achievements a where a.user_id = $1) as have
       from profiles p join player_stats s on s.user_id = p.id where p.id = $1`,
      [id],
    );
    if (!r) return [];
    const t = totalsOf(r);
    const x = { level: levelOf(r.xp).level, rating: r.best, friends: r.friends, maps: r.maps, items: r.items, royaleWins: r.royale_wins, tournaments: r.tournament_wins };
    const fresh: string[] = [];
    for (const a of ACHIEVEMENTS) {
      if (r.have.includes(a.id) || a.value(t, x) < a.goal) continue;
      const ins = await db.q('insert into achievements (user_id, achievement_id) values ($1,$2) on conflict do nothing returning 1 as ok', [id, a.id]);
      if (!ins.length) continue;
      fresh.push(a.id);
      await this.pay(db, id, a.shards, 'achievement', a.id);
    }
    return fresh;
  }

  async profilePage(id: string) {
    const profile = await this.publicProfile(id);
    const [[st], ach, [p], rt] = await Promise.all([
      this.db.q('select * from player_stats where user_id = $1', [id]),
      this.db.q('select achievement_id from achievements where user_id = $1 order by unlocked_at', [id]),
      this.db.q('select created_at from profiles where id = $1', [id]),
      this.rating(this.db, id),
    ]);
    return { profile, totals: totalsOf(st ?? {}), achievements: ach.map((a) => a.achievement_id as string), wins: rt.wins, losses: rt.losses, peak: rt.peak, since: iso(p!.created_at) };
  }

  // ---------- Matches ----------
  async recordMatch(m: RecordInput): Promise<Map<string, Gain>> {
    await this.ensureSeason();
    const gains = new Map<string, Gain>();
    await this.db.tx(async (t) => {
      await t.q('insert into matches (id, mode, map_name, ranked, winner, seconds) values ($1,$2,$3,$4,$5,$6)', [m.id, m.mode, m.mapName, m.ranked, m.winner, m.seconds]);
      const humans = m.players.filter((p) => p.userId);
      const before = new Map<string, Awaited<ReturnType<Store['rating']>>>();
      if (m.ranked) for (const p of humans) before.set(p.userId!, await this.rating(t, p.userId!));
      for (const [slot, p] of m.players.entries()) {
        let gain: Gain = { xp: 0, shards: 0, rating: 0, levelBefore: 0, levelAfter: 0, achievements: [] };
        if (p.userId) {
          const online = m.players.some((o) => o.userId && o.userId !== p.userId);
          const r = matchReward({ mode: m.mode, won: p.won, place: p.place, players: m.players.length, seconds: m.seconds, humans: online, quit: p.quit, stats: p.stats });
          if (m.ranked && m.players.length === 2) {
            const own = before.get(p.userId)!;
            const opp = m.players.find((o) => o !== p)!;
            const score = m.winner < 0 ? 0.5 : p.won ? 1 : 0;
            const d = eloDelta(own.rating, before.get(opp.userId!)!.rating, score, own.wins + own.losses);
            gain.rating = Math.max(0, own.rating + d) - own.rating;
            await t.q(
              `insert into season_ratings (season_id, user_id, rating, peak, wins, losses) values ($1,$2,$3,$4,$5,$6)
               on conflict (season_id, user_id) do update set rating = excluded.rating, peak = greatest(season_ratings.peak, excluded.rating),
               wins = season_ratings.wins + excluded.wins, losses = season_ratings.losses + excluded.losses`,
              [this.season.id, p.userId, own.rating + gain.rating, Math.max(own.peak, own.rating + gain.rating), score === 1 ? 1 : 0, score === 0 ? 1 : 0],
            );
          }
          // Statistik zählt nur beendete Matches mit echter Beteiligung.
          const s = p.stats;
          const add: Row = { ...s, matches: 1, wins: p.won ? 1 : 0, losses: p.won || m.winner < 0 ? 0 : 1, online: online ? 1 : 0, seconds: m.seconds };
          const sets = STAT_COLS.map(([, c], i) => (c === 'max_combo' ? `max_combo = greatest(max_combo, $${i + 2}::int)` : `${c} = ${c} + $${i + 2}`));
          await t.q(`update player_stats set ${sets.join(', ')}, royale_wins = royale_wins + $${STAT_COLS.length + 2} where user_id = $1`, [
            p.userId, ...STAT_COLS.map(([k]) => add[k]), p.won && m.mode === 'royale' && online ? 1 : 0,
          ]);
          if (!p.quit)
            for (const ms of missionsFor(today())) {
              const v = Number(add[ms.metric] ?? 0);
              if (v)
                await t.q(
                  `insert into missions (user_id, day, mission_id, progress) values ($1,$2,$3,$4) on conflict (user_id, day, mission_id) do update set progress = missions.progress + excluded.progress`,
                  [p.userId, today(), ms.id, v],
                );
            }
          await this.pay(t, p.userId, r.shards, 'match', m.id);
          const lv = await this.addXp(t, p.userId, r.xp);
          gain = { ...gain, xp: r.xp, shards: r.shards + lv.shards, levelBefore: lv.before, levelAfter: lv.after, achievements: await this.checkAchievements(t, p.userId) };
          gains.set(p.userId, gain);
        }
        await t.q(
          'insert into match_players (match_id, slot, user_id, name, bot, ch, skin, team, place, won, quit, xp, shards, rating_delta, stats) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)',
          [m.id, slot, p.userId, p.name, p.bot, p.ch, p.skin, p.team, p.place, p.won, p.quit, gain.xp, gain.shards, gain.rating, JSON.stringify(p.stats)],
        );
      }
      if (m.replay) await t.q('insert into replays (match_id, sim_version, data) values ($1,$2,$3)', [m.id, SIM_VERSION, gzipSync(JSON.stringify(m.replay)).toString('base64')]);
      if (m.mapCode) await t.q('update maps set plays = plays + 1 where code = $1', [m.mapCode]);
    });
    return gains;
  }

  async history(id: string): Promise<HistoryEntry[]> {
    const rows = await this.db.q(
      `select m.*, p.won, p.place, p.ch, p.rating_delta, p.stats, exists (select 1 from replays r where r.match_id = m.id and r.sim_version = $2) as replay,
        array(select o.name from match_players o where o.match_id = m.id and o.team <> p.team order by o.slot) as opponents
       from match_players p join matches m on m.id = p.match_id where p.user_id = $1 order by m.played_at desc limit 40`,
      [id, SIM_VERSION],
    );
    return rows.map((r) => ({
      matchId: r.id, mode: r.mode, mapName: r.map_name, ranked: r.ranked, at: iso(r.played_at), seconds: r.seconds, won: r.won, place: r.place, ch: r.ch, ratingDelta: r.rating_delta, stats: r.stats,
      opponents: r.opponents, replay: r.replay,
    }));
  }
  async replay(matchId: string): Promise<ReplayData> {
    const r = need((await this.db.q('select * from replays where match_id = $1', [matchId]))[0], 'not_found');
    if (r.sim_version !== SIM_VERSION) throw new Oops('replay_old');
    return JSON.parse(gunzipSync(Buffer.from(r.data, 'base64')).toString());
  }
  async ladder(me: string, season: number | undefined, scope: 'global' | 'friends') {
    const sid = season ?? this.season.id;
    const ranked = `select s.*, rank() over (order by s.rating desc)::int as pos from season_ratings s where s.season_id = $1`;
    const cols = 'l.pos, l.rating, l.wins, l.losses, p.id, p.name, p.xp, p.badge, p.equipped_char, p.skins';
    const row = (r: Row): LeaderRow => ({ ...this.pub(r), rank: r.pos, wins: r.wins, losses: r.losses });
    const rows =
      scope === 'global'
        ? await this.db.q(`select ${cols} from (${ranked}) l join profiles p on p.id = l.user_id order by l.pos, p.name limit 100`, [sid])
        : await this.db.q(
            `select ${cols} from (${ranked}) l join profiles p on p.id = l.user_id
             where p.id = $2 or p.id in (select case when requester = $2 then addressee else requester end from friendships where status = 'accepted' and $2 in (requester, addressee)) order by l.pos, p.name limit 100`,
            [sid, me],
          );
    const [mine] = await this.db.q(`select ${cols} from (${ranked}) l join profiles p on p.id = l.user_id where p.id = $2`, [sid, me]);
    const seasons = await this.db.q('select id, name, ends_at from seasons order by id desc limit 12');
    return { rows: rows.map(row), me: mine ? row(mine) : null, seasons: seasons.map((s) => ({ id: s.id as number, name: s.name as string, ends: iso(s.ends_at) })), season: sid };
  }

  // ---------- Freunde und Nachrichten ----------
  async friends(id: string): Promise<Omit<Friend, 'presence' | 'matchId'>[]> {
    const rows = await this.db.q(
      `select ${this.pubSelect}, f.status, f.requester,
        (select count(*)::int from messages m where m.sender = p.id and m.recipient = $2 and not m.read) as unread
       from friendships f join profiles p on p.id = case when f.requester = $2 then f.addressee else f.requester end
       where $2 in (f.requester, f.addressee) order by p.name`,
      [this.season.id, id],
    );
    return rows
      .filter((r) => r.status !== 'blocked' || r.requester === id)
      .map((r) => ({ ...this.pub(r), unread: r.unread, status: r.status === 'accepted' ? 'friend' : r.status === 'blocked' ? 'blocked' : r.requester === id ? 'outgoing' : 'incoming' }));
  }
  async relation(a: string, b: string): Promise<{ status: string; requester: string } | null> {
    const [r] = await this.db.q(`select status, requester from friendships where (requester = $1 and addressee = $2) or (requester = $2 and addressee = $1) order by (status = 'blocked') desc limit 1`, [a, b]);
    return (r as never) ?? null;
  }
  async addFriend(id: string, query: string): Promise<string> {
    const q = query.trim();
    const [t] = await this.db.q('select id from profiles where name_key = lower($1) or friend_code = upper($1)', [q]);
    const other = need(t, 'not_found').id as string;
    if (other === id) throw new Oops('self');
    const rel = await this.relation(id, other);
    if (rel?.status === 'blocked') throw new Oops('blocked');
    if (rel?.status === 'pending' && rel.requester === other) await this.acceptFriend(id, other);
    else if (!rel) await this.db.q(`insert into friendships (requester, addressee, status) values ($1,$2,'pending') on conflict do nothing`, [id, other]);
    return other;
  }
  async acceptFriend(id: string, other: string) {
    const r = await this.db.q(`update friendships set status = 'accepted' where requester = $2 and addressee = $1 and status = 'pending' returning 1 as ok`, [id, other]);
    if (!r.length) throw new Oops('not_found');
    await this.checkAchievements(this.db, id);
    await this.checkAchievements(this.db, other);
  }
  async removeFriend(id: string, other: string) {
    await this.db.q(`delete from friendships where (requester = $1 and addressee = $2) or (requester = $2 and addressee = $1 and status <> 'blocked')`, [id, other]);
  }
  async block(id: string, other: string) {
    if (id === other) throw new Oops('self');
    await this.db.tx(async (t) => {
      await t.q(`delete from friendships where (requester = $1 and addressee = $2) or (requester = $2 and addressee = $1 and status <> 'blocked')`, [id, other]);
      await t.q(`insert into friendships (requester, addressee, status) values ($1,$2,'blocked')`, [id, other]);
    });
  }
  async report(id: string, target: string, reason: string, details: string) {
    await this.db.q('insert into reports (reporter, target, reason, details) values ($1,$2,$3,$4)', [id, target, reason, details]);
  }
  async sendDm(from: { id: string; name: string }, to: string, text: string): Promise<ChatMessage> {
    const rel = await this.relation(from.id, to);
    if (rel?.status === 'blocked') throw new Oops('blocked');
    if (rel?.status !== 'accepted') throw new Oops('friends_only');
    const [r] = await this.db.q('insert into messages (sender, recipient, body) values ($1,$2,$3) returning id, created_at', [from.id, to, text]);
    return { id: `d${r!.id}`, ch: 'dm', from, to, text, at: new Date(r!.created_at).getTime() };
  }
  async dmHistory(id: string, other: string): Promise<ChatMessage[]> {
    await this.db.q('update messages set read = true where recipient = $1 and sender = $2 and not read', [id, other]);
    const rows = await this.db.q(
      `select m.*, p.name from messages m join profiles p on p.id = m.sender
       where least(m.sender, m.recipient) = least($1::uuid, $2::uuid) and greatest(m.sender, m.recipient) = greatest($1::uuid, $2::uuid) order by m.id desc limit 60`,
      [id, other],
    );
    return rows.reverse().map((r) => ({ id: `d${r.id}`, ch: 'dm', from: { id: r.sender, name: r.name }, to: r.recipient, text: r.body, at: new Date(r.created_at).getTime() }));
  }

  // ---------- Maps ----------
  private mapRow = (r: Row): MapListing => ({ id: r.id, code: r.code, name: r.name, owner: r.owner_name, ownerId: r.owner, bg: r.bg, isPublic: r.is_public, plays: r.plays, updated: iso(r.updated_at) });
  private mapCols = `m.id, m.code, m.name, m.owner, m.is_public, m.plays, m.updated_at, m.data->>'bg' as bg, p.name as owner_name`;
  async saveMap(owner: string, id: string | undefined, data: MapData, isPublic: boolean): Promise<MapListing> {
    let mapId = id;
    if (mapId) {
      const r = await this.db.q('update maps set name = $3, data = $4, is_public = $5, updated_at = now() where id = $1 and owner = $2 returning id', [mapId, owner, data.name, JSON.stringify(data), isPublic]);
      need(r[0], 'not_found');
    } else {
      const [n] = await this.db.q('select count(*)::int as n from maps where owner = $1', [owner]);
      if (n!.n >= 30) throw new Oops('map_limit');
      const [r] = await this.db.q('insert into maps (owner, code, name, data, is_public) values ($1,$2,$3,$4,$5) returning id', [owner, code(6), data.name, JSON.stringify(data), isPublic]);
      mapId = r!.id as string;
    }
    if (isPublic) await this.checkAchievements(this.db, owner);
    return this.mapRow((await this.db.q(`select ${this.mapCols} from maps m join profiles p on p.id = m.owner where m.id = $1`, [mapId]))[0]!);
  }
  async myMaps(owner: string) {
    return (await this.db.q(`select ${this.mapCols} from maps m join profiles p on p.id = m.owner where m.owner = $1 order by m.updated_at desc`, [owner])).map(this.mapRow);
  }
  async browseMaps(query: string) {
    const like = `%${query.replace(/[%_\\]/g, '\\$&')}%`;
    return (await this.db.q(`select ${this.mapCols} from maps m join profiles p on p.id = m.owner where m.is_public and (m.name ilike $1 or p.name ilike $1) order by m.plays desc, m.updated_at desc limit 60`, [like])).map(this.mapRow);
  }
  /** Map per Code. Wer den Code kennt, darf sie laden – auch wenn sie nicht gelistet ist. */
  async mapByCode(c: string): Promise<{ info: MapListing; data: MapData }> {
    const r = need((await this.db.q(`select ${this.mapCols}, m.data from maps m join profiles p on p.id = m.owner where m.code = upper($1)`, [c.trim()]))[0], 'not_found');
    return { info: this.mapRow(r), data: r.data };
  }
  async deleteMap(owner: string, id: string) {
    need((await this.db.q('delete from maps where id = $1 and owner = $2 returning id', [id, owner]))[0], 'not_found');
  }

  // ---------- Turniere ----------
  async saveTournament(t: TournamentState) {
    await this.db.q(
      `insert into tournaments (id, name, size, status, host, players, bracket, winner, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (id) do update set status = excluded.status, players = excluded.players, bracket = excluded.bracket, winner = excluded.winner`,
      [t.id, t.name, t.size, t.status, t.hostId, JSON.stringify(t.players), JSON.stringify(t.bracket), t.winner, t.created],
    );
  }
  async loadTournaments(): Promise<TournamentState[]> {
    const rows = await this.db.q(`select * from tournaments where status in ('open','running') or created_at > now() - interval '14 days' order by created_at desc limit 40`);
    return rows.map((r) => ({ id: r.id, name: r.name, size: r.size, status: r.status, hostId: r.host, players: r.players, bracket: r.bracket, winner: r.winner, created: iso(r.created_at) }));
  }
  async tournamentWon(id: string, tid: string, shards: number) {
    await this.db.tx(async (t) => {
      await t.q('update player_stats set tournament_wins = tournament_wins + 1 where user_id = $1', [id]);
      await this.pay(t, id, shards, 'tournament', tid);
      await this.checkAchievements(t, id);
    });
  }
}
export type { MatchConfig };
