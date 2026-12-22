import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

/**
 * INTERCEPTOR (custom) — adds live SLA information to every ticket in the response:
 * `slaMinutesLeft` until the first agent reply is due and `slaBreached` when it is late.
 */
@Injectable()
export class SlaInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const add = (t: any): any => {
      if (Array.isArray(t)) return t.map(add);
      if (!t || typeof t !== 'object' || !t.slaDueAt) return t;
      const answered = !!t.firstResponseAt;
      const left = Math.round((new Date(t.slaDueAt).getTime() - Date.now()) / 60000);
      return { ...t, slaMinutesLeft: answered ? null : left, slaBreached: answered ? new Date(t.firstResponseAt) > new Date(t.slaDueAt) : left < 0 };
    };
    return next.handle().pipe(map(add));
  }
}
