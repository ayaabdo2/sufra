import 'server-only';
import { cookies } from 'next/headers';
import { SERVER_GATEWAY, TOKEN_COOKIE, USER_COOKIE } from './config';

type Cache = { revalidate?: number | false; cache?: RequestCache; token?: string };

/**
 * Server-side fetch used by SSR / SSG / ISR pages. Never throws: returns null when the
 * backend is unreachable (e.g. a free instance still waking up during a build), so the
 * page renders an empty state and ISR can fill it on the next revalidation.
 */
export async function serverGet<T = any>(path: string, opts: Cache = {}): Promise<T | null> {
  try {
    const res = await fetch(`${SERVER_GATEWAY}${path}`, {
      headers: { 'x-prefetch': '1', ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) },
      cache: opts.cache,
      next: opts.revalidate !== undefined ? { revalidate: opts.revalidate } : undefined,
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (json?.data ?? null) as T;
  } catch {
    return null;
  }
}

/** For SSR pages that need the logged-in user (reads the cookie on the server). */
export async function serverSession() {
  const jar = await cookies();
  const token = jar.get(TOKEN_COOKIE)?.value ?? null;
  let user: any = null;
  try {
    user = JSON.parse(decodeURIComponent(jar.get(USER_COOKIE)?.value ?? 'null'));
  } catch {
    user = null;
  }
  return { token, user };
}
