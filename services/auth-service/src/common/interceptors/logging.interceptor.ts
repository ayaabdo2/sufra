import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { config } from '../config';

/**
 * INTERCEPTOR — request logging + timing headers.
 * Logs "GET /api/... 200 12ms" and adds X-Service / X-Response-Time headers (visible in browser DevTools).
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const started = Date.now();
    res.setHeader('X-Service', config.serviceName);
    return next.handle().pipe(
      tap({
        next: () => {
          if (!res.headersSent) res.setHeader('X-Response-Time', `${Date.now() - started}ms`);
        },
        finalize: () => this.logger.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - started}ms`),
      }),
    );
  }
}
