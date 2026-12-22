import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsMongoId, IsString, MaxLength, MinLength } from 'class-validator';

/** WebSocket payloads */
export class JoinTicketDto {
  @IsMongoId() ticketId: string;
}
export class SendDto {
  @IsMongoId() ticketId: string;
  @IsString() @MinLength(1) @MaxLength(1000) text: string;
}

/** INTERNAL REST payloads (from the Support Service, same owner) */
export class CreateRoomDto {
  @ApiProperty() @IsString() ticketId: string;
  @ApiProperty() @IsString() code: string;
  @ApiProperty() @IsString() userId: string;
  @ApiProperty() @IsString() userName: string;
  @ApiProperty() @IsString() message: string;
  @ApiProperty() @IsString() priority: string;
  @ApiProperty() @IsString() category: string;
  @ApiProperty() @IsInt() slaMinutes: number;
}
export class SystemMessageDto {
  @ApiProperty() @IsString() ticketId: string;
  @ApiProperty() @IsString() @MaxLength(500) text: string;
}
