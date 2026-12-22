import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { MOCKPAY_SECRET, verify } from './signing';

/**
 * GUARD (custom) — only the payment provider may call our incoming webhook.
 * Verifies `x-mockpay-signature` (HMAC-SHA256 over the raw body + timestamp, 5-minute replay window).
 */
@Injectable()
export class ProviderSignatureGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const raw: string = (req.rawBody as Buffer | undefined)?.toString('utf8') ?? JSON.stringify(req.body);
    if (!verify(String(req.headers['x-mockpay-signature'] ?? ''), raw, MOCKPAY_SECRET)) {
      throw new UnauthorizedException('Invalid provider signature');
    }
    return true;
  }
}
