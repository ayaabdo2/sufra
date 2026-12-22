import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsMongoId, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CATEGORIES, Category } from './ticket.schema';

export class CreateTicketDto {
  @ApiPropertyOptional({ description: 'The order this is about (Orders Service, Member 2)' }) @IsOptional() @IsMongoId() orderId?: string;
  @ApiProperty({ enum: CATEGORIES }) @IsIn(CATEGORIES as unknown as string[]) category: Category;
  @ApiProperty({ example: 'My order is 30 minutes late' }) @IsString() @MinLength(5) @MaxLength(120) subject: string;
  @ApiProperty({ example: 'The tracker shows the courier stopped moving.' }) @IsString() @MinLength(2) @MaxLength(1000) message: string;
}

export class RefundDto {
  @ApiProperty({ example: 50, description: 'EGP, credited to the customer wallet' }) @IsInt() @Min(1) @Max(5000) amount: number;
  @ApiProperty({ example: 'Missing drink' }) @IsString() @MaxLength(120) reason: string;
}
