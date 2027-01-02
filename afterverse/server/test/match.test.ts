import { describe, expect, it } from 'vitest';
import { BTN, PHASE, createWorld, hashWorld, rleReader, step } from '@afterverse/shared';
import { duel, guest, skipCountdown, srv } from './setup';
import { sleep, until } from './util';

describe('Online-1v1', () => {
  it('spielt ein ganzes Match über private Lobby, speichert Ergebnis und identisches Replay', async () => {
    const a = await guest('Eins');
    const b = await guest('Zwei');
    srv.hub.speed = 4;
    a.auto = b.auto = 1;
    const ends = Promise.all([a.next('match.end', undefined, 55_000), b.next('match.end', undefined, 55_000)]);
    await duel(a, b, { rounds: 1, time: 30 });
    const [ra, rb] = await ends;
    srv.hub.speed = 1;
    expect(ra.winner).toBe(rb.winner);
    expect(ra.gain!.xp).toBeGreaterThan(0);
    const won = ra.players[0]!.id === a.me.id && ra.winner === 0;
    const hist = await a.rpc('history.list');
    expect(hist[0]).toMatchObject({ matchId: ra.matchId, won, opponents: ['Zwei'], replay: true });
    const me = await a.rpc('me.get');
    expect(me.totals.matches).toBe(1);
    expect(me.totals.online).toBe(1);
    expect(me.achievements).toContain('first');
    const rep = await b.rpc('replay.get', { matchId: ra.matchId });
    const w = createWorld(rep.cfg);
    const read = rep.tracks.map(rleReader);
    while (w.tick < rep.ticks) step(rep.cfg, w, read.map((f) => f()));
    expect(hashWorld(w)).toBe(rep.hash);
    expect(w.winner).toBe(ra.winner);
    // Danach ist die Lobby wieder offen.
    expect(srv.hub.lobbyOf(a.me.id)!.state).toBe('open');
  }, 60_000);

  it('bestätigt Eingaben und ignoriert gefälschte', async () => {
    const [a, b] = [await guest(), await guest()];
    const room = await duel(a, b);
    await skipCountdown(room);
    const f = room.world.f[a.you]!;
    const x = f.x;
    for (let i = 0; i < 30; i++) {
      a.press(BTN.RIGHT);
      await sleep(16);
    }
    await until(() => (a.last?.a ?? 0) >= 30);
    expect(f.x).not.toBe(x);
    // Serverbits und Unsinn werden nicht angenommen.
    a.press(BTN.FORFEIT);
    a.socket.emit('i', 'x', {});
    a.socket.emit('i', 999999, 1e9);
    await sleep(200);
    expect(f.gone).toBe(0);
    expect(room.world.phase).toBe(PHASE.FIGHT);
  });
  it('Speedhack: doppelt so viele Eingaben machen nicht schneller', async () => {
    const [a, b] = [await guest(), await guest()];
    const room = await duel(a, b);
    await skipCountdown(room);
    const t0 = room.world.tick;
    const f = room.world.f[a.you]!;
    f.x = 200;
    for (let i = 0; i < 40; i++) {
      a.press(BTN.RIGHT);
      a.press(BTN.RIGHT);
      a.press(BTN.RIGHT);
      await sleep(16);
    }
    expect((f.x - 200) / (room.world.tick - t0)).toBeLessThan(6.5);
  });
  it('Reconnect führt das Match fort; Ausbleiben kostet den Sieg', async () => {
    const [a, b] = [await guest(), await guest()];
    const room = await duel(a, b);
    await skipCountdown(room);
    const gone = b.next('match.peer', (p) => !p.online);
    a.close();
    await gone;
    const back = b.next('match.peer', (p) => p.online);
    await a.open();
    await back;
    await until(() => a.log.some(([k, d]) => k === 'match.start' && d.resumed));
    const s = a.snaps;
    await until(() => a.snaps > s + 5);
    a.press(BTN.LEFT);
    await until(() => a.last!.a >= 1);
    const end = b.next('match.end');
    a.close();
    await until(() => room.slots[a.you]!.lost > 0);
    room.slots[a.you]!.lost -= 31_000;
    const r = await end;
    expect(r.players.find((p) => p.team === r.winner)!.id).toBe(b.me.id);
    expect(r.players.find((p) => p.id === a.me.id)!.quit).toBe(true);
  });
  it('Private Matches sind nur für Freunde der Spieler sichtbar', async () => {
    const [a, b, c] = [await guest(), await guest(), await guest()];
    const room = await duel(a, b);
    room.o.hidden = true;
    expect((await c.rpc('match.live')).some((m) => m.id === room.id)).toBe(false);
    await expect(c.rpc('match.spectate', { id: room.id })).rejects.toThrow('not_found');
    await c.rpc('friends.add', { query: a.me.friendCode });
    await a.rpc('friends.accept', { id: c.me.id });
    await c.rpc('match.spectate', { id: room.id });
    await until(() => c.snaps > 2);
  });
  it('Zuschauer sehen das Match und können nicht eingreifen', async () => {
    const [a, b, c] = [await guest(), await guest(), await guest()];
    const room = await duel(a, b);
    room.o.hidden = false; // wie aus einer öffentlichen Lobby
    expect((await c.rpc('match.live')).some((m) => m.id === room.id)).toBe(true);
    await c.rpc('match.spectate', { id: room.id });
    await until(() => c.snaps > 5);
    expect(c.you).toBe(-1);
    c.press(BTN.LEFT);
    const end = c.next('match.end');
    await a.rpc('match.leave');
    const r = await end;
    expect(r.gain).toBeUndefined();
    expect(r.players.find((p) => p.team === r.winner)!.id).toBe(b.me.id);
  });
});
