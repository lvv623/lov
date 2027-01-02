import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Projektwurzel – gilt für src/ (tsx) und dist/ (Bundle) gleichermaßen. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const envFile = resolve(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const e = process.env;
export const env = {
  port: Number(e.PORT ?? 8787),
  host: e.HOST ?? '0.0.0.0',
  databaseUrl: e.DATABASE_URL || undefined,
  databaseSsl: e.DATABASE_SSL !== 'off',
  /** Pfad zum CA-Zertifikat der Datenbank; ohne wird verschlüsselt, aber das Zertifikat nicht geprüft. */
  databaseCa: e.DATABASE_CA || undefined,
  /** Neue Gastkonten pro IP und Stunde (nur lokaler Modus). */
  guestLimit: Number(e.GUEST_LIMIT ?? 10),
  supabaseUrl: e.SUPABASE_URL || undefined,
  supabaseAnonKey: e.SUPABASE_ANON_KEY || undefined,
  /** Datenordner der eingebauten Datenbank, `memory` für flüchtig. */
  localData: e.LOCAL_DATA ?? resolve(ROOT, '.data/db'),
  origins: (e.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  trustProxy: e.TRUST_PROXY === '1',
  stun: (e.STUN_URLS ?? 'stun:stun.l.google.com:19302').split(',').filter(Boolean),
  turn: (e.TURN_URLS ?? '').split(',').filter(Boolean),
  turnSecret: e.TURN_SECRET || undefined,
  turnUser: e.TURN_USERNAME || undefined,
  turnPass: e.TURN_PASSWORD || undefined,
};
export const useSupabase = Boolean(env.supabaseUrl && env.supabaseAnonKey);
if (useSupabase && !env.databaseUrl) throw new Error('SUPABASE_URL ist gesetzt, aber DATABASE_URL fehlt. Siehe README, Abschnitt „Umgebungsvariablen“.');
