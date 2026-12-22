import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { Observable } from 'rxjs';
import { Socket } from 'socket.io';

const WINDOW_MS = 10_000;
const MAX_MESSAGES = 6;

/**
 * INTERCEPTOR (custom, WebSocket) — anti-spam: at most 6 messages per 10 seconds per socket.
 * Runs before the handler; extra messages are rejected with a WsException.
 */
@Injectable()
export class WsRateLimitInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const client = context.switchToWs().getClient<Socket>();
    const now = Date.now();
    const recent: number[] = (client.data.sent ?? []).filter((t: number) => now - t < WINDOW_MS);
    if (recent.length >= MAX_MESSAGES) {
      throw new WsException(`Slow down! Max ${MAX_MESSAGES} messages every ${WINDOW_MS / 1000}s`);
    }
    recent.push(now);
    client.data.sent = recent;
    return next.handle();
  }
}
