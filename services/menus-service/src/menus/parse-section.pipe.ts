import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { SECTIONS, Section } from './menu-item.schema';

/** PIPE (custom) — validates the optional ?section= filter (mains, sides, drinks, desserts). */
@Injectable()
export class ParseSectionPipe implements PipeTransform<string | undefined, Section | undefined> {
  transform(value: string | undefined): Section | undefined {
    if (!value) return undefined;
    const v = value.toLowerCase() as Section;
    if (!SECTIONS.includes(v)) throw new BadRequestException(`Unknown section "${value}". Use one of: ${SECTIONS.join(', ')}`);
    return v;
  }
}
