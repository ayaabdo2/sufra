import { ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes, randomUUID } from 'crypto';
import { Model } from 'mongoose';
import { AuthUser } from '../common/guards/jwt-auth.guard';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';
import { Payment, PaymentDocument, ProcessedEvent, ProcessedEventDocument, WebhookDelivery, WebhookDeliveryDocument } from './payment.schema';
import { CreateIntentDto, ProviderWebhookDto } from './payments.dto';
import { MOCKPAY_SECRET, sign } from './signing';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  readonly selfUrl = (process.env.PUBLIC_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://127.0.0.1:4301').replace(/\/$/, '');
  readonly gatewayUrl = (process.env.GATEWAY_PUBLIC_URL ?? 'http://localhost:4000').replace(/\/$/, '');
  readonly frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:3000').replace(/\/$/, '');

  constructor(
    @InjectModel(Payment.name) private readonly payments: Model<PaymentDocument>,
    @InjectModel(WebhookDelivery.name) private readonly deliveries: Model<WebhookDeliveryDocument>,
    @InjectModel(ProcessedEvent.name) private readonly processed: Model<ProcessedEventDocument>,
    private readonly dispatcher: WebhookDispatcherService,
  ) {}

  /** Step 1 — a teammate's service creates an intent; the customer is sent to the hosted checkout page. */
  async createIntent(dto: CreateIntentDto) {
    const payment = await this.payments.create({ ...dto, reference: `SF-PAY-${randomBytes(4).toString('hex').toUpperCase()}` });
    return {
      paymentId: payment.id,
      reference: payment.reference,
      status: payment.status,
      checkoutUrl: `${this.gatewayUrl}/api/payments/mockpay/checkout/${payment.id}`,
    };
  }

  async checkoutPage(id: string) {
    const p = await this.findOrFail(id);
    return { payment: p, returnUrl: `${this.frontendUrl}/payments/${p.id}` };
  }

  /**
   * Step 2 — the customer clicks "Pay" on MockPay. Like a real provider, MockPay answers immediately and
   * notifies us ASYNCHRONOUSLY with a signed webhook ~1 second later (see providerWebhook below).
   */
  async mockPay(id: string, outcome: 'success' | 'decline', last4: string) {
    const p = await this.findOrFail(id);
    if (p.status !== 'pending') throw new ConflictException(`Payment already ${p.status}`);
    const providerEvent = {
      id: `evt_mp_${randomUUID()}`,
      type: outcome === 'success' ? 'charge.succeeded' : 'charge.failed',
      createdAt: new Date().toISOString(),
      data: { paymentId: p.id, providerTxnId: `mp_txn_${randomBytes(6).toString('hex')}`, amount: p.amount, cardLast4: last4 },
    };
    setTimeout(() => void this.sendProviderWebhook(providerEvent), 1000);
    return { accepted: true, outcome, message: 'Provider will confirm via webhook' };
  }

  /** Simulates the external provider calling our webhook endpoint over the public internet. */
  private async sendProviderWebhook(event: Record<string, any>) {
    const body = JSON.stringify(event);
    try {
      await fetch(`${this.selfUrl}/api/payments/webhooks/mockpay`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-mockpay-signature': sign(body, MOCKPAY_SECRET) },
        body,
        signal: AbortSignal.timeout(20000),
      });
    } catch (e: any) {
      this.logger.error(`MockPay could not reach our webhook: ${e.message}`);
    }
  }

  /**
   * Step 3 — INCOMING webhook from the provider. Idempotent (each event id processed once),
   * updates the payment, then fans out an OUTGOING webhook to the service that owns the purchase.
   */
  async providerWebhook(evt: ProviderWebhookDto) {
    try {
      await this.processed.create({ eventId: evt.id });
    } catch (e: any) {
      if (e?.code === 11000) return { received: true, duplicate: true };
      throw e;
    }
    const p = await this.findOrFail(evt.data.paymentId);
    if (p.status !== 'pending') return { received: true, ignored: `payment already ${p.status}` };
    p.status = evt.type === 'charge.succeeded' ? 'succeeded' : 'failed';
    p.providerTxnId = evt.data.providerTxnId;
    p.cardLast4 = evt.data.cardLast4 ?? null;
    p.settledAt = new Date();
    await p.save();
    const outgoing = this.dispatcher.dispatch(p);
    return { received: true, status: p.status, forwardedEvent: outgoing.id };
  }

  /** Admin: send the outgoing webhook again (receivers must handle duplicates). */
  async redeliver(id: string) {
    const p = await this.findOrFail(id);
    if (p.status === 'pending') throw new ConflictException('Payment not settled yet');
    const lastOut = await this.deliveries.findOne({ paymentId: id, direction: 'outgoing' }).sort({ createdAt: -1 });
    return this.dispatcher.dispatch(p, lastOut?.eventId);
  }

  async get(id: string, user: AuthUser) {
    const p = await this.findOrFail(id);
    if (p.userId !== user.sub && user.role !== 'admin') throw new ForbiddenException('Not your payment');
    const deliveries = await this.deliveries.find({ paymentId: id }).sort({ createdAt: 1 }).lean();
    return { ...this.toDto(p), webhooks: deliveries.map((d) => this.deliveryDto(d)) };
  }

  async mine(userId: string) {
    return (await this.payments.find({ userId }).sort({ createdAt: -1 }).limit(50)).map((p) => this.toDto(p));
  }

  async recentDeliveries(limit = 50) {
    return (await this.deliveries.find().sort({ createdAt: -1 }).limit(limit).lean()).map((d) => this.deliveryDto(d));
  }

  /** Public numbers for the ISR stats page. */
  async publicStats() {
    // Grouped in JS (small data set) so it behaves identically on Atlas and on local Mongo-compatible test DBs.
    const succeeded = await this.payments.find({ status: 'succeeded' }, { purpose: 1, amount: 1 }).lean();
    const groups = new Map<string, { _id: string; count: number; volume: number }>();
    for (const p of succeeded) {
      const g = groups.get(p.purpose) ?? { _id: p.purpose, count: 0, volume: 0 };
      g.count += 1;
      g.volume += Number(p.amount) || 0;
      groups.set(p.purpose, g);
    }
    const rows = [...groups.values()].sort((a, b) => b.volume - a.volume);
    const [total, failed, delivered, deliveryAttempts] = await Promise.all([
      this.payments.countDocuments(),
      this.payments.countDocuments({ status: 'failed' }),
      this.deliveries.countDocuments({ direction: 'outgoing', success: true }),
      this.deliveries.countDocuments({ direction: 'outgoing' }),
    ]);
    return {
      totalPayments: total,
      failedPayments: failed,
      byPurpose: rows.map((r) => ({ purpose: r._id, count: r.count, volume: r.volume })),
      volume: rows.reduce((s, r) => s + r.volume, 0),
      webhookSuccessRate: deliveryAttempts ? Math.round((delivered / deliveryAttempts) * 1000) / 10 : 100,
      generatedAt: new Date().toISOString(),
    };
  }

  methods() {
    return [
      { id: 'card', name: 'Debit / credit card', provider: 'MockPay', fee: '0%', settlement: 'Instant (webhook)', icon: '💳' },
      { id: 'wallet', name: 'Sufra Wallet', provider: 'Wallet Service', fee: '0%', settlement: 'Instant (atomic debit)', icon: '👛' },
      { id: 'fawry', name: 'Pay at kiosk (reference code)', provider: 'MockPay', fee: 'EGP 5', settlement: 'Async (webhook when paid)', icon: '🏪' },
      { id: 'instapay', name: 'Instant bank transfer', provider: 'MockPay', fee: '0%', settlement: 'Async (webhook)', icon: '🏦' },
    ];
  }

  private async findOrFail(id: string) {
    const p = await this.payments.findById(id);
    if (!p) throw new NotFoundException('Payment not found');
    return p;
  }

  private toDto(p: PaymentDocument) {
    return {
      id: p.id, reference: p.reference, userId: p.userId, amount: p.amount, currency: p.currency, purpose: p.purpose,
      description: p.description, referenceIds: p.referenceIds, status: p.status, provider: p.provider,
      providerTxnId: p.providerTxnId, cardLast4: p.cardLast4, settledAt: p.settledAt, createdAt: (p as any).createdAt,
    };
  }

  private deliveryDto(d: any) {
    return {
      id: String(d._id), paymentId: d.paymentId, direction: d.direction, eventId: d.eventId, eventType: d.eventType, url: d.url,
      attempt: d.attempt, responseStatus: d.responseStatus, success: d.success, durationMs: d.durationMs, error: d.error,
      signature: d.signature ? `${String(d.signature).slice(0, 26)}…` : null, at: d.createdAt,
    };
  }
}
