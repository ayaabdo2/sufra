import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { CouponDto } from './carts.dto';

/** PIPE (custom) — normalises a coupon code: trims, upper-cases, only letters and digits ("yalla 20" -> "YALLA20"). */
@Injectable()
export class CouponCodePipe implements PipeTransform<CouponDto, CouponDto> {
  transform(dto: CouponDto): CouponDto {
    const code = dto.code.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new BadRequestException('A coupon code has 3-20 letters or digits');
    return { code };
  }
}
