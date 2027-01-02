/** Startet je Testdatei einen eigenen Server mit flüchtiger Datenbank. */
import { afterAll, beforeAll } from 'vitest';
import { PHASE } from '@afterverse/shared';
import { TestClient, until } from './util';

process.env.LOCAL_DATA = 'memory';
process.env.GUEST_LIMIT = '500';
process.env.TOURNAMENT_PAUSE_MS = '300';
process.env.TOURNAMENT_NO_SHOW_MS = '1500';

export let srv: Awaited<ReturnType<(typeof import('../src/app'))['startServer']>>;
export let url = '';
export const open: TestClient[] = [];
let n = 0;
export async function guest(name = `Test${++n}`) {
  const c = await TestClient.guest(url, name);
  open.push(c);
  return c;
}
beforeAll(async () => {
  const { startServer } = await import('../src/app');
  srv = await startServer(0);
  url = `http://127.0.0.1:${srv.port}`;
});
afterAll(async () => {
  open.forEach((c) => c.close());
  await srv.close();
});
/** Private Lobby mit zwei bereiten Spielern. */
export async function duel(a: TestClient, b: TestClient, o: { rounds?: number; time?: number } = {}) {
  const l = await a.rpc('lobby.create', { mode: 'duel', isPublic: false });
  await a.rpc('lobby.update', { rounds: 2, ...o });
  await b.rpc('lobby.join', { code: l.code });
  await b.rpc('lobby.ready', { ready: true });
  const s = Promise.all([a.next('match.start'), b.next('match.start')]);
  await a.rpc('lobby.start');
  await s;
  return srv.hub.rooms.get(a.matchId)!;
}
export const skipCountdown = (r: { world: { phase: number } }) => until(() => r.world.phase === PHASE.FIGHT);

