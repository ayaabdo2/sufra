import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { config } from '../config';

const logger = new Logger('InternalHttp');

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Forward the end-user's JWT when the teammate's endpoint is user-scoped. */
  bearer?: string;
  timeoutMs?: number;
}

/**
 * Tiny HTTP client for service-to-service integration.
 * - Sends the shared x-internal-key header (checked by the callee's InternalKeyGuard)
 * - Unwraps the { success, data } envelope used by every Sufra service
 * - Maps upstream failures to clean HTTP errors (502 when a teammate's service is down)
 */
export async function callService<T = any>(baseUrl: string, path: string, opts: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        'content-type': 'application/json',
        'x-internal-key': config.internalKey,
        'x-caller-service': config.serviceName,
        ...(opts.bearer ? { authorization: `Bearer ${opts.bearer}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(opts.timeoutMs ?? config.httpTimeoutMs),
    });
  } catch (err: any) {
    throw new HttpException(`Upstream service unreachable: ${baseUrl}${path} (${err?.name ?? 'error'})`, HttpStatus.BAD_GATEWAY);
  }
  const json: any = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = json?.error?.message ?? json?.message ?? `Upstream error from ${baseUrl}`;
    throw new HttpException(msg, res.status >= 500 ? HttpStatus.BAD_GATEWAY : res.status);
  }
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T;
}

/** Fire-and-forget variant for side effects (notifications, analytics) — never breaks the caller. */
export function notifyService(baseUrl: string, path: string, body: unknown): void {
  callService(baseUrl, path, { method: 'POST', body, timeoutMs: 15000 }).catch((err) =>
    logger.warn(`Non-critical call ${baseUrl}${path} failed: ${err.message}`),
  );
}
