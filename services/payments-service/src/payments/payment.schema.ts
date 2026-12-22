import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const PURPOSES = ['order', 'wallet_topup'] as const;
export type Purpose = (typeof PURPOSES)[number];
export type PaymentStatus = 'pending' | 'succeeded' | 'failed';

@Schema({ timestamps: true, collection: 'payments' })
export class Payment {
  @Prop({ required: true, unique: true }) reference: string; // SF-PAY-XXXXXX
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ required: true, min: 1 }) amount: number;
  @Prop({ default: 'EGP' }) currency: string;
  @Prop({ type: String, required: true, enum: PURPOSES }) purpose: Purpose;
  @Prop({ required: true }) description: string;
  @Prop({ type: [String], default: [] }) referenceIds: string[];
  /** Where WE send the outgoing webhook when the payment settles (the calling teammate's service). */
  @Prop({ required: true }) notifyUrl: string;
  @Prop({ type: String, enum: ['pending', 'succeeded', 'failed'], default: 'pending' }) status: PaymentStatus;
  @Prop({ default: 'mockpay' }) provider: string;
  @Prop({ type: String, default: null }) providerTxnId: string | null;
  @Prop({ type: String, default: null }) cardLast4: string | null;
  @Prop({ type: Date, default: null }) settledAt: Date | null;
}
export type PaymentDocument = HydratedDocument<Payment>;
export const PaymentSchema = SchemaFactory.createForClass(Payment);

/** Every webhook in or out is logged — this powers the "Webhook Inspector" page. */
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'webhook_deliveries' })
export class WebhookDelivery {
  @Prop({ required: true, index: true }) paymentId: string;
  @Prop({ type: String, required: true, enum: ['incoming', 'outgoing'] }) direction: 'incoming' | 'outgoing';
  @Prop({ required: true }) eventId: string;
  @Prop({ required: true }) eventType: string;
  @Prop({ required: true }) url: string;
  @Prop({ default: 1 }) attempt: number;
  @Prop({ type: Number, default: null }) responseStatus: number | null;
  @Prop({ default: false }) success: boolean;
  @Prop({ default: 0 }) durationMs: number;
  @Prop({ type: String, default: null }) error: string | null;
  @Prop({ type: String, default: null }) signature: string | null;
  @Prop({ type: Object }) payload: Record<string, unknown>;
}
export type WebhookDeliveryDocument = HydratedDocument<WebhookDelivery>;
export const WebhookDeliverySchema = SchemaFactory.createForClass(WebhookDelivery);

/** Idempotency store: a provider event id can only be processed once (providers DO resend events). */
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'processed_events' })
export class ProcessedEvent {
  @Prop({ required: true, unique: true }) eventId: string;
}
export type ProcessedEventDocument = HydratedDocument<ProcessedEvent>;
export const ProcessedEventSchema = SchemaFactory.createForClass(ProcessedEvent);
