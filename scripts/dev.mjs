#!/usr/bin/env node
/**
 * Runs the whole backend locally in ONE terminal:  npm run dev
 *   --no-build   skip the TypeScript build
 *   --verbose    show every log line (default: only startup lines, warnings and errors)
 *   --only=a,b   run only some services (e.g. --only=api-gateway,auth-service,teams-service)
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { SERVICES } from './services.mjs';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const list = only ? SERVICES.filter((s) => only.includes(s.name)) : SERVICES;
const COLORS = [31, 32, 33, 34, 35, 36, 91, 92, 93, 94, 95, 96];

if (!existsSync('.env')) console.warn('\u001b[33m! No .env found — copy .env.example to .env (defaults will be used)\u001b[0m');

if (!args.includes('--no-build')) {
  console.log('Building all services (tsc)…');
  const r = spawnSync('npm', ['run', 'build', '--workspaces', '--if-present'], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const children = [];
list.forEach((s, i) => {
  const color = COLORS[i % COLORS.length];
  const tag = `\u001b[${color}m${s.name.padEnd(22)}\u001b[0m`;
  const child = spawn(process.execPath, [`services/${s.name}/dist/main.js`], { env: { ...process.env, FORCE_COLOR: '0' } });
  children.push(child);
  const out = (buf) =>
    buf
      .toString()
      .split('\n')
      .filter(Boolean)
      .forEach((line) => {
        const important = /listening|ERROR|WARN|Seeded|Subscribed|Delivered|Assigned|Arrived|Seeded|Released|Recomputed|Pushed/i.test(line);
        if (verbose || important) console.log(`${tag} ${line.replace(/^\[Nest\]\s+\d+\s+-\s+[\d/,: APM]+\s+/, '')}`);
      });
  child.stdout.on('data', out);
  child.stderr.on('data', out);
  child.on('exit', (code) => console.log(`${tag} exited with code ${code}`));
});

console.log(`\nStarting ${list.length} services… gateway → http://localhost:4000/api/status\n`);
const stop = () => {
  children.forEach((c) => c.kill());
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
