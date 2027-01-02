import { io, type Socket } from 'socket.io-client';
import {
  PHASE, PROTOCOL, botInput, newMind, unpackWorld, type MatchConfig, type Me, type PushMap, type PushName, type RpcMap, type RpcName, type Snapshot,
} from '@afterverse/shared';

export class TestClient {
  socket!: Socket;
  me!: Me;
  log: [string, any][] = [];
  cfg: MatchConfig | null = null;
  you = -1;
  matchId = '';
  snaps = 0;
  last: Snapshot | null = null;
  /** Spielt per Bot-Logik über echte Tastendrücke. */
  auto = 0;
  private seq = 0;
  private held = 0;
  private waiters: { name: string; test: (d: any) => boolean; done: (d: any) => void }[] = [];
  constructor(readonly url: string, readonly token: string) {}

  static async guest(url: string, name?: string) {
    const r = await fetch(`${url}/api/guest`, { method: 'POST' });
    const c = new TestClient(url, ((await r.json()) as { token: string }).token);
    await c.open();
    if (name) c.me = await c.rpc('me.rename', { name });
    return c;
  }
  open(): Promise<void> {
    this.socket = io(this.url, { transports: ['websocket'], reconnection: false, forceNew: true, auth: { token: this.token, protocol: PROTOCOL } });
    this.seq = 0;
    const mind = newMind(3, this.token.charCodeAt(0));
    this.socket.onAny((name: string, d: any) => {
      if (name === 's') {
        this.snaps++;
        this.last = d;
        if (this.auto && this.cfg && this.you >= 0) {
          const w = unpackWorld(d);
          if (w.phase === PHASE.FIGHT) {
            const f = w.f[this.you]!;
            f.sta = Math.max(f.sta, 1);
            // Nur Änderungen senden: der Server wiederholt die letzte Eingabe selbst.
            const m = botInput(this.cfg, w, f, mind);
            if (m !== this.held) this.press((this.held = m));
          }
        }
        return;
      }
      if (name === 'me') this.me = d;
      if (name === 'match.start') {
        this.cfg = d.cfg;
        this.you = d.you;
        this.matchId = d.id;
        this.seq = 0;
      }
      this.log.push([name, d]);
      this.waiters = this.waiters.filter((w) => !(w.name === name && w.test(d) && (w.done(d), true)));
    });
    return new Promise((res, rej) => {
      this.socket.on('connect_error', rej);
      this.next('me').then(() => res(), rej);
    });
  }
  press(mask: number) {
    this.socket.emit('i', ++this.seq, mask);
  }
  next<K extends PushName>(name: K, test: (d: PushMap[K]) => boolean = () => true, ms = 30_000): Promise<PushMap[K]> {
    return new Promise((done, rej) => {
      const t = setTimeout(() => rej(new Error(`Zeitüberschreitung: ${name}`)), ms);
      this.waiters.push({ name, test, done: (d) => (clearTimeout(t), done(d)) });
    });
  }
  async try<K extends RpcName>(name: K, p?: RpcMap[K][0]): Promise<any> {
    return this.socket.emitWithAck('rpc', name, p);
  }
  async rpc<K extends RpcName>(name: K, p?: RpcMap[K][0]): Promise<RpcMap[K][1]> {
    const r = await this.try(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error}`);
    return r.data;
  }
  close() {
    this.socket.disconnect();
  }
}
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function until(fn: () => unknown, ms = 10_000, every = 20) {
  const end = Date.now() + ms;
  while (!(await fn())) {
    if (Date.now() > end) throw new Error('Bedingung nicht erfüllt');
    await sleep(every);
  }
}
