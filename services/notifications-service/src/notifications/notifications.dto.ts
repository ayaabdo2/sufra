import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { NOTIFICATION_TYPES, NotificationType } from './notification.schema';

/** Sent by other microservices (internal). Either a userId or broadcast=true. */
export class InternalNotificationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() userId?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() broadcast?: boolean;
  @ApiProperty({ enum: NOTIFICATION_TYPES }) @IsIn(NOTIFICATION_TYPES as unknown as string[]) type: NotificationType;
  @ApiProperty({ example: 'Your order is on the way 🛵' }) @IsString() @MaxLength(120) title: string;
  @ApiPropertyOptional({ example: 'Hassan is 6 minutes away' }) @IsOptional() @IsString() @MaxLength(400) body?: string;
  @ApiPropertyOptional({ example: '/track/665f...' }) @IsOptional() @IsString() @MaxLength(200) link?: string;
}

export class AnnouncementDto {
  @ApiProperty({ example: 'Free delivery tonight' }) @IsString() @MaxLength(120) title: string;
  @ApiPropertyOptional({ example: 'All orders above EGP 150 until midnight.' }) @IsOptional() @IsString() @MaxLength(400) body?: string;
  @ApiPropertyOptional({ example: '/offers' }) @IsOptional() @IsString() @MaxLength(200) link?: string;
}
