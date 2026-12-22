import { Body, Controller, Get, HttpCode, Param, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { AuthUser, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { SlaInterceptor } from './sla.interceptor';
import { TidyTicketPipe } from './subject.pipe';
import { CreateTicketDto, RefundDto } from './support.dto';
import { SupportService } from './support.service';
import { TicketAccessGuard } from './ticket-access.guard';

@ApiTags('support')
@Controller('support')
@UseInterceptors(SlaInterceptor)
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get('faq')
  faq() {
    return this.support.faq();
  }

  @Get('stats')
  stats() {
    return this.support.stats();
  }

  @Post('tickets')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: AuthUser, @Body(TidyTicketPipe) dto: CreateTicketDto) {
    return this.support.create(user, dto);
  }

  @Get('tickets/me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: AuthUser) {
    return this.support.mine(user.sub);
  }

  @Get('queue')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('staff', 'admin')
  @ApiQuery({ name: 'status', required: false, enum: ['open', 'in_progress', 'resolved'] })
  queue(@Query('status') status?: string) {
    return this.support.queue(status);
  }

  /** INTERNAL — Chat Service (same owner) checks access and reports the first agent reply. */
  @Get('internal/tickets/:id')
  @UseGuards(InternalKeyGuard)
  internalGet(@Param('id', ParseObjectIdPipe) id: string) {
    return this.support.internalGet(id);
  }

  @Post('internal/tickets/:id/first-response')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  firstResponse(@Param('id', ParseObjectIdPipe) id: string) {
    return this.support.firstResponse(id);
  }

  @Get('tickets/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, TicketAccessGuard)
  get(@Req() req: any) {
    return this.support.toDto(req.ticket);
  }

  @Post('tickets/:id/assign')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, TicketAccessGuard)
  @Roles('staff', 'admin')
  assign(@Req() req: any, @CurrentUser() user: AuthUser) {
    return this.support.assign(req.ticket, user);
  }

  /** Agent refunds the customer's wallet (Wallet Service, Member 3). */
  @Post('tickets/:id/refund')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, TicketAccessGuard)
  @Roles('staff', 'admin')
  refund(@Req() req: any, @Body() dto: RefundDto, @CurrentUser() user: AuthUser) {
    return this.support.refund(req.ticket, dto.amount, dto.reason, user);
  }

  @Post('tickets/:id/resolve')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, TicketAccessGuard)
  resolve(@Req() req: any, @CurrentUser() user: AuthUser) {
    return this.support.resolve(req.ticket, user);
  }
}
