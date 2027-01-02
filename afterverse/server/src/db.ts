import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, env, useSupabase } from './env';

export type Row = Record<string, any>;
export interface Db {
  q<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Mehrere Anweisungen ohne Parameter. */
  exec(sql: string): Promise<void>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Postgres (Supabase) über die Verbindungs-URL. */
async function openPg(url: string): Promise<Db> {
  const { default: pg } = await import('pg');
  const local = /@(localhost|127\.0\.0\.1)/.test(url);
  const pool = new pg.Pool({ connectionString: url, max: 10, ssl: local || !env.databaseSsl ? undefined : env.databaseCa ? { ca: readFileSync(env.databaseCa, 'utf8') } : { rejectUnauthorized: false } });
  pool.on('error', (err) => console.error('[db]', err.message));
  const wrap = (c: { query: (s: string, p?: unknown[]) => Promise<{ rows: Row[] }> }): Omit<Db, 'tx' | 'close'> => ({
    q: async <T extends Row>(s: string, p?: unknown[]) => (await c.query(s, p)).rows as T[],
    exec: async (s) => void (await c.query(s)),
  });
  return {
    ...wrap(pool),
    async tx(fn) {
      const c = await pool.connect();
      const db: Db = { ...wrap(c), tx: (f) => f(db), close: async () => {} };
      try {
        await c.query('begin');
        const r = await fn(db);
        await c.query('commit');
        return r;
      } catch (e) {
        await c.query('rollback').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    close: () => pool.end(),
  };
}

/** Eingebautes Postgres (PGlite) für Entwicklung und Betrieb ohne Supabase. */
async function openLocal(dir: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dir !== 'memory') mkdirSync(dir, { recursive: true });
  const lite = await PGlite.create(dir === 'memory' ? 'memory://' : dir);
  const wrap = (c: { query: (s: string, p?: unknown[]) => Promise<{ rows: unknown[] }>; exec: (s: string) => Promise<unknown> }): Omit<Db, 'tx' | 'close'> => ({
    q: async <T extends Row>(s: string, p?: unknown[]) => (await c.query(s, p)).rows as T[],
    exec: async (s) => void (await c.exec(s)),
  });
  return {
    ...wrap(lite as never),
    tx: (fn) =>
      lite.transaction(async (t) => {
        const db: Db = { ...wrap(t as never), tx: (f) => f(db), close: async () => {} };
        return fn(db);
      }) as never,
    close: () => lite.close(),
  };
}

export async function openDb(): Promise<Db> {
  const db = env.databaseUrl ? await openPg(env.databaseUrl) : await openLocal(env.localData);
  await migrate(db);
  return db;
}

/** Spielt noch nicht angewendete Migrationen aus supabase/migrations ein. */
export async function migrate(db: Db) {
  if (!useSupabase) await db.exec(readFileSync(resolve(ROOT, 'server/sql/local_auth.sql'), 'utf8'));
  await db.exec('create schema if not exists afterverse; create table if not exists afterverse.schema_migrations (id text primary key, at timestamptz not null default now())');
  const done = new Set((await db.q<{ id: string }>('select id from afterverse.schema_migrations')).map((r) => r.id));
  const dir = resolve(ROOT, 'supabase/migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    // Wurde das Schema schon mit der Supabase-CLI eingespielt, nur vermerken.
    if (file === '0001_init.sql' && (await db.q("select to_regclass('public.profiles') as t"))[0]?.t) {
      await db.q('insert into afterverse.schema_migrations (id) values ($1)', [file]);
      continue;
    }
    await db.tx(async (t) => {
      await t.exec(readFileSync(resolve(dir, file), 'utf8'));
      await t.q('insert into afterverse.schema_migrations (id) values ($1)', [file]);
    });
    console.log(`[db] Migration ${file} eingespielt`);
  }
}
