import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsHexColor, IsIn, IsInt, IsNumber, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { CUISINES, Cuisine, RestaurantStatus, STATUSES } from './restaurant.schema';

export class PointDto {
  @ApiProperty({ example: 30 }) @IsNumber() @Min(0) @Max(100) x: number;
  @ApiProperty({ example: 40 }) @IsNumber() @Min(0) @Max(100) y: number;
}

export class CreateRestaurantDto {
  @ApiProperty({ example: 'tahrir-tabbouleh' }) @Matches(/^[a-z0-9-]{3,40}$/) slug: string;
  @ApiProperty({ example: 'Tahrir Tabbouleh' }) @IsString() @Length(2, 60) name: string;
  @ApiProperty({ example: 'Levantine salads and wraps' }) @IsString() @MaxLength(120) tagline: string;
  @ApiProperty({ enum: CUISINES }) @IsIn(CUISINES as unknown as string[]) cuisine: Cuisine;
  @ApiProperty({ example: 'Downtown' }) @IsString() area: string;
  @ApiProperty({ example: '12 Talaat Harb St.' }) @IsString() address: string;
  @ApiProperty({ type: PointDto }) @ValidateNested() @Type(() => PointDto) location: PointDto;
  @ApiPropertyOptional({ example: '🥗' }) @IsOptional() @IsString() @MaxLength(4) emoji?: string;
  @ApiPropertyOptional({ example: '#2f6b3a' }) @IsOptional() @IsHexColor() color?: string;
  @ApiPropertyOptional({ example: 15 }) @IsOptional() @IsInt() @Min(1) @Max(90) basePrepMinutes?: number;
  @ApiPropertyOptional({ example: 15 }) @IsOptional() @IsInt() @Min(0) deliveryFee?: number;
  @ApiPropertyOptional({ example: 60 }) @IsOptional() @IsInt() @Min(0) minOrder?: number;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
}
export class UpdateRestaurantDto extends PartialType(CreateRestaurantDto) {}

export class SetStatusDto {
  @ApiProperty({ enum: [...STATUSES, 'auto'], description: '"auto" lets the kitchen load decide (busy at 4+ active orders)' })
  @IsIn([...STATUSES, 'auto'])
  status: RestaurantStatus | 'auto';
}

export class LoadDto {
  @ApiProperty({ example: 'koshary-corner' }) @IsString() slug: string;
  @ApiProperty({ example: 1, description: '+1 when an order is accepted into the kitchen, -1 when it leaves' }) @IsInt() @Min(-50) @Max(50) delta: number;
}

export class RatingDto {
  @ApiProperty() @IsString() slug: string;
  @ApiProperty({ example: 4.6 }) @IsNumber() @Min(0) @Max(5) average: number;
  @ApiProperty({ example: 128 }) @IsInt() @Min(0) count: number;
}
