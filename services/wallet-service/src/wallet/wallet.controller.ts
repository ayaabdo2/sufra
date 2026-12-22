import { Body, Controller, Get, HttpCode, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { AuthUser, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AmountLimitPipe } from './amount-limit.pipe';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { InternalMoveDto, PaymentWebhookDto, TopUpDto } from './wallet.dto';
import { WalletService } from './wallet.service';
import { WebhookSignatureGuard } from './webhook-signature.guard';

@ApiTags('wallets')
@Controller('wallets')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return this.wallet.getOrCreate(user.sub);
  }

  @Get('me/transactions')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  transactions(@CurrentUser() user: AuthUser) {
    return this.wallet.transactions(user.sub);
  }

  @Post('topup')
  @ApiBearerAuth()
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(IdempotencyInterceptor)
  topUp(@CurrentUser() user: AuthUser, @Body(AmountLimitPipe) dto: TopUpDto) {
    return this.wallet.topUp(user.sub, dto.amount);
  }

  /** WEBHOOK receiver — Payments Service confirms a top-up. */
  @Post('webhooks/payment')
  @HttpCode(200)
  @UseGuards(WebhookSignatureGuard)
  webhook(@Body() evt: PaymentWebhookDto) {
    return this.wallet.handlePaymentWebhook(evt);
  }

  /** INTERNAL — Orders Service (Member 2) pays for food with the wallet. */
  @Post('internal/debit')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  debit(@Body() dto: InternalMoveDto) {
    return this.wallet.debit(dto.userId, dto.amount, dto.reference, dto.reason);
  }

  /** INTERNAL — Orders Service refunds a cancelled order. */
  @Post('internal/refund')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  refund(@Body() dto: InternalMoveDto) {
    return this.wallet.refund(dto.userId, dto.amount, dto.reference, dto.reason);
  }
}
