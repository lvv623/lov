import { describe, expect, it } from 'vitest';
import { MAPS, type MapData } from '@afterverse/shared';
import { duel, guest } from './setup';
import { until } from './util';

describe('Maps und Turniere', () => {
  const map: MapData = { ...structuredClone(MAPS.threshold!), name: 'Meine Arena' };
  it('speichert, teilt und spielt eigene Maps', async () => {
    const [a, b] = [await guest(), await guest()];
    expect((await a.try('maps.save', { data: { ...map, spawns: [] }, isPublic: false })).error).toBe('map_invalid');
    const m = await a.rpc('maps.save', { data: map, isPublic: false });
    expect((await b.rpc('maps.browse', { query: 'Arena' })).length).toBe(0);
    expect((await b.rpc('maps.get', { code: m.code })).data.name).toBe('Meine Arena');
    expect((await b.try('maps.save', { id: m.id, data: map, isPublic: true })).error).toBe('not_found');
    const l = await b.rpc('lobby.create', { mode: 'duel', isPublic: false });
    expect((await b.rpc('lobby.update', { map: `code:${m.code}` })).mapName).toBe('Meine Arena');
    await a.rpc('lobby.join', { code: l.code });
    await a.rpc('lobby.ready', { ready: true });
    const s = b.next('match.start');
    await b.rpc('lobby.start');
    expect((await s).cfg.map.name).toBe('Meine Arena');
    await a.rpc('match.leave');
    await a.rpc('maps.save', { id: m.id, data: map, isPublic: true });
    expect((await b.rpc('maps.browse', { query: 'arena' })).length).toBe(1);
    await a.rpc('maps.delete', { id: m.id });
    expect((await a.rpc('maps.mine')).length).toBe(0);
  });
  it('spielt ein Viererturnier bis zum Sieger, Nichterscheinen verliert', async () => {
    const p = await Promise.all(Array.from({ length: 4 }, () => guest()));
    const t = await p[0]!.rpc('tour.create', { name: 'Testpokal', size: 4 });
    expect((await p[0]!.try('tour.start', { id: t.id })).error).toBe('need_players');
    for (const c of p.slice(1)) await c.rpc('tour.join', { id: t.id });
    p[3]!.close();
    // Jeweils der Spieler mit der höheren Nummer gibt auf.
    for (const [i, c] of p.entries())
      c.socket.on('match.start', async (m: { cfg: { players: { id: string }[] } }) => {
        const opp = p.findIndex((x) => x !== c && m.cfg.players.some((q) => q.id === x.me.id));
        if (i > opp) await c.rpc('match.leave');
      });
    await until(async () => (await p[0]!.rpc('tour.get', { id: t.id })).status === 'done', 25_000, 250);
    const end = await p[0]!.rpc('tour.get', { id: t.id });
    expect(end.winner).toBe(p[0]!.me.id);
    expect(end.bracket.length).toBe(2);
    expect(end.bracket.flat().every((m) => m.state === 'done')).toBe(true);
    await until(async () => (await p[0]!.rpc('me.get')).achievements.includes('cup'));
  });
});
