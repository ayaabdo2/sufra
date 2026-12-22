import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { ZONES } from './zones';

/** PIPE (custom) — matches a zone name case-insensitively ("new cairo" -> "New Cairo") and rejects unknown areas. */
@Injectable()
export class ZoneNamePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const z = ZONES.find((x) => x.name.toLowerCase() === String(value ?? '').trim().toLowerCase());
    if (!z) throw new BadRequestException(`Unknown delivery zone "${value}". Zones: ${ZONES.map((x) => x.name).join(', ')}`);
    return z.name;
  }
}
