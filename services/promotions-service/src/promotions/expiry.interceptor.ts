import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

/**
 * INTERCEPTOR (custom) — adds `isLive` and a human countdown (`endsIn`: "3 days", "5 hours") to every offer,
 * so expired offers never look valid in any client.
 */
@Injectable()
export class ExpiryInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const add = (p: any): any => {
      if (Array.isArray(p)) return p.map(add);
      if (!p || typeof p !== 'object' || !p.endsAt) return p;
      const ms = new Date(p.endsAt).getTime() - Date.now();
      const h = Math.floor(ms / 3600_000);
      const endsIn = ms <= 0 ? 'ended' : h >= 48 ? `${Math.floor(h / 24)} days` : h >= 1 ? `${h} hours` : `${Math.max(1, Math.floor(ms / 60000))} minutes`;
      const soldOut = p.usageLimit !== null && p.usedCount >= p.usageLimit;
      return { ...p, isLive: p.active && ms > 0 && !soldOut, endsIn, soldOut };
    };
    return next.handle().pipe(map(add));
  }
}
