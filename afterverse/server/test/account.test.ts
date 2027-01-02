import { describe, expect, it } from 'vitest';
import { missionsFor } from '@afterverse/shared';
import { guest, open, srv, url } from './setup';
import { TestClient, until } from './util';

describe('Anmeldung und Profil', () => {
  it('lehnt falsche Tokens und Protokollversionen ab', async () => {
    await expect(new TestClient(url, 'falsch').open()).rejects.toThrow('auth');
  });
  it('speichert Namen dauerhaft und eindeutig', async () => {
    const a = await guest('Nyx');
    expect(a.me.fresh).toBe(false);
    a.close();
    await a.open();
    expect(a.me.name).toBe('Nyx');
    const b = await guest();
    expect(await b.try('me.rename', { name: 'NYX' })).toEqual({ ok: false, error: 'name_taken' });
    expect(await b.try('me.rename', { name: '<b>x' })).toEqual({ ok: false, error: 'name_invalid' });
  });
  it('trennt die alte Sitzung bei doppelter Anmeldung', async () => {
    const a = await guest();
    const again = new TestClient(url, a.token);
    const k = a.next('kicked');
    await again.open();
    open.push(again);
    expect((await k).reason).toBe('replaced');
    expect(await again.rpc('me.get')).toMatchObject({ id: a.me.id });
  });
  it('weist ungültige Anfragen zurück', async () => {
    const a = await guest();
    expect((await a.try('toString' as never)).error).toBe('invalid');
    expect((await a.try('lobby.create', { mode: 'nope' } as never)).error).toBe('invalid');
    expect((await a.try('profile.get', { id: "1' or 1=1" })).error).toBe('invalid');
  });
  it('löscht Konten vollständig', async () => {
    const a = await guest('Weg');
    await a.rpc('me.delete');
    await until(() => !a.socket.connected);
    await expect(new TestClient(url, a.token).open()).rejects.toThrow('auth');
  });
});

describe('Fortschritt', () => {
  it('tägliche Belohnung gibt es genau einmal, auch bei gleichzeitigen Anfragen', async () => {
    const a = await guest();
    const before = a.me.shards;
    const r = await Promise.all([a.try('daily.claim'), a.try('daily.claim'), a.try('daily.claim')]);
    expect(r.filter((x) => x.ok).length).toBe(1);
    const me = await a.rpc('me.get');
    expect(me.shards).toBe(before + 50);
    expect(me.daily).toEqual({ streak: 1, available: false });
  });
  it('Kaufen prüft Guthaben und Besitz, doppelte Käufe kosten nur einmal', async () => {
    const a = await guest();
    expect((await a.try('shop.buy', { item: 'vanta' })).error).toBe('poor');
    expect((await a.try('me.equip', { ch: 'vanta' })).error).toBe('not_owned');
    await srv.db.q('update profiles set shards = 2000 where id = $1', [a.me.id]);
    await Promise.all([a.try('shop.buy', { item: 'vanta' }), a.try('shop.buy', { item: 'vanta' })]);
    expect((await a.rpc('me.get')).shards).toBe(1200);
    await a.rpc('shop.buy', { item: 'vanta1' });
    const me = await a.rpc('me.equip', { ch: 'vanta', skin: 1 });
    expect(me).toMatchObject({ ch: 3, skin: 1, shards: 800 });
    expect((await a.try('me.equip', { ch: 'ash', skin: 2 })).error).toBe('not_owned');
    expect((await a.try('shop.buy', { item: 'ash0' })).error).toBe('not_found');
  });
  it('Missionen lassen sich erst nach Erfüllung und nur einmal abholen', async () => {
    const a = await guest();
    const m = missionsFor(new Date().toISOString().slice(0, 10))[0]!;
    expect((await a.try('mission.claim', { id: m.id })).error).toBe('not_done');
    await srv.db.q('insert into missions (user_id, day, mission_id, progress) values ($1, $2, $3, $4)', [a.me.id, new Date().toISOString().slice(0, 10), m.id, m.goal]);
    const r = await a.rpc('mission.claim', { id: m.id });
    expect(r.me.shards).toBe(300 + m.shards);
    expect(r.me.xp).toBe(m.xp);
    expect((await a.try('mission.claim', { id: m.id })).error).toBe('claimed');
  });
});

describe('Zugriffsrechte', () => {
  it('anon-Key liest nur Öffentliches und schreibt nichts', async () => {
    const a = await guest();
    const b = await guest();
    await srv.db.tx(async (t) => {
      await t.exec('grant usage on schema public, auth to anon, authenticated; grant select, insert, update, delete on all tables in schema public to anon, authenticated; set local role anon');
      expect((await t.q('select * from profiles')).length).toBe(0);
      expect((await t.q('select * from seasons')).length).toBeGreaterThan(0);
      await t.exec(`reset role; set local role authenticated; set local request.jwt.claim.sub = '${a.me.id}'`);
      expect((await t.q('select id from profiles')).map((r) => r.id)).toEqual([a.me.id]);
      expect((await t.q('update profiles set shards = 99999 returning id')).length).toBe(0);
      expect((await t.q('select * from ledger where user_id = $1', [b.me.id])).length).toBe(0);
      expect((await t.q('select * from replays')).length).toBe(0);
      await t.exec('reset role');
    });
    await expect(
      srv.db.tx(async (t) => {
        await t.exec(`set local role authenticated; set local request.jwt.claim.sub = '${a.me.id}'`);
        await t.q(`insert into inventory (user_id, item_id, source) values ($1, 'vanta', 'shop')`, [a.me.id]);
      }),
    ).rejects.toThrow(/row-level security/);
  });
});
