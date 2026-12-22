import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PromoType = 'percent' | 'fixed' | 'free_delivery';

@Schema({ timestamps: true, collection: 'promotions' })
export class Promotion {
  @Prop({ required: true, unique: true, uppercase: true }) code: string;
  @Prop({ required: true }) title: string;
  @Prop({ required: true }) description: string;
  @Prop({ type: String, enum: ['percent', 'fixed', 'free_delivery'], required: true }) type: PromoType;
  @Prop({ default: 0 }) value: number; // % or EGP
  @Prop({ default: 0 }) minOrder: number;
  @Prop({ type: Number, default: null }) maxDiscount: number | null;
  @Prop({ type: String, default: null }) restaurantSlug: string | null; // null = every restaurant
  @Prop({ required: true }) startsAt: Date;
  @Prop({ required: true }) endsAt: Date;
  @Prop({ type: Number, default: null }) usageLimit: number | null;
  @Prop({ default: 0 }) usedCount: number;
  @Prop({ default: true }) active: boolean;
  @Prop({ default: '🎁' }) emoji: string;
  @Prop({ default: '#e5372a' }) color: string;
}
export type PromotionDocument = HydratedDocument<Promotion>;
export const PromotionSchema = SchemaFactory.createForClass(Promotion);

/** One use per customer per code: the UNIQUE redemptionKey "<CODE>:<userId>" enforces it atomically. */
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'redemptions' })
export class Redemption {
  @Prop({ required: true, unique: true }) redemptionKey: string;
  @Prop({ required: true }) code: string;
  @Prop({ required: true }) userId: string;
  @Prop({ required: true }) orderId: string;
  @Prop({ required: true }) discount: number;
}
export type RedemptionDocument = HydratedDocument<Redemption>;
export const RedemptionSchema = SchemaFactory.createForClass(Redemption);
