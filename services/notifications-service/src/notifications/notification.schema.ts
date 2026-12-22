import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const NOTIFICATION_TYPES = ['order', 'delivery', 'payment', 'review', 'support', 'promo', 'restaurant', 'system'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'notifications' })
export class Notification {
  /** null = broadcast to every customer */
  @Prop({ type: String, default: null, index: true }) userId: string | null;
  @Prop({ type: String, required: true, enum: NOTIFICATION_TYPES }) type: NotificationType;
  @Prop({ required: true }) title: string;
  @Prop({ default: '' }) body: string;
  @Prop({ default: '/' }) link: string;
  @Prop({ default: 'system' }) source: string; // which microservice sent it
  /** users who have read it (works for both personal and broadcast notifications) */
  @Prop({ type: [String], default: [] }) readBy: string[];
}
export type NotificationDocument = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ createdAt: -1 });
