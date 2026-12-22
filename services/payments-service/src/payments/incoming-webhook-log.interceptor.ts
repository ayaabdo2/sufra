import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Observable, tap } from 'rxjs';
import { WebhookDelivery, WebhookDeliveryDocument } from './payment.schema';

/**
 * INTERCEPTOR (custom) — records every INCOMING webhook (success or failure, with duration)
 * in `webhook_deliveries`, so the Webhook Inspector shows both directions of the flow.
 */
@Injectable()
export class IncomingWebhookLogInterceptor implements NestInterceptor {
  constructor(@InjectModel(WebhookDelivery.name) private readonly deliveries: Model<WebhookDeliveryDocument>) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const started = Date.now();
    const log = (success: boolean, status: number, error: string | null) =>
      void this.deliveries
        .create({
          paymentId: req.body?.data?.paymentId ?? 'unknown',
          direction: 'incoming',
          eventId: req.body?.id ?? 'unknown',
          eventType: req.body?.type ?? 'unknown',
          url: req.originalUrl,
          responseStatus: status,
          success,
          durationMs: Date.now() - started,
          error,
          signature: String(req.headers['x-mockpay-signature'] ?? ''),
          payload: req.body,
        })
        .catch(() => undefined);
    return next.handle().pipe(
      tap({ next: () => log(true, 200, null), error: (e) => log(false, e?.status ?? 500, e?.message ?? 'error') }),
    );
  }
}
