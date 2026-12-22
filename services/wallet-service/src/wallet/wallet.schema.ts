import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'wallets' })
export class Wallet {
  @Prop({ required: true, unique: true }) userId: string;
  @Prop({ required: true, min: 0, default: 0 }) balance: number;
  @Prop({ default: 'EGP' }) currency: string;
}
export type WalletDocument = HydratedDocument<Wallet>;
export const WalletSchema = SchemaFactory.createForClass(Wallet);

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'transactions' })
export class Transaction {
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ type: String, required: true, enum: ['credit', 'debit'] }) type: 'credit' | 'debit';
  @Prop({ required: true, min: 0 }) amount: number;
  @Prop({ required: true }) reason: string;
  @Prop({ required: true }) reference: string;
  @Prop({ required: true }) balanceAfter: number;
  /** "<type>:<reference>" — unique, so the same payment can never be credited twice. */
  @Prop({ required: true, unique: true }) idempotencyKey: string;
}
export type TransactionDocument = HydratedDocument<Transaction>;
export const TransactionSchema = SchemaFactory.createForClass(Transaction);
