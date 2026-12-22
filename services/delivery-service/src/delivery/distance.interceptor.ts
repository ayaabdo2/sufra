import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { KM_PER_UNIT } from './zones';

/**
 * INTERCEPTOR (custom) — converts map-grid distances into kilometres for humans:
 * any object with `distanceUnits` gets `distanceKm` (e.g. 4.3) added on the way out.
 */
@Injectable()
export class DistanceInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const add = (x: any): any => {
      if (Array.isArray(x)) return x.map(add);
      if (x && typeof x === 'object' && typeof x.distanceUnits === 'number') return { ...x, distanceKm: Math.round(x.distanceUnits * KM_PER_UNIT * 10) / 10 };
      return x;
    };
    return next.handle().pipe(map(add));
  }
}
