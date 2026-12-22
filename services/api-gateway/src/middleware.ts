import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'crypto';

/** Adds a correlation id to every request so a call can be traced across services. */
export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = (req.headers['x-request-id'] as string) || randomUUID();
  req.headers['x-request-id'] = id;
  res.setHeader('X-Request-Id', id);
  next();
}

/** Simple fixed-window rate limiter per client IP (protects every service behind the gateway). */
export function rateLimiter(limitPerMinute: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  setInterval(() => {
    const now = Date.now();
    for (const [ip, v] of hits) if (v.resetAt < now) hits.delete(ip);
  }, 60_000).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    // streams and sockets are long-lived — don't count them
    if (req.path.startsWith('/ws/') || req.path.endsWith('/stream') || req.path.includes('/wait')) return next();
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = hits.get(ip) ?? { count: 0, resetAt: now + 60_000 };
    if (entry.resetAt < now) {
      entry.count = 0;
      entry.resetAt = now + 60_000;
    }
    entry.count++;
    hits.set(ip, entry);
    res.setHeader('X-RateLimit-Limit', String(limitPerMinute));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limitPerMinute - entry.count)));
    if (entry.count > limitPerMinute) {
      return res.status(429).json({ success: false, service: 'api-gateway', error: { statusCode: 429, message: 'Too many requests, slow down' } });
    }
    next();
  };
}
