import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SenderRole = 'customer' | 'agent' | 'bot' | 'system';

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'messages' })
export class Message {
  @Prop({ required: true, index: true }) ticketId: string;
  @Prop({ type: String, default: null }) senderId: string | null;
  @Prop({ required: true }) senderName: string;
  @Prop({ type: String, enum: ['customer', 'agent', 'bot', 'system'], required: true }) senderRole: SenderRole;
  @Prop({ required: true, maxlength: 1000 }) text: string;
  /** userIds that have seen the message (read receipts) */
  @Prop({ type: [String], default: [] }) seenBy: string[];
}
export type MessageDocument = HydratedDocument<Message>;
export const MessageSchema = SchemaFactory.createForClass(Message);
MessageSchema.index({ ticketId: 1, createdAt: 1 });
