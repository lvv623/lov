import { build } from 'esbuild';
await build({
  entryPoints: ['src/index.ts', 'src/migrate.ts'], outdir: 'dist', bundle: true, platform: 'node', format: 'esm', target: 'node22', sourcemap: true,
  // Pakete bleiben extern, nur der eigene Code (samt shared) wird gebündelt.
  external: ['socket.io', '@electric-sql/pglite', 'pg', '@supabase/supabase-js', 'zod'],
});
