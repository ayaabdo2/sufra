import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsMongoId, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

export class PointDto {
  @ApiProperty() @IsNumber() x: number;
  @ApiProperty() @IsNumber() y: number;
}

/** INTERNAL — from the Delivery Service when a courier is assigned. */
export class StartTripDto {
  @ApiProperty() @IsString() orderId: string;
  @ApiProperty() @IsString() jobId: string;
  @ApiProperty() @IsString() userId: string;
  @ApiProperty() @IsString() courierId: string;
  @ApiProperty() @IsString() courierName: string;
  @ApiProperty({ example: 'motorbike' }) @IsString() vehicle: string;
  @ApiProperty() @IsOptional() @IsString() color?: string;
  @ApiProperty({ type: PointDto }) @ValidateNested() @Type(() => PointDto) from: PointDto;
  @ApiProperty({ type: PointDto }) @ValidateNested() @Type(() => PointDto) pickup: PointDto;
  @ApiProperty({ type: PointDto }) @ValidateNested() @Type(() => PointDto) dropoff: PointDto;
}

/** WebSocket payload */
export class TrackOrderDto {
  @IsMongoId() orderId: string;
}
