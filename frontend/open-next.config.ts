import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import kvIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache';
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue';

/**
 * How Next.js caching maps onto Cloudflare:
 * - SSG and ISR pages are stored in Workers KV (free plan, no card needed).
 * - Time-based ISR (`export const revalidate = 30`) is regenerated in the background
 *   by a queue that runs in a Durable Object.
 * - SSR and CSR pages need no cache.
 */
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  queue: doQueue,
});
