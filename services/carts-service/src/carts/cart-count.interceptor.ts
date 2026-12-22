import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

/**
 * INTERCEPTOR (custom) — exposes the number of items in the cart as an `X-Cart-Count` header
 * (the navbar badge can read it from any cart response) and marks cart responses as non-cacheable.
 */
@Injectable()
export class CartCountInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const res = ctx.switchToHttp().getResponse();
    return next.handle().pipe(
      tap((cart: any) => {
        if (res.headersSent) return;
        res.setHeader('Cache-Control', 'no-store');
        if (Array.isArray(cart?.items)) res.setHeader('X-Cart-Count', String(cart.items.reduce((n: number, l: any) => n + l.qty, 0)));
      }),
    );
  }
}
