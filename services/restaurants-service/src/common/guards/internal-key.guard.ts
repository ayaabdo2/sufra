import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { config } from '../config';

/**
 * GUARD — service-to-service calls only.
 * Internal endpoints (called by teammates' services) require the shared `x-internal-key` header,
 * so a browser user can never call them directly through the gateway.
 */
@Injectable()
export class InternalKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const provided = String(context.switchToHttp().getRequest().headers['x-internal-key'] ?? '');
    const expected = config.internalKey;
    const ok = provided.length === expected.length && timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
    if (!ok) throw new UnauthorizedException('Internal endpoint: invalid x-internal-key');
    return true;
  }
}
