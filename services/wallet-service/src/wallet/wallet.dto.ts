import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class TopUpDto {
  @ApiProperty({ example: 500, description: 'EGP, between 50 and 5000' }) @IsNumber() amount: number;
}

export class InternalMoveDto {
  @ApiProperty() @IsString() userId: string;
  @ApiProperty({ example: 120 }) @IsInt() @Min(1) amount: number;
  @ApiProperty({ example: 'order:665f...' }) @IsString() @MaxLength(120) reference: string;
  @ApiProperty({ example: 'Food order #A12' }) @IsString() @MaxLength(120) reason: string;
}

export class PaymentWebhookDto {
  @ApiProperty() @IsIn(['payment.succeeded', 'payment.failed', 'payment.refunded']) type: string;
  @ApiProperty() @IsString() id: string;
  @ApiProperty() @IsObject() data: { paymentId: string; status: string; amount: number; userId: string; purpose: string };
  @ApiProperty() @IsOptional() @IsString() createdAt?: string;
}
