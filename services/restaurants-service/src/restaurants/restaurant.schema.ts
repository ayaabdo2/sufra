import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const CUISINES = ['egyptian', 'grill', 'pizza', 'burgers', 'seafood', 'desserts', 'asian', 'healthy'] as const;
export type Cuisine = (typeof CUISINES)[number];
export const STATUSES = ['open', 'busy', 'closed'] as const;
export type RestaurantStatus = (typeof STATUSES)[number];

@Schema({ timestamps: true, collection: 'restaurants' })
export class Restaurant {
  /** The slug is the restaurant key used by every other service (menus, carts, orders, reviews...). */
  @Prop({ required: true, unique: true }) slug: string;
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) tagline: string;
  @Prop({ type: String, required: true, enum: CUISINES }) cuisine: Cuisine;
  @Prop({ required: true }) area: string;
  @Prop({ required: true }) address: string;
  /** Position on the city map grid (0-100) used by the delivery & tracking services. */
  @Prop({ type: Object, required: true }) location: { x: number; y: number };
  @Prop({ default: '🍽️' }) emoji: string;
  @Prop({ default: '#e5372a' }) color: string;
  @Prop({ type: String, enum: STATUSES, default: 'open' }) status: RestaurantStatus;
  /** true = status set by staff; false = automatic (busy when the kitchen is loaded) */
  @Prop({ default: false }) manualStatus: boolean;
  @Prop({ default: 15 }) basePrepMinutes: number;
  @Prop({ default: 0 }) activeOrders: number;
  @Prop({ default: 15 }) deliveryFee: number;
  @Prop({ default: 50 }) minOrder: number;
  @Prop({ type: Object, default: { average: 0, count: 0 } }) rating: { average: number; count: number };
  @Prop({ type: [String], default: [] }) tags: string[];
}
export type RestaurantDocument = HydratedDocument<Restaurant>;
export const RestaurantSchema = SchemaFactory.createForClass(Restaurant);
