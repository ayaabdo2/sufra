import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

const fmt = new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 });
const label = (x: any): any => {
  if (Array.isArray(x)) return x.map(label);
  if (x && typeof x === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(x)) out[k] = label(v);
    if (typeof x.price === 'number' && 'name' in x) out.priceLabel = fmt.format(x.price);
    return out;
  }
  return x;
};

/**
 * INTERCEPTOR (custom) — adds a display label ("EGP 65") to every menu item anywhere in the response
 * (also inside grouped menus), so every client formats prices the same way.
 */
@Injectable()
export class PriceLabelInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map(label));
  }
}
