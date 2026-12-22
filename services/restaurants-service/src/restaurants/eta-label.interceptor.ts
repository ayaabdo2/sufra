import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

/**
 * INTERCEPTOR (custom) — turns the numeric ETA into the label customers expect ("25–35 min")
 * and adds `isOrderable`, so every client shows the same wording without its own logic.
 */
@Injectable()
export class EtaLabelInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const add = (r: any) =>
      r && typeof r === 'object' && typeof r.etaMinutes === 'number'
        ? { ...r, etaLabel: `${r.etaMinutes}–${r.etaMinutes + 10} min`, isOrderable: r.status !== 'closed' }
        : r;
    return next.handle().pipe(map((d) => (Array.isArray(d) ? d.map(add) : add(d))));
  }
}
