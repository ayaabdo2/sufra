import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model } from 'mongoose';
import { config } from '../common/config';
import { PaymentDocument, WebhookDelivery, WebhookDeliveryDocument } from '../payments/payment.schema';
import { sign, WEBHOOK_SECRET } from '../payments/signing';

const RETRY_DELAYS_MS = [0, 2000, 6000, 15000]; // attempt 1 immediately, then exponential back-off

/**
 * OUTGOING WEBHOOKS — when a payment settles we POST a signed event to the `notifyUrl`
 * that the calling service (Orders / Wallet) registered when it created the intent.
 *  - HMAC-SHA256 signature header (x-sufra-signature) so receivers can trust it
 *  - unique event id so receivers can de-duplicate
 *  - automatic retries with back-off if the receiver is down (e.g. a free instance waking up)
 *  - every attempt is logged for the Webhook Inspector
 */
@Injectable()
export class WebhookDispatcherService {
  private readonly logger = new Logger(WebhookDispatcherService.name);
  constructor(@InjectModel(WebhookDelivery.name) private readonly deliveries: Model<WebhookDeliveryDocument>) {}

  dispatch(payment: PaymentDocument, eventId: string = `evt_${randomUUID()}`) {
    const event = {
      id: eventId,
      type: payment.status === 'succeeded' ? 'payment.succeeded' : 'payment.failed',
      createdAt: new Date().toISOString(),
      data: {
        paymentId: payment.id,
        reference: payment.reference,
        status: payment.status,
        purpose: payment.purpose,
        amount: payment.amount,
        currency: payment.currency,
        userId: payment.userId,
        referenceIds: payment.referenceIds,
      },
    };
    void this.attempt(payment.notifyUrl, event, 1);
    return event;
  }

  private async attempt(url: string, event: any, attempt: number): Promise<void> {
    const body = JSON.stringify(event);
    const signature = sign(body, WEBHOOK_SECRET);
    const started = Date.now();
    let status: number | null = null;
    let error: string | null = null;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-sufra-signature': signature,
          'x-sufra-event': event.type,
          'x-sufra-delivery': `${event.id}#${attempt}`,
          'user-agent': `Sufra-Webhooks/1.0 (${config.serviceName})`,
        },
        body,
        signal: AbortSignal.timeout(20000),
      });
      status = res.status;
      if (!res.ok) error = (await res.text()).slice(0, 300);
    } catch (e: any) {
      error = e?.message ?? 'network error';
    }
    const success = status !== null && status >= 200 && status < 300;
    await this.deliveries.create({
      paymentId: event.data.paymentId,
      direction: 'outgoing',
      eventId: event.id,
      eventType: event.type,
      url,
      attempt,
      responseStatus: status,
      success,
      durationMs: Date.now() - started,
      error,
      signature,
      payload: event,
    });
    if (success) {
      this.logger.log(`Delivered ${event.type} -> ${url} (attempt ${attempt})`);
      return;
    }
    const delay = RETRY_DELAYS_MS[attempt];
    if (delay === undefined) {
      this.logger.error(`Giving up on ${event.id} after ${attempt} attempts`);
      return;
    }
    this.logger.warn(`Delivery to ${url} failed (${status ?? error}); retrying in ${delay}ms`);
    setTimeout(() => void this.attempt(url, event, attempt + 1), delay);
  }
}
