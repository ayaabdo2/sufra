import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';

/**
 * GUARD (custom) — verifies webhooks coming from the Payments Service (same owner, Member 3).
 * Header format (Stripe-style):  x-sufra-signature: t=<unix seconds>,v1=<hex HMAC-SHA256>
 * signed payload = `${t}.${rawBody}` with the shared WEBHOOK_SECRET.
 * Rejects bad signatures and anything older than 5 minutes (replay protection).
 */
@Injectable()
export class WebhookSignatureGuard implements CanActivate {
  private readonly secret = process.env.WEBHOOK_SECRET ?? 'dev-webhook-secret-change-me';

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const header = String(req.headers['x-sufra-signature'] ?? '');
    const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
    const t = Number(parts.t);
    const v1 = parts.v1 ?? '';
    if (!t || !v1) throw new UnauthorizedException('Missing webhook signature');
    if (Math.abs(Date.now() / 1000 - t) > 300) throw new UnauthorizedException('Webhook timestamp too old (possible replay)');

    const raw: Buffer = req.rawBody ?? Buffer.from(JSON.stringify(req.body));
    const expected = createHmac('sha256', this.secret).update(`${t}.${raw.toString('utf8')}`).digest('hex');
    const ok = v1.length === expected.length && timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
    if (!ok) throw new UnauthorizedException('Invalid webhook signature');
    return true;
  }
}
