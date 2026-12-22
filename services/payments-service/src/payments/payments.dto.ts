import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsObject, IsOptional, IsString, IsUrl, Max, MaxLength, Min } from 'class-validator';
import { PURPOSES, Purpose } from './payment.schema';

/** Internal: a teammate's service asks us to collect money. */
export class CreateIntentDto {
  @ApiProperty() @IsString() userId: string;
  @ApiProperty({ example: 245 }) @IsInt() @Min(1) @Max(100000) amount: number;
  @ApiProperty({ enum: PURPOSES }) @IsIn(PURPOSES as unknown as string[]) purpose: Purpose;
  @ApiProperty({ example: 'Order K7Q — Koshary Corner' }) @IsString() @MaxLength(200) description: string;
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) referenceIds: string[];
  @ApiProperty({ example: 'https://sufra-orders.onrender.com/api/orders/webhooks/payment' })
  @IsUrl({ require_tld: false, require_protocol: true }) notifyUrl: string;
}

/** Sent by the MockPay hosted checkout page. */
export class MockPayDto {
  @ApiProperty({ example: '4242 4242 4242 4242' }) @IsString() cardNumber: string;
  @ApiProperty({ enum: ['success', 'decline'] }) @IsIn(['success', 'decline']) outcome: 'success' | 'decline';
}

/** Webhook body sent by the (simulated) third-party provider to us. */
export class ProviderWebhookDto {
  @ApiProperty({ example: 'evt_123' }) @IsString() id: string;
  @ApiProperty({ enum: ['charge.succeeded', 'charge.failed'] }) @IsIn(['charge.succeeded', 'charge.failed']) type: string;
  @ApiProperty() @IsObject() data: { paymentId: string; providerTxnId: string; amount: number; cardLast4?: string };
  @ApiPropertyOptional() @IsOptional() @IsString() createdAt?: string;
}
