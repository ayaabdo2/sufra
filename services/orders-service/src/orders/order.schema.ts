import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const ORDER_STATUSES = ['awaiting_payment', 'placed', 'accepted', 'preparing', 'ready', 'picked_up', 'delivered', 'cancelled', 'rejected'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Kitchen workflow: what the restaurant staff may do next. Pick-up and delivery are set by the Delivery Service. */
export const KITCHEN_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  placed: ['accepted', 'rejected'],
  accepted: ['preparing'],
  preparing: ['ready'],
};

@Schema({ _id: false })
export class OrderLine {
  @Prop({ required: true }) menuItemId: string;
  @Prop({ required: true }) name: string;
  @Prop() emoji: string;
  @Prop({ required: true }) price: number;
  @Prop({ required: true }) qty: number;
}

@Schema({ _id: false })
export class StatusChange {
  @Prop({ type: String, required: true }) status: OrderStatus;
  @Prop({ required: true }) at: Date;
  @Prop({ required: true }) by: string;
}

@Schema({ timestamps: true, collection: 'orders' })
export class Order {
  @Prop({ required: true, unique: true }) code: string;
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ required: true }) userName: string;
  @Prop({ required: true, index: true }) restaurantSlug: string;
  @Prop({ required: true }) restaurantName: string;
  @Prop({ type: Object, required: true }) pickup: { x: number; y: number };
  @Prop({ type: [SchemaFactory.createForClass(OrderLine)], required: true }) items: OrderLine[];
  @Prop({ required: true }) subtotal: number;
  @Prop({ required: true }) deliveryFee: number;
  @Prop({ default: 0 }) discount: number;
  @Prop({ type: String, default: null }) couponCode: string | null;
  @Prop({ required: true }) total: number;
  @Prop({ type: String, enum: ['wallet', 'card'], required: true }) paymentMethod: 'wallet' | 'card';
  @Prop({ type: String, default: null }) paymentId: string | null;
  @Prop({ required: true }) area: string;
  @Prop({ required: true }) address: string;
  @Prop({ type: Object, required: true }) dropoff: { x: number; y: number };
  @Prop() notes?: string;
  @Prop({ type: String, enum: ORDER_STATUSES, default: 'placed' }) status: OrderStatus;
  @Prop({ type: [SchemaFactory.createForClass(StatusChange)], default: [] }) history: StatusChange[];
  /** +1 on every change — the cursor that long-polling clients send back. */
  @Prop({ default: 1 }) version: number;
  @Prop({ type: Object, default: null }) courier: { id: string; name: string; vehicle: string } | null;
  @Prop({ required: true }) etaMinutes: number;
  @Prop({ type: Date, default: null }) deliveredAt: Date | null;
}
export type OrderDocument = HydratedDocument<Order>;
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ status: 1, createdAt: 1 });
