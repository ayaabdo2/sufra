import { Injectable, PipeTransform } from '@nestjs/common';
import { StartTripDto } from './tracking.dto';

const clamp = (p: { x: number; y: number }) => ({ x: Math.round(Math.min(100, Math.max(0, p.x))), y: Math.round(Math.min(100, Math.max(0, p.y))) });

/** PIPE (custom) — snaps every coordinate of a new trip onto the 0-100 city grid (whole streets). */
@Injectable()
export class ClampPointsPipe implements PipeTransform<StartTripDto, StartTripDto> {
  transform(dto: StartTripDto): StartTripDto {
    return { ...dto, from: clamp(dto.from), pickup: clamp(dto.pickup), dropoff: clamp(dto.dropoff) };
  }
}
