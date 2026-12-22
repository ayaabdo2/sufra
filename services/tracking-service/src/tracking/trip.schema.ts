import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type Point = { x: number; y: number };
export type Phase = 'to_restaurant' | 'at_restaurant' | 'to_customer' | 'arrived';

@Schema({ timestamps: true, collection: 'trips' })
export class Trip {
  @Prop({ required: true, unique: true }) orderId: string;
  @Prop({ required: true }) jobId: string;
  @Prop({ required: true }) userId: string;
  @Prop({ required: true }) courierId: string;
  @Prop({ required: true }) courierName: string;
  @Prop({ required: true }) vehicle: string;
  @Prop({ default: '#e5372a' }) color: string;
  @Prop({ type: Object, required: true }) pickup: Point;
  @Prop({ type: Object, required: true }) dropoff: Point;
  /** Full street route (unit steps on the city grid): courier -> restaurant -> customer. */
  @Prop({ type: [Object], required: true }) route: Point[];
  @Prop({ required: true }) pickupIndex: number;
  @Prop({ default: 0 }) index: number;
  @Prop({ type: String, default: 'to_restaurant' }) phase: Phase;
  @Prop({ default: 0 }) waitTicks: number;
  @Prop({ default: true }) active: boolean;
  @Prop({ type: Date, default: null }) finishedAt: Date | null;
}
export type TripDocument = HydratedDocument<Trip>;
export const TripSchema = SchemaFactory.createForClass(Trip);
