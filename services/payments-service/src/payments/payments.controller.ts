import { Body, Controller, Get, Header, HttpCode, Param, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { SkipEnvelope } from '../common/decorators/skip-envelope.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { AuthUser, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { IncomingWebhookLogInterceptor } from './incoming-webhook-log.interceptor';
import { LuhnCardPipe } from './luhn-card.pipe';
import { mockPayPage } from './mockpay.page';
import { CreateIntentDto, MockPayDto, ProviderWebhookDto } from './payments.dto';
import { PaymentsService } from './payments.service';
import { ProviderSignatureGuard } from './provider-signature.guard';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('methods')
  methods() {
    return this.payments.methods();
  }

  @Get('stats/public')
  stats() {
    return this.payments.publicStats();
  }

  /** INTERNAL — Orders (M2) and Wallet (M3) create payment intents here. */
  @Post('internal/intents')
  @UseGuards(InternalKeyGuard)
  createIntent(@Body() dto: CreateIntentDto) {
    return this.payments.createIntent(dto);
  }

  /** Hosted checkout page of the simulated provider (HTML, not JSON). */
  @Get('mockpay/checkout/:id')
  @SkipEnvelope()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiExcludeEndpoint()
  async checkout(@Param('id', ParseObjectIdPipe) id: string) {
    const { payment, returnUrl } = await this.payments.checkoutPage(id);
    return mockPayPage(payment as any, returnUrl);
  }

  @Post('mockpay/:id/pay')
  @HttpCode(202)
  mockPay(@Param('id', ParseObjectIdPipe) id: string, @Body(LuhnCardPipe) dto: MockPayDto) {
    // typed as MockPayDto so the global ValidationPipe runs first; LuhnCardPipe adds `last4`
    return this.payments.mockPay(id, dto.outcome, (dto as MockPayDto & { last4: string }).last4);
  }

  /** WEBHOOK receiver — the provider tells us the charge result (signed with MOCKPAY_SECRET). */
  @Post('webhooks/mockpay')
  @HttpCode(200)
  @UseGuards(ProviderSignatureGuard)
  @UseInterceptors(IncomingWebhookLogInterceptor)
  providerWebhook(@Body() evt: ProviderWebhookDto) {
    return this.payments.providerWebhook(evt);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: AuthUser) {
    return this.payments.mine(user.sub);
  }

  @Get('admin/deliveries')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  deliveries() {
    return this.payments.recentDeliveries();
  }

  @Post(':id/redeliver')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  redeliver(@Param('id', ParseObjectIdPipe) id: string) {
    return this.payments.redeliver(id);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  get(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.payments.get(id, user);
  }
}
