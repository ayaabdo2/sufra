import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsString, Max, Min, ValidateNested } from 'class-validator';

export class PointDto {
  @ApiProperty() @IsNumber() @Min(0) @Max(100) x: number;
  @ApiProperty() @IsNumber() @Min(0) @Max(100) y: number;
}

/** From the Orders Service (Member 2) when the kitchen marks an order "ready". */
export class CreateJobDto {
  @ApiProperty() @IsString() orderId: string;
  @ApiProperty({ example: 'K7QX' }) @IsString() orderCode: string;
  @ApiProperty() @IsString() userId: string;
  @ApiProperty() @IsString() customerName: string;
  @ApiProperty() @IsString() restaurantSlug: string;
  @ApiProperty() @IsString() restaurantName: string;
  @ApiProperty({ type: PointDto }) @ValidateNested() @Type(() => PointDto) pickup: PointDto;
  @ApiProperty({ type: PointDto }) @ValidateNested() @Type(() => PointDto) dropoff: PointDto;
  @ApiProperty({ example: 'Maadi' }) @IsString() area: string;
}

/** From the Tracking Service (same owner) when the courier reaches a stop. */
export class ArrivedDto {
  @ApiProperty({ enum: ['pickup', 'dropoff'] }) @IsIn(['pickup', 'dropoff']) stop: 'pickup' | 'dropoff';
  @ApiProperty({ type: PointDto }) @ValidateNested() @Type(() => PointDto) position: PointDto;
}

export class CourierStatusDto {
  @ApiProperty({ enum: ['available', 'offline'] }) @IsIn(['available', 'offline']) status: 'available' | 'offline';
}
