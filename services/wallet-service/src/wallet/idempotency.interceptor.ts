import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, of, tap } from 'rxjs';

/**
 * INTERCEPTOR (custom) — HTTP idempotency for money endpoints.
 * If the client sends `Idempotency-Key: <uuid>` and repeats the same request (double click, retry on
 * a flaky network), the first response is replayed instead of creating a second payment.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly cache = new Map<string, { body: unknown; expires: number }>();

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const key = req.headers['idempotency-key'];
    if (!key) return next.handle();
    const cacheKey = `${req.user?.sub ?? 'anon'}:${req.method}:${req.path}:${key}`;
    const hit = this.cache.get(cacheKey);
    if (hit && hit.expires > Date.now()) {
      res.setHeader('Idempotent-Replay', 'true');
      return of(hit.body);
    }
    return next.handle().pipe(tap((body) => this.cache.set(cacheKey, { body, expires: Date.now() + 10 * 60_000 })));
  }
}
