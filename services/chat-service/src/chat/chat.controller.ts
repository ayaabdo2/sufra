import { Body, Controller, ForbiddenException, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { serviceUrl } from '../common/config';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { AuthUser, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { callService } from '../common/http/internal-http';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateRoomDto, SystemMessageDto } from './chat.dto';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';

@ApiTags('chat')
@Controller('chat')
export class ChatController {
  private readonly supportUrl = serviceUrl('SUPPORT_SERVICE_URL', 4601);
  constructor(private readonly chat: ChatService, private readonly gateway: ChatGateway) {}

  /** History for the SSR first paint of the ticket page; access checked with the Support Service. */
  @Get('tickets/:ticketId/messages')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async history(@Param('ticketId', ParseObjectIdPipe) ticketId: string, @CurrentUser() user: AuthUser) {
    const t = await callService<any>(this.supportUrl, `/api/support/internal/tickets/${ticketId}`);
    if (t.userId !== user.sub && !['staff', 'admin'].includes(user.role)) throw new ForbiddenException('Not your ticket');
    return this.chat.history(ticketId);
  }

  /** INTERNAL — Support opens a room: the customer's first message + an instant bot answer. */
  @Post('internal/rooms')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  async createRoom(@Body() dto: CreateRoomDto) {
    await this.chat.add(dto.ticketId, dto.userId, dto.userName, 'customer', dto.message);
    const bot = await this.chat.add(
      dto.ticketId, null, 'Sufra Assistant', 'bot',
      `Hi ${dto.userName.split(' ')[0]}! We got your ticket ${dto.code} (${dto.category}, ${dto.priority} priority). An agent will join this chat within ${dto.slaMinutes} minutes — keep this page open.`,
    );
    this.gateway.broadcast(dto.ticketId, 'message', bot);
    return { ok: true };
  }

  /** INTERNAL — system lines (agent joined, refund issued, resolved) pushed live into the room. */
  @Post('internal/system')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  async system(@Body() dto: SystemMessageDto) {
    const m = await this.chat.add(dto.ticketId, null, 'Sufra', 'system', dto.text);
    this.gateway.broadcast(dto.ticketId, 'message', m);
    return m;
  }
}
