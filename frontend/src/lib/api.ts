'use client';
import { PUBLIC_GATEWAY, TOKEN_COOKIE } from './config';

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/** Browser-side call through the gateway: adds the JWT, unwraps { success, data }, throws readable errors. */
export async function api<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const token = readCookie(TOKEN_COOKIE);
  const res = await fetch(`${PUBLIC_GATEWAY}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });
  if (res.status === 304) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = body?.error?.message;
    throw new ApiError(Array.isArray(msg) ? msg.join(', ') : (msg ?? `Request failed (${res.status})`), res.status);
  }
  return (body?.data ?? body) as T;
}

export const gatewayUrl = PUBLIC_GATEWAY;
