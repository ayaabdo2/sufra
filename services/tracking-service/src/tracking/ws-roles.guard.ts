import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';

/** GUARD (custom, WebSocket) — only couriers, staff and admins can watch the whole fleet. */
@Injectable()
export class WsFleetGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const user = ctx.switchToWs().getClient().data?.user;
    if (!user || !['courier', 'staff', 'admin'].includes(user.role)) throw new WsException('Fleet view is for couriers, staff and admins');
    return true;
  }
}
