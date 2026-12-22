import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

/**
 * INTERCEPTOR (custom) — copies the unread counter into an `X-Unread-Count` response header,
 * so a client (or a quick curl -I) can read the badge number without parsing the body.
 */
@Injectable()
export class UnreadHeaderInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const res = context.switchToHttp().getResponse();
    return next.handle().pipe(
      tap((data: any) => {
        if (typeof data?.unread === 'number' && !res.headersSent) res.setHeader('X-Unread-Count', String(data.unread));
      }),
    );
  }
}
