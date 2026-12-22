import { createHmac, timingSafeEqual } from 'crypto';

/** Secret shared with teammates' services — used to sign OUR outgoing webhooks. */
export const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET ?? 'dev-webhook-secret-change-me';
/** Secret of the (simulated) payment provider — used to verify INCOMING provider webhooks. */
export const MOCKPAY_SECRET = process.env.MOCKPAY_SECRET ?? 'dev-mockpay-secret-change-me';

/** Stripe-style signature header: "t=<unix>,v1=<hex hmac sha256 of `${t}.${body}`>" */
export function sign(body: string, secret: string, t = Math.floor(Date.now() / 1000)) {
  const v1 = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  return `t=${t},v1=${v1}`;
}

export function verify(header: string, body: string, secret: string, toleranceSec = 300): boolean {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts.t);
  if (!t || !parts.v1 || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  return parts.v1.length === expected.length && timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected));
}
