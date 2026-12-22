import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** PIPE (custom) — normalises a coupon code from the URL or body: "yalla20 " -> "YALLA20". */
@Injectable()
export class CouponCodePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const code = String(value ?? '').replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new BadRequestException(`"${value}" is not a valid coupon code`);
    return code;
  }
}
