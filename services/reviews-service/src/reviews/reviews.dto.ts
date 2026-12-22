import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsMongoId, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { REVIEW_TAGS } from './review.schema';

export class CreateReviewDto {
  @ApiProperty({ description: 'A delivered order of yours (Orders Service, Member 2)' }) @IsMongoId() orderId: string;
  @ApiProperty({ example: 5 }) @IsInt() @Min(1) @Max(5) stars: number;
  @ApiProperty({ example: 5 }) @IsInt() @Min(1) @Max(5) food: number;
  @ApiProperty({ example: 4 }) @IsInt() @Min(1) @Max(5) delivery: number;
  @ApiPropertyOptional({ example: 'Hot, generous and the crispy onions were perfect.' }) @IsOptional() @IsString() @MaxLength(500) comment?: string;
  @ApiPropertyOptional({ enum: REVIEW_TAGS, isArray: true }) @IsOptional() @IsArray() @ArrayMaxSize(4) @IsIn(REVIEW_TAGS as unknown as string[], { each: true }) tags?: string[];
}

export class ReplyDto {
  @ApiProperty({ example: 'Thank you! See you again soon.' }) @IsString() @MinLength(2) @MaxLength(300) text: string;
}
