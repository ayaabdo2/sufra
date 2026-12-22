import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ required: true, unique: true, lowercase: true, trim: true }) email: string;
  @Prop({ required: true, select: false }) passwordHash: string;
  @Prop({ type: String, enum: ['customer', 'staff', 'courier', 'admin'], default: 'customer' }) role: 'customer' | 'staff' | 'courier' | 'admin';
  @Prop() area?: string; // default delivery area
  @Prop({ default: '#e5372a' }) avatarColor: string;
  @Prop() lastLoginAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
