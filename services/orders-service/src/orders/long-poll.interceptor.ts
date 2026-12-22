import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

/**
 * INTERCEPTOR (custom) — for long-poll endpoints:
 *  - `Cache-Control: no-store` so no proxy ever caches a waiting response
 *  - `X-Long-Poll-Held-Ms` reports how long the server held the request open (great for the demo:
 *    you can see a request "hanging" ~25s in DevTools and returning instantly when the kitchen acts)
 */
@Injectable()
export class LongPollInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const res = context.switchToHttp().getResponse();
    const started = Date.now();
    res.setHeader('Cache-Control', 'no-store');
    return next.handle().pipe(
      tap(() => {
        if (!res.headersSent) res.setHeader('X-Long-Poll-Held-Ms', String(Date.now() - started));
      }),
    );
  }
}
