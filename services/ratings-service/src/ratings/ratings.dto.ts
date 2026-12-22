import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Max, Min } from 'class-validator';

export class AddRatingDto {
  @ApiProperty({ example: 'koshary-corner' }) @IsString() restaurantSlug: string;
  @ApiProperty({ example: 'Koshary Corner' }) @IsString() restaurantName: string;
  @ApiProperty({ example: 5 }) @IsInt() @Min(1) @Max(5) stars: number;
  @ApiProperty({ example: 5 }) @IsInt() @Min(1) @Max(5) food: number;
  @ApiProperty({ example: 4 }) @IsInt() @Min(1) @Max(5) delivery: number;
}
