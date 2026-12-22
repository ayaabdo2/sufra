import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsMongoId, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class AddItemDto {
  @ApiProperty() @IsMongoId() menuItemId: string;
  @ApiProperty({ example: 1 }) @IsInt() @Min(1) @Max(20) qty: number;
  @ApiPropertyOptional({ description: 'Empty the cart if it holds items from another restaurant' }) @IsOptional() @IsBoolean() replace?: boolean;
}
export class SetQtyDto {
  @ApiProperty({ example: 2, description: '0 removes the line' }) @IsInt() @Min(0) @Max(20) qty: number;
}
export class CouponDto {
  @ApiProperty({ example: 'yalla20' }) @IsString() @MaxLength(20) code: string;
}
