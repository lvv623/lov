/**
 * Browsertests gegen den gebauten Server mit flüchtiger Datenbank.
 *   npm run build && npm run test:e2e            alle
 *   npm run test:e2e -- online editor            ausgewählte
 * Jeder Test läuft in einem eigenen Prozess, höchstens drei gleichzeitig.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
if (!existsSync(resolve(root, 'client/dist/index.html')) || !existsSync(resolve(root, 'server/dist/index.js'))) {
  console.error('Erst bauen: npm run build');
  process.exit(1);
}
mkdirSync(resolve(here, 'shots'), { recursive: true });
const PORT = 8790;
const ALL = ['menus', 'menus-mobile', 'local', 'modes', 'online', 'social', 'queue', 'editor', 'touch', 'tournament', 'settings', 'offline', 'reload', 'gamepad'];
const pick = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const list = pick.length ? pick : ALL;
const server = spawn('node', ['dist/index.js'], { cwd: resolve(root, 'server'), env: { ...process.env, DATABASE_URL: '', SUPABASE_URL: '', LOCAL_DATA: 'memory', PORT: String(PORT), GUEST_LIMIT: '1000', TOURNAMENT_PAUSE_MS: '1500', STUN_URLS: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));
for (let i = 0; ; i++) {
  if (await fetch(`http://localhost:${PORT}/healthz`).then((r) => r.ok, () => false)) break;
  if (i > 100) {
    console.error('Server startet nicht\n', log);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 200));
}
let failed = 0;
const run = (name) =>
  new Promise((done) => {
    const t = Date.now();
    const p = spawn('node', [resolve(here, 'specs.mjs'), name], { env: { ...process.env, E2E_URL: `http://localhost:${PORT}`, E2E_DIST: resolve(root, 'client/dist') } });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    const kill = setTimeout(() => p.kill('SIGKILL'), 90_000);
    p.on('close', (c) => {
      clearTimeout(kill);
      if (c) failed++;
      console.log(`${c ? 'FEHLER' : 'ok    '} ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)${out.trim() ? `\n${out.trim().replace(/^/gm, '       ')}` : ''}`);
      done();
    });
  });
const queue = [...list];
await Promise.all([0, 1, 2].map(async () => {
  for (let n; (n = queue.shift()); ) await run(n);
}));
server.kill();
if (/\[match\]|Error/.test(log)) console.log('Serverprotokoll:\n', log);
console.log(failed ? `${failed} von ${list.length} fehlgeschlagen` : `Alle ${list.length} bestanden`);
process.exit(failed ? 1 : 0);
