import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { CUISINES, Cuisine } from './restaurant.schema';

/** PIPE (custom) — validates the optional ?cuisine= filter (case-insensitive) against the known cuisines. */
@Injectable()
export class ParseCuisinePipe implements PipeTransform<string | undefined, Cuisine | undefined> {
  transform(value: string | undefined): Cuisine | undefined {
    if (!value) return undefined;
    const v = value.trim().toLowerCase() as Cuisine;
    if (!CUISINES.includes(v)) throw new BadRequestException(`Unknown cuisine "${value}". Use one of: ${CUISINES.join(', ')}`);
    return v;
  }
}
