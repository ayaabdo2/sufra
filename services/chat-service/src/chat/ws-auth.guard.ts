import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';

/** GUARD (custom, WebSocket) — the socket must have joined this ticket's room (access was checked on join). */
@Injectable()
export class WsTicketMemberGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const client = ctx.switchToWs().getClient();
    const data = ctx.switchToWs().getData();
    if (!client.data?.user) throw new WsException('Log in first');
    if (!client.rooms?.has(`ticket:${data?.ticketId}`)) throw new WsException('Join the ticket first');
    return true;
  }
}
