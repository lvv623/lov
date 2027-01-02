import { createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Db } from './db';
import { env, useSupabase } from './env';

const hash = (t: string) => createHash('sha256').update(t).digest('hex');

export interface Auth {
  /** Prüft ein Token und liefert die Nutzer-ID. */
  verify(token: string): Promise<string | null>;
  /** Nur lokaler Modus: neues Gastkonto. */
  guest?(): Promise<string>;
}

export function createAuth(db: Db): Auth {
  if (useSupabase) {
    const sb = createClient(env.supabaseUrl!, env.supabaseAnonKey!, { auth: { persistSession: false, autoRefreshToken: false } });
    return {
      async verify(token) {
        const { data, error } = await sb.auth.getUser(token);
        return error ? null : data.user.id;
      },
    };
  }
  return {
    async verify(token) {
      const r = await db.q<{ user_id: string }>('select user_id from auth.local_devices where token_hash = $1', [hash(token)]);
      return r[0]?.user_id ?? null;
    },
    async guest() {
      const token = randomBytes(32).toString('base64url');
      await db.tx(async (t) => {
        const [u] = await t.q<{ id: string }>('insert into auth.users default values returning id');
        await t.q('insert into auth.local_devices (user_id, token_hash) values ($1, $2)', [u!.id, hash(token)]);
      });
      return token;
    },
  };
}
