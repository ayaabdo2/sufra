import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsMongoId, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { SECTIONS, Section } from './menu-item.schema';

export class CreateMenuItemDto {
  @ApiProperty({ example: 'koshary-corner' }) @Matches(/^[a-z0-9-]{3,40}$/) restaurantSlug: string;
  @ApiProperty({ example: 'Koshary Bowl (Large)' }) @IsString() @Length(2, 60) name: string;
  @ApiProperty({ example: 'Rice, lentils, pasta, crispy onions, spicy tomato sauce.' }) @IsString() @MaxLength(240) description: string;
  @ApiProperty({ enum: SECTIONS }) @IsIn(SECTIONS as unknown as string[]) section: Section;
  @ApiProperty({ example: 65 }) @IsInt() @Min(0) @Max(5000) price: number;
  @ApiPropertyOptional({ example: '🍲' }) @IsOptional() @IsString() @MaxLength(4) emoji?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() available?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() popular?: boolean;
}
export class UpdateMenuItemDto extends PartialType(CreateMenuItemDto) {}

export class QuoteLineDto {
  @ApiProperty() @IsMongoId() menuItemId: string;
  @ApiProperty({ example: 2 }) @IsInt() @Min(1) @Max(20) qty: number;
}
export class QuoteDto {
  @ApiProperty({ example: 'koshary-corner' }) @IsString() restaurantSlug: string;
  @ApiProperty({ type: [QuoteLineDto] }) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => QuoteLineDto) items: QuoteLineDto[];
}
