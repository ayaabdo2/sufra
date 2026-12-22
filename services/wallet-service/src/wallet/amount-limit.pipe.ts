import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { TopUpDto } from './wallet.dto';

export const MIN_TOPUP = 50;
export const MAX_TOPUP = 5000;

/**
 * PIPE (custom) — business rule for top-ups: whole pounds only, between EGP 50 and EGP 5,000.
 * Rounds 99.6 -> 100 and rejects anything outside the allowed range.
 */
@Injectable()
export class AmountLimitPipe implements PipeTransform<TopUpDto, TopUpDto> {
  transform(dto: TopUpDto): TopUpDto {
    const amount = Math.round(dto.amount);
    if (!Number.isFinite(amount) || amount < MIN_TOPUP || amount > MAX_TOPUP) {
      throw new BadRequestException(`Top-up must be between EGP ${MIN_TOPUP} and EGP ${MAX_TOPUP}`);
    }
    return { amount };
  }
}
