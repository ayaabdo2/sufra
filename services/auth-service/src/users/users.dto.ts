import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class UpdateRoleDto {
  @ApiProperty({ enum: ['customer', 'staff', 'courier', 'admin'] })
  @IsIn(['customer', 'staff', 'courier', 'admin'])
  role: 'customer' | 'staff' | 'courier' | 'admin';
}
