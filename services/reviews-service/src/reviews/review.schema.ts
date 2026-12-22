import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const REVIEW_TAGS = ['hot & fresh', 'generous portion', 'fast delivery', 'well packed', 'great value', 'arrived cold', 'missing item', 'late'] as const;

@Schema({ timestamps: true, collection: 'reviews' })
export class Review {
  /** UNIQUE — one review per delivered order (verified buyer). */
  @Prop({ required: true, unique: true }) orderId: string;
  @Prop({ required: true }) orderCode: string;
  @Prop({ required: true, index: true }) restaurantSlug: string;
  @Prop({ required: true }) restaurantName: string;
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ required: true }) userName: string;
  @Prop({ required: true, min: 1, max: 5 }) stars: number;
  @Prop({ required: true, min: 1, max: 5 }) food: number;
  @Prop({ required: true, min: 1, max: 5 }) delivery: number;
  @Prop({ default: '' }) comment: string;
  @Prop({ type: [String], default: [] }) tags: string[];
  @Prop({ type: [String], default: [] }) helpful: string[];
  @Prop({ default: false }) hidden: boolean;
  @Prop({ type: Object, default: null }) reply: { text: string; by: string; at: Date } | null;
}
export type ReviewDocument = HydratedDocument<Review>;
export const ReviewSchema = SchemaFactory.createForClass(Review);
ReviewSchema.index({ restaurantSlug: 1, createdAt: -1 });

/** Per-restaurant feed version: +1 on every new review / reply / helpful vote -> ETag for short polling. */
@Schema({ collection: 'feed_versions' })
export class FeedVersion {
  @Prop({ required: true, unique: true }) restaurantSlug: string;
  @Prop({ default: 0 }) version: number;
}
export type FeedVersionDocument = HydratedDocument<FeedVersion>;
export const FeedVersionSchema = SchemaFactory.createForClass(FeedVersion);
