/** Startet Spielserver (8787) und Vite (5173) zusammen; Strg+C beendet beide. */
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const kids = ['server', 'client'].map((w) => spawn(npm, ['run', 'dev', '-w', w], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' }));
let ending = false;
const end = (code = 0) => {
  if (ending) return;
  ending = true;
  for (const k of kids) k.kill('SIGTERM');
  process.exitCode = code;
};
for (const k of kids) k.on('exit', (c) => end(c ?? 0));
process.on('SIGINT', () => end());
process.on('SIGTERM', () => end());
