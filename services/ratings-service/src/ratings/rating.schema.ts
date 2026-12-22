import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/** Running totals instead of re-reading every review: one $inc per new review keeps this O(1). */
@Schema({ timestamps: true, collection: 'rating_aggregates' })
export class RatingAggregate {
  @Prop({ required: true, unique: true }) restaurantSlug: string;
  @Prop({ required: true }) restaurantName: string;
  @Prop({ default: 0 }) count: number;
  @Prop({ default: 0 }) sumStars: number;
  @Prop({ default: 0 }) sumFood: number;
  @Prop({ default: 0 }) sumDelivery: number;
  @Prop({ type: Object, default: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } }) distribution: Record<string, number>;
  @Prop({ default: 0 }) version: number;
}
export type RatingAggregateDocument = HydratedDocument<RatingAggregate>;
export const RatingAggregateSchema = SchemaFactory.createForClass(RatingAggregate);
