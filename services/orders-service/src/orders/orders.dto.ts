import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class CheckoutDto {
  @ApiProperty({ enum: ['wallet', 'card'] }) @IsIn(['wallet', 'card']) paymentMethod: 'wallet' | 'card';
  @ApiProperty({ example: 'Maadi', description: 'Delivery zone (see GET /api/delivery/zones)' }) @IsString() @MaxLength(40) area: string;
  @ApiProperty({ example: '14 Road 9, 3rd floor' }) @IsString() @MaxLength(120) address: string;
  @ApiPropertyOptional({ example: 'No onions please' }) @IsOptional() @IsString() @MaxLength(200) notes?: string;
}

export class KitchenStatusDto {
  @ApiProperty({ enum: ['accepted', 'rejected', 'preparing', 'ready'] }) @IsIn(['accepted', 'rejected', 'preparing', 'ready']) status: 'accepted' | 'rejected' | 'preparing' | 'ready';
}

/** From the Delivery Service (Member 4). */
export class DeliveryStatusDto {
  @ApiProperty({ enum: ['picked_up', 'delivered'] }) @IsIn(['picked_up', 'delivered']) status: 'picked_up' | 'delivered';
  @ApiPropertyOptional() @IsOptional() @IsObject() courier?: { id: string; name: string; vehicle: string };
}

export class PaymentWebhookDto {
  @ApiProperty() @IsIn(['payment.succeeded', 'payment.failed', 'payment.refunded']) type: string;
  @ApiProperty() @IsString() id: string;
  @ApiProperty() @IsObject() data: { paymentId: string; status: string; referenceIds: string[]; amount: number; userId: string };
  @ApiPropertyOptional() @IsOptional() @IsString() createdAt?: string;
}
