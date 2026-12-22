/**
 * Drops every sufra_* database so the demo starts clean (handy right before the discussion).
 *
 *   node scripts/reset.mjs --yes        then restart the services (they re-seed on boot) and run `npm run seed`
 *
 * Uses MONGODB_URI from .env (same variable the services use). Refuses to run without --yes.
 */
import mongoose from 'mongoose';
import { readFileSync, existsSync } from 'node:fs';

if (!process.argv.includes('--yes')) {
  console.log('This deletes ALL Sufra data in the configured MongoDB. Run again with --yes to confirm.');
  process.exit(1);
}
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const conn = await mongoose.createConnection(uri).asPromise();
const { databases } = await conn.db.admin().listDatabases();
const ours = databases.map((d) => d.name).filter((n) => n.startsWith('sufra_'));
for (const name of ours) {
  await conn.useDb(name).dropDatabase();
  console.log(`dropped ${name}`);
}
await conn.close();
console.log(ours.length ? `\nDone. Restart the services, then run: npm run seed` : 'No sufra_* databases found.');
