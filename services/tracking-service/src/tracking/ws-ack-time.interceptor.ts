import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

/**
 * INTERCEPTOR (custom, WebSocket) — logs every WebSocket command with its latency and stamps the
 * acknowledgement with `serverTime`, so the client can measure clock drift for its ETA countdown.
 */
@Injectable()
export class WsAckTimeInterceptor implements NestInterceptor {
  private readonly logger = new Logger('WS');
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const started = Date.now();
    const event = ctx.switchToWs().getPattern?.() ?? ctx.getHandler().name;
    return next.handle().pipe(
      map((ack: any) => {
        this.logger.log(`${event} ${Date.now() - started}ms`);
        return ack && typeof ack === 'object' ? { ...ack, serverTime: new Date().toISOString() } : ack;
      }),
    );
  }
}
