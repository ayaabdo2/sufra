import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ _id: false })
export class CartLine {
  @Prop({ required: true }) menuItemId: string;
  @Prop({ required: true }) name: string;
  @Prop() emoji: string;
  @Prop({ required: true }) price: number; // snapshot for display; re-quoted at checkout
  @Prop({ required: true, min: 1, max: 20 }) qty: number;
}

@Schema({ timestamps: true, collection: 'carts' })
export class Cart {
  @Prop({ required: true, unique: true }) userId: string;
  @Prop({ type: String, default: null }) restaurantSlug: string | null;
  @Prop({ type: String, default: null }) restaurantName: string | null;
  @Prop({ type: [SchemaFactory.createForClass(CartLine)], default: [] }) items: CartLine[];
  @Prop({ type: String, default: null }) couponCode: string | null;
}
export type CartDocument = HydratedDocument<Cart>;
export const CartSchema = SchemaFactory.createForClass(Cart);
