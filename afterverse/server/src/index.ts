import { env, useSupabase } from './env';
import { startServer } from './app';

const s = await startServer();
console.log(`Afterverse-Server auf Port ${s.port} · Anmeldung: ${useSupabase ? 'Supabase' : 'lokale Gastkonten'} · Datenbank: ${env.databaseUrl ? 'Postgres' : env.localData}`);
for (const sig of ['SIGINT', 'SIGTERM'] as const)
  process.on(sig, () => {
    void s.close().finally(() => process.exit(0));
  });
