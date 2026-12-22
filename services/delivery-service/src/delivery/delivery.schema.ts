import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type Point = { x: number; y: number };

@Schema({ timestamps: true, collection: 'couriers' })
export class Courier {
  @Prop({ required: true }) name: string;
  @Prop({ type: String, enum: ['bike', 'motorbike', 'car'], required: true }) vehicle: 'bike' | 'motorbike' | 'car';
  @Prop({ type: String, enum: ['available', 'busy', 'offline'], default: 'available' }) status: 'available' | 'busy' | 'offline';
  @Prop({ type: Object, required: true }) position: Point;
  @Prop({ default: 4.8 }) rating: number;
  @Prop({ default: 0 }) deliveries: number;
  @Prop({ default: '#e5372a' }) color: string;
  /** login email of the courier app account linked to this courier (optional) */
  @Prop({ type: String, default: null }) accountEmail: string | null;
}
export type CourierDocument = HydratedDocument<Courier>;
export const CourierSchema = SchemaFactory.createForClass(Courier);

@Schema({ timestamps: true, collection: 'jobs' })
export class Job {
  @Prop({ required: true, unique: true }) orderId: string;
  @Prop({ required: true }) orderCode: string;
  @Prop({ required: true }) userId: string;
  @Prop({ required: true }) customerName: string;
  @Prop({ required: true }) restaurantSlug: string;
  @Prop({ required: true }) restaurantName: string;
  @Prop({ type: Object, required: true }) pickup: Point;
  @Prop({ type: Object, required: true }) dropoff: Point;
  @Prop({ required: true }) area: string;
  @Prop({ required: true }) courierId: string;
  @Prop({ required: true }) courierName: string;
  @Prop({ required: true }) vehicle: string;
  @Prop({ type: String, enum: ['assigned', 'picked_up', 'delivered'], default: 'assigned' }) status: 'assigned' | 'picked_up' | 'delivered';
  @Prop({ required: true }) distanceUnits: number;
  @Prop({ type: Date, default: null }) pickedUpAt: Date | null;
  @Prop({ type: Date, default: null }) deliveredAt: Date | null;
}
export type JobDocument = HydratedDocument<Job>;
export const JobSchema = SchemaFactory.createForClass(Job);
