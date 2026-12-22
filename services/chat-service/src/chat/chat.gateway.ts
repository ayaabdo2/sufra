import { Logger, UseGuards, UseInterceptors } from '@nestjs/common';
import { ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway, WebSocketServer, WsException } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { serviceUrl } from '../common/config';
import { verifyToken } from '../common/guards/jwt-auth.guard';
import { callService, notifyService } from '../common/http/internal-http';
import { JoinTicketDto, SendDto } from './chat.dto';
import { ChatService } from './chat.service';
import { SanitizeMessagePipe } from './sanitize.pipe';
import { WsTicketMemberGuard } from './ws-auth.guard';
import { WsRateLimitInterceptor } from './ws-rate-limit.interceptor';

const room = (id: string) => `ticket:${id}`;

/**
 * REAL-TIME (WebSockets via socket.io) — path /ws/support
 * client -> server: join_ticket, send, typing, seen
 * server -> client: message, typing, seen, presence, exception
 */
@WebSocketGateway({ path: '/ws/support', cors: { origin: true, credentials: true } })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(ChatGateway.name);
  private readonly supportUrl = serviceUrl('SUPPORT_SERVICE_URL', 4601);
  @WebSocketServer() server: Server;

  constructor(private readonly chat: ChatService) {}

  handleConnection(client: Socket) {
    const token = (client.handshake.auth?.token as string) || (client.handshake.query?.token as string);
    try {
      client.data.user = verifyToken(token);
    } catch {
      client.emit('exception', { status: 'error', message: 'Log in to use support chat' });
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    for (const t of client.data.tickets ?? []) void this.presence(t);
  }

  /** Join a ticket room — allowed for the ticket owner and for agents (checked with the Support Service). */
  @SubscribeMessage('join_ticket')
  async join(@ConnectedSocket() client: Socket, @MessageBody() dto: JoinTicketDto) {
    const user = client.data.user;
    const ticket = await callService<any>(this.supportUrl, `/api/support/internal/tickets/${dto.ticketId}`).catch(() => null);
    if (!ticket) throw new WsException('Ticket not found');
    const isAgent = ['staff', 'admin'].includes(user.role);
    if (ticket.userId !== user.sub && !isAgent) throw new WsException('Not your ticket');
    client.data.isAgent = isAgent;
    await client.join(room(dto.ticketId));
    client.data.tickets = [...new Set([...(client.data.tickets ?? []), dto.ticketId])];
    await this.presence(dto.ticketId);
    return { ok: true, ticket, history: await this.chat.history(dto.ticketId), role: isAgent ? 'agent' : 'customer' };
  }

  @SubscribeMessage('send')
  @UseGuards(WsTicketMemberGuard)
  @UseInterceptors(WsRateLimitInterceptor)
  async send(@ConnectedSocket() client: Socket, @MessageBody(SanitizeMessagePipe) dto: SendDto) {
    const user = client.data.user;
    const role = client.data.isAgent ? 'agent' : 'customer';
    const firstAgentReply = role === 'agent' && !(await this.chat.agentHasReplied(dto.ticketId));
    const msg = await this.chat.add(dto.ticketId, user.sub, user.name, role, dto.text);
    this.server.to(room(dto.ticketId)).emit('message', msg);
    if (firstAgentReply) notifyService(this.supportUrl, `/api/support/internal/tickets/${dto.ticketId}/first-response`, {});
    return { ok: true, id: msg.id };
  }

  @SubscribeMessage('typing')
  @UseGuards(WsTicketMemberGuard)
  typing(@ConnectedSocket() client: Socket, @MessageBody() dto: JoinTicketDto) {
    client.to(room(dto.ticketId)).emit('typing', { name: client.data.user.name, role: client.data.isAgent ? 'agent' : 'customer' });
  }

  /** Read receipts: "Seen" under the last message on the other side. */
  @SubscribeMessage('seen')
  @UseGuards(WsTicketMemberGuard)
  async seen(@ConnectedSocket() client: Socket, @MessageBody() dto: JoinTicketDto) {
    const n = await this.chat.markSeen(dto.ticketId, client.data.user.sub);
    if (n) client.to(room(dto.ticketId)).emit('seen', { by: client.data.user.name, role: client.data.isAgent ? 'agent' : 'customer', at: new Date().toISOString() });
    return { ok: true };
  }

  broadcast(ticketId: string, event: string, payload: unknown) {
    this.server?.to(room(ticketId)).emit(event, payload);
  }

  private async presence(ticketId: string) {
    const sockets = await this.server.in(room(ticketId)).fetchSockets();
    this.server.to(room(ticketId)).emit('presence', {
      customerOnline: sockets.some((s) => !s.data.isAgent),
      agentOnline: sockets.some((s) => s.data.isAgent),
    });
  }
}
