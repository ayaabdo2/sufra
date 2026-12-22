#!/usr/bin/env node
/**
 * Wakes up every free-tier instance before the discussion (Render free services sleep after 15 min).
 *   GATEWAY_URL=https://sufra-gateway.onrender.com npm run warmup
 */
const gateway = (process.env.GATEWAY_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const started = Date.now();
for (let attempt = 1; attempt <= 6; attempt++) {
  try {
    const res = await fetch(`${gateway}/api/status`, { signal: AbortSignal.timeout(90_000) });
    const body = await res.json();
    const { up, total, services } = body.data;
    console.log(`\nAttempt ${attempt}: ${up}/${total} services up (${Math.round((Date.now() - started) / 1000)}s)`);
    for (const s of services) console.log(`  ${s.up ? '✅' : '⏳'} ${s.service.padEnd(24)} ${String(s.latencyMs).padStart(6)} ms  ${s.member}`);
    if (up === total) {
      console.log('\nAll services are awake. Good luck in the discussion! 🎉');
      process.exit(0);
    }
  } catch (e) {
    console.log(`Attempt ${attempt}: gateway not reachable yet (${e.name}) — it may be waking up…`);
  }
  await new Promise((r) => setTimeout(r, 10_000));
}
process.exit(1);
