import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Abdelrahman Gamal' })
  @IsString() @MinLength(2) @MaxLength(60)
  name: string;

  @ApiProperty({ example: 'abdelrahman@example.com' })
  @Transform(({ value }) => String(value).trim().toLowerCase())
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Secret@123', minLength: 6 })
  @IsString() @MinLength(6) @MaxLength(72)
  password: string;

  @ApiPropertyOptional({ example: 'Maadi', description: 'Default delivery area' })
  @IsOptional() @IsString() @MaxLength(60)
  area?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'customer@sufra.app' })
  @Transform(({ value }) => String(value).trim().toLowerCase())
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Customer@123' })
  @IsString()
  password: string;
}
