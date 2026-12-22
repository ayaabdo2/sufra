import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { MockPayDto } from './payments.dto';

/**
 * PIPE (custom) — card number sanity check with the Luhn (mod 10) algorithm,
 * the same checksum real payment forms use. Strips spaces/dashes and keeps only the last 4 digits downstream.
 */
@Injectable()
export class LuhnCardPipe implements PipeTransform<MockPayDto, MockPayDto & { last4: string }> {
  transform(dto: MockPayDto) {
    const digits = dto.cardNumber.replace(/[\s-]/g, '');
    if (!/^\d{12,19}$/.test(digits)) throw new BadRequestException('Card number must be 12-19 digits');
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      let d = Number(digits[digits.length - 1 - i]);
      if (i % 2 === 1) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
    }
    if (sum % 10 !== 0) throw new BadRequestException('Invalid card number (failed Luhn check) — try 4242 4242 4242 4242');
    return { ...dto, cardNumber: `**** ${digits.slice(-4)}`, last4: digits.slice(-4) };
  }
}
