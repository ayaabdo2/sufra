import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { config } from '../config';
import { SKIP_ENVELOPE } from '../decorators/skip-envelope.decorator';

/**
 * INTERCEPTOR — wraps every JSON response in one consistent envelope:
 *   { success: true, service: 'notifications-service', data: <payload>, meta: { durationMs, timestamp } }
 * Server-Sent-Event streams and handlers marked @SkipEnvelope() are passed through untouched.
 */
@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const handler = context.getHandler();
    const isSse = this.reflector.get<boolean>('__sse__', handler);
    if (isSse || this.reflector.get<boolean>(SKIP_ENVELOPE, handler)) return next.handle();

    const started = Date.now();
    return next.handle().pipe(
      map((data) => ({
        success: true,
        service: config.serviceName,
        data: data ?? null,
        meta: { durationMs: Date.now() - started, timestamp: new Date().toISOString() },
      })),
    );
  }
}
