import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** PIPE (custom) — the `?version=` / `?since=` of a long-poll request: a non-negative integer, default 0. */
@Injectable()
export class ParseVersionPipe implements PipeTransform<string | undefined, number> {
  transform(value: string | undefined): number {
    if (value === undefined || value === '') return 0;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0) throw new BadRequestException('version must be a non-negative integer');
    return n;
  }
}
