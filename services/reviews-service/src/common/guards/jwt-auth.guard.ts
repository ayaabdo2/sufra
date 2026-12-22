import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { config } from '../config';

export type Role = 'customer' | 'staff' | 'courier' | 'admin';

export interface AuthUser {
  sub: string;
  email: string;
  name: string;
  role: Role;
}

/** Verifies a JWT issued by the shared Auth Service (same JWT_SECRET across the system). */
export function verifyToken(token: string): AuthUser {
  return jwt.verify(token, config.jwtSecret) as AuthUser;
}

/**
 * GUARD — protects routes that need a logged-in user.
 * Accepts `Authorization: Bearer <jwt>` or `?token=<jwt>` (EventSource / SSE cannot send headers).
 * On success the decoded user is attached to `request.user`.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const header: string | undefined = req.headers['authorization'];
    const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.query?.token as string | undefined);
    if (!token) throw new UnauthorizedException('Missing access token');
    try {
      req.user = verifyToken(token);
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
