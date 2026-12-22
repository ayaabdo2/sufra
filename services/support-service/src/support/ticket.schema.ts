import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const CATEGORIES = ['late', 'missing_item', 'wrong_item', 'quality', 'payment', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];
export type TicketStatus = 'open' | 'in_progress' | 'resolved';
export type Priority = 'low' | 'normal' | 'high';

@Schema({ timestamps: true, collection: 'tickets' })
export class Ticket {
  @Prop({ required: true, unique: true }) code: string; // SUP-4821
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ required: true }) userName: string;
  @Prop({ type: String, default: null }) orderId: string | null;
  @Prop({ type: String, default: null }) orderCode: string | null;
  @Prop({ type: String, default: null }) restaurantName: string | null;
  @Prop({ type: Number, default: null }) orderTotal: number | null;
  @Prop({ type: String, required: true, enum: CATEGORIES }) category: Category;
  @Prop({ required: true }) subject: string;
  @Prop({ type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open' }) status: TicketStatus;
  @Prop({ type: String, enum: ['low', 'normal', 'high'], default: 'normal' }) priority: Priority;
  @Prop({ type: Object, default: null }) assignee: { id: string; name: string } | null;
  @Prop({ default: 0 }) refundAmount: number;
  @Prop({ required: true }) slaDueAt: Date;
  @Prop({ type: Date, default: null }) firstResponseAt: Date | null;
  @Prop({ type: Date, default: null }) resolvedAt: Date | null;
}
export type TicketDocument = HydratedDocument<Ticket>;
export const TicketSchema = SchemaFactory.createForClass(Ticket);
