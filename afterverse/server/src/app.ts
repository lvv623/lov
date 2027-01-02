import { createHmac } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { Server } from 'socket.io';
import { CLIENT_MASK, PROTOCOL, type RTCIceServerLike, type RpcName, type ServerInfo } from '@afterverse/shared';
import { createAuth } from './auth';
import { openDb } from './db';
import { ROOT, env, useSupabase } from './env';
import { Oops } from './errors';
import { Hub, type Session } from './hub';
import { Bucket, Limiter } from './limit';
import { handlers } from './rpc';
import { Store } from './store';

const DIST = resolve(ROOT, 'client/dist');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};
const gz = promisify(gzip);

function iceServers(): RTCIceServerLike[] {
  const list: RTCIceServerLike[] = env.stun.length ? [{ urls: env.stun }] : [];
  if (env.turn.length) {
    if (env.turnSecret) {
      // Kurzlebige Zugangsdaten nach dem coturn-Verfahren „use-auth-secret“.
      const username = `${Math.floor(Date.now() / 1000) + 12 * 3600}:afterverse`;
      list.push({ urls: env.turn, username, credential: createHmac('sha1', env.turnSecret).update(username).digest('base64') });
    } else list.push({ urls: env.turn, username: env.turnUser, credential: env.turnPass });
  }
  return list;
}

export async function startServer(port = env.port) {
  const db = await openDb();
  const store = new Store(db);
  const auth = createAuth(db);
  // Ohne ALLOWED_ORIGINS: alle Ursprünge. Es gibt keine Cookies, angemeldet wird nur per Token.
  const origin = (o: string | undefined) => !o || !env.origins.length || env.origins.includes(o) || o === 'capacitor://localhost' || o === 'https://localhost';
  const ipOf = (req: IncomingMessage) => (env.trustProxy && String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)?.trim()) || req.socket.remoteAddress || '?';
  const guests = new Limiter(env.guestLimit, env.guestLimit / 3600);
  const logins = new Limiter(Math.max(60, env.guestLimit), 1);
  const cache = new Map<string, { body: Buffer; zip: Buffer | null; type: string }>();

  async function file(path: string) {
    const hit = cache.get(path);
    if (hit) return hit;
    const full = normalize(join(DIST, path));
    if (full !== DIST && !full.startsWith(DIST + sep)) return null;
    const ok = await stat(full).then((s) => s.isFile(), () => false);
    if (!ok) return null;
    const body = await readFile(full);
    const type = TYPES[extname(full)] ?? 'application/octet-stream';
    const entry = { body, zip: /text|json|svg|manifest/.test(type) ? await gz(body) : null, type };
    cache.set(path, entry);
    return entry;
  }

  async function onRequest(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://x');
    const from = req.headers.origin;
    if (from && origin(from)) {
      res.setHeader('Access-Control-Allow-Origin', from);
      res.setHeader('Vary', 'Origin');
    }
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') return void res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST' }).end();
    if (url.pathname === '/healthz') {
      await db.q('select 1');
      return json(200, { ok: true, players: hub.sessions.size, matches: hub.rooms.size });
    }
    if (url.pathname === '/api/info') {
      const info: ServerInfo = {
        protocol: PROTOCOL, auth: useSupabase ? 'supabase' : 'local', ice: iceServers(), ...(useSupabase ? { supabaseUrl: env.supabaseUrl, supabaseAnonKey: env.supabaseAnonKey } : {}),
      };
      return json(200, info);
    }
    if (url.pathname === '/api/guest' && req.method === 'POST' && auth.guest) {
      if (!guests.take(ipOf(req))) return json(429, { error: 'rate' });
      return json(200, { token: await auth.guest() });
    }
    if (url.pathname.startsWith('/api/')) return json(404, { error: 'not_found' });
    const path = decodeURIComponent(url.pathname);
    const f = (path !== '/' && (await file(path))) || (await file('/index.html'));
    if (!f) return json(404, { error: 'client_not_built' });
    const head: Record<string, string> = {
      'Content-Type': f.type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Cache-Control': path.startsWith('/assets/') && f.type !== TYPES['.html'] ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    const zip = f.zip && /\bgzip\b/.test(String(req.headers['accept-encoding']));
    if (zip) head['Content-Encoding'] = 'gzip';
    res.writeHead(200, head).end(zip ? f.zip : f.body);
  }

  const http = createServer((req, res) => {
    onRequest(req, res).catch((e) => {
      console.error('[http]', e);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  const io = new Server(http, {
    cors: { origin: (o, cb) => cb(null, origin(o)) }, allowRequest: (req, cb) => cb(null, origin(req.headers.origin)), maxHttpBufferSize: 200_000, pingInterval: 5000, pingTimeout: 6000,
    perMessageDeflate: { threshold: 2048 },
  });
  const hub = new Hub(io, store);
  await hub.start();

  io.use(async (socket, next) => {
    try {
      if (!logins.take(ipOf(socket.request))) return next(new Error('rate'));
      const { token, protocol } = socket.handshake.auth as { token?: unknown; protocol?: unknown };
      if (protocol !== PROTOCOL) return next(new Error('version'));
      const id = typeof token === 'string' && token.length < 4096 ? await auth.verify(token) : null;
      if (!id) return next(new Error('auth'));
      socket.data.userId = id;
      next();
    } catch (e) {
      console.error('[auth]', e);
      next(new Error('internal'));
    }
  });

  io.on('connection', (socket) => {
    const ready = hub.connect(socket.data.userId, socket);
    let session: Session | undefined;
    ready
      .then(async (s) => {
        session = s;
        if (!socket.connected) return hub.disconnect(s);
        await hub.resume(s);
      })
      .catch((e) => {
        console.error('[connect]', e);
        socket.disconnect(true);
      });
    const rpc = new Bucket(40, 15);
    const chat = new Bucket(5, 0.8);
    const inputs = new Bucket(180, 75);
    let strikes = 0;

    socket.on('i', (seq: unknown, mask: unknown) => {
      if (!session) return;
      // Mehr Eingaben als Ticks: überzählige verwerfen, bei Dauerfeuer trennen.
      if (!inputs.take()) {
        if (++strikes > 600) {
          console.warn(`[anticheat] ${session.id}: Eingabeflut`);
          socket.emit('kicked', { reason: 'abuse' });
          socket.disconnect(true);
        }
        return;
      }
      if (!Number.isSafeInteger(seq) || !Number.isInteger(mask) || (mask as number) & ~CLIENT_MASK) {
        if (++strikes > 20) socket.disconnect(true);
        return;
      }
      hub.roomOf(session.id)?.input(session.id, seq as number, mask as number);
    });
    socket.on('voice.signal', (m: unknown) => {
      const v = m as { to?: unknown; data?: unknown };
      if (session && rpc.take(0.25) && typeof v?.to === 'string' && v.data && typeof v.data === 'object') hub.signal(session, v.to, v.data);
    });
    socket.on('rpc', async (name: unknown, params: unknown, ack: unknown) => {
      if (typeof ack !== 'function') return;
      try {
        const s = await ready;
        const h = typeof name === 'string' && Object.hasOwn(handlers, name) ? handlers[name as RpcName] : undefined;
        if (!h) throw new Oops('invalid');
        if (!rpc.take() || (name === 'chat.send' && !chat.take())) throw new Oops('rate');
        const p = h.schema.safeParse(params ?? {});
        if (!p.success) throw new Oops('invalid');
        ack({ ok: true, data: await h.run(hub, s, p.data as never) });
      } catch (e) {
        if (!(e instanceof Oops)) console.error(`[rpc] ${String(name)}`, e);
        ack({ ok: false, error: e instanceof Oops ? e.code : 'internal' });
      }
    });
    socket.on('disconnect', () => session && hub.disconnect(session));
  });

  await new Promise<void>((r) => http.listen(port, env.host, r));
  const addr = http.address();
  const used = typeof addr === 'object' && addr ? addr.port : port;
  return {
    port: used, hub, db, auth,
    async close() {
      hub.stop();
      await io.close();
      await db.close();
    },
  };
}
