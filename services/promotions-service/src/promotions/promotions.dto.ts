import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsHexColor, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PromoType } from './promotion.schema';

export class CreatePromotionDto {
  @ApiProperty({ example: 'IFTAR25' }) @Matches(/^[A-Za-z0-9]{3,20}$/) code: string;
  @ApiProperty({ example: '25% off tonight' }) @IsString() @MaxLength(60) title: string;
  @ApiProperty({ example: 'On every order above EGP 120, max EGP 75 off.' }) @IsString() @MaxLength(200) description: string;
  @ApiProperty({ enum: ['percent', 'fixed', 'free_delivery'] }) @IsIn(['percent', 'fixed', 'free_delivery']) type: PromoType;
  @ApiPropertyOptional({ example: 25 }) @IsOptional() @IsNumber() @Min(0) @Max(1000) value?: number;
  @ApiPropertyOptional({ example: 120 }) @IsOptional() @IsInt() @Min(0) minOrder?: number;
  @ApiPropertyOptional({ example: 75 }) @IsOptional() @IsInt() @Min(1) maxDiscount?: number;
  @ApiPropertyOptional({ example: 'koshary-corner' }) @IsOptional() @IsString() restaurantSlug?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
  @ApiPropertyOptional({ example: 500 }) @IsOptional() @IsInt() @Min(1) usageLimit?: number;
  @ApiPropertyOptional({ example: '🌙' }) @IsOptional() @IsString() @MaxLength(4) emoji?: string;
  @ApiPropertyOptional({ example: '#7c3aed' }) @IsOptional() @IsHexColor() color?: string;
  @ApiPropertyOptional({ description: 'Notify every customer now (SSE)', default: true }) @IsOptional() @IsBoolean() announce?: boolean;
}

export class ValidateDto {
  @ApiProperty() @IsString() code: string;
  @ApiProperty() @IsString() userId: string;
  @ApiProperty({ example: 180 }) @IsNumber() subtotal: number;
  @ApiProperty({ example: 15 }) @IsNumber() deliveryFee: number;
  @ApiProperty({ example: 'koshary-corner' }) @IsString() restaurantSlug: string;
}

export class RedeemDto {
  @ApiProperty() @IsString() code: string;
  @ApiProperty() @IsString() userId: string;
  @ApiProperty() @IsString() orderId: string;
  @ApiProperty() @IsNumber() discount: number;
}
