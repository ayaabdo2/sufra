import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const SECTIONS = ['mains', 'sides', 'drinks', 'desserts'] as const;
export type Section = (typeof SECTIONS)[number];

@Schema({ timestamps: true, collection: 'menu_items' })
export class MenuItem {
  @Prop({ required: true, index: true }) restaurantSlug: string;
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) description: string;
  @Prop({ type: String, required: true, enum: SECTIONS }) section: Section;
  @Prop({ required: true, min: 0 }) price: number;
  @Prop({ default: '🍽️' }) emoji: string;
  @Prop({ default: true }) available: boolean;
  @Prop({ default: false }) popular: boolean;
  @Prop({ default: 0 }) ordersCount: number;
}
export type MenuItemDocument = HydratedDocument<MenuItem>;
export const MenuItemSchema = SchemaFactory.createForClass(MenuItem);
