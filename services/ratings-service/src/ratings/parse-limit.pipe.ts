import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** PIPE (custom) — `?limit=` for rankings: integer 1..50, default 10. */
@Injectable()
export class ParseLimitPipe implements PipeTransform<string | undefined, number> {
  transform(value: string | undefined): number {
    if (value === undefined || value === '') return 10;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 50) throw new BadRequestException('limit must be an integer between 1 and 50');
    return n;
  }
}
