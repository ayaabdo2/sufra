import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { AuthUser, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { LongPollInterceptor } from './long-poll.interceptor';
import { OrderAccessGuard } from './order-access.guard';
import { CheckoutDto, DeliveryStatusDto, KitchenStatusDto, PaymentWebhookDto } from './orders.dto';
import { OrdersService } from './orders.service';
import { ParseVersionPipe } from './parse-version.pipe';
import { WebhookSignatureGuard } from './webhook-signature.guard';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from './order.schema';
import { NotFoundException } from '@nestjs/common';

const onAbort = (req: any) => (cb: () => void) => req.on('close', cb);

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService, @InjectModel(Order.name) private readonly model: Model<OrderDocument>) {}

  /** Checkout the current cart (wallet = instant, card = MockPay + webhook). */
  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  checkout(@CurrentUser() user: AuthUser, @Body() dto: CheckoutDto) {
    return this.orders.checkout(user, dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: AuthUser) {
    return this.orders.mine(user.sub);
  }

  @Get('stats/popular')
  popular() {
    return this.orders.popular();
  }

  @Get('stats/long-poll')
  stats() {
    return this.orders.stats();
  }

  @Get('kitchen/queue')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('staff', 'admin')
  @ApiQuery({ name: 'restaurant', required: false, example: 'koshary-corner' })
  queue(@Query('restaurant') restaurant?: string) {
    return this.orders.queue(restaurant || undefined);
  }

  /** LONG POLL — kitchen board waits for any new/changed order. */
  @Get('kitchen/wait')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('staff', 'admin')
  @UseInterceptors(LongPollInterceptor)
  @ApiQuery({ name: 'since', required: false, example: 3 })
  kitchenWait(@Query('since', ParseVersionPipe) since: number, @Query('restaurant') restaurant: string | undefined, @Req() req: any) {
    return this.orders.waitForBoard(since, restaurant || undefined, onAbort(req));
  }

  /** WEBHOOK receiver — Payments Service (Member 3) confirms card payments (HMAC signed). */
  @Post('webhooks/payment')
  @HttpCode(200)
  @UseGuards(WebhookSignatureGuard)
  webhook(@Body() evt: PaymentWebhookDto) {
    return this.orders.paymentWebhook(evt);
  }

  /** INTERNAL — Reviews (M5), Support (M6) and Tracking (M4) read an order. */
  @Get('internal/:id')
  @UseGuards(InternalKeyGuard)
  async internalGet(@Param('id', ParseObjectIdPipe) id: string) {
    const o = await this.model.findById(id);
    if (!o) throw new NotFoundException('Order not found');
    return this.orders.toDto(o);
  }

  /** INTERNAL — Delivery Service (Member 4) reports picked_up / delivered. */
  @Post('internal/:id/delivery-status')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  async deliveryStatus(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: DeliveryStatusDto) {
    const o = await this.model.findById(id);
    if (!o) throw new NotFoundException('Order not found');
    return this.orders.deliveryUpdate(o, dto.status, dto.courier);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, OrderAccessGuard)
  get(@Req() req: any) {
    return this.orders.toDto(req.order);
  }

  /** LONG POLL — order tracker: GET /api/orders/:id/wait?version=3 (held up to 25 s). */
  @Get(':id/wait')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, OrderAccessGuard)
  @UseInterceptors(LongPollInterceptor)
  @ApiQuery({ name: 'version', required: false, example: 1 })
  wait(@Req() req: any, @Query('version', ParseVersionPipe) version: number) {
    return this.orders.waitForOrder(req.order, version, onAbort(req));
  }

  @Patch(':id/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, OrderAccessGuard)
  @Roles('staff', 'admin')
  kitchen(@Req() req: any, @Body() dto: KitchenStatusDto, @CurrentUser() user: AuthUser) {
    return this.orders.kitchenUpdate(req.order, dto.status, user);
  }

  @Post(':id/cancel')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, OrderAccessGuard)
  cancel(@Req() req: any, @CurrentUser() user: AuthUser) {
    return this.orders.cancelByCustomer(req.order, user);
  }
}
