import { Body, Controller, Delete, Get, Param, Patch, Post, Put, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { AuthUser, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CartCountInterceptor } from './cart-count.interceptor';
import { AddItemDto, CouponDto, SetQtyDto } from './carts.dto';
import { CartsService } from './carts.service';
import { CouponCodePipe } from './coupon-code.pipe';

@ApiTags('carts')
@Controller('carts')
export class CartsController {
  constructor(private readonly carts: CartsService) {}

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(CartCountInterceptor)
  me(@CurrentUser() u: AuthUser) {
    return this.carts.summary(u.sub);
  }

  @Post('me/items')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(CartCountInterceptor)
  add(@CurrentUser() u: AuthUser, @Body() dto: AddItemDto) {
    return this.carts.add(u.sub, dto);
  }

  @Patch('me/items/:menuItemId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(CartCountInterceptor)
  setQty(@CurrentUser() u: AuthUser, @Param('menuItemId', ParseObjectIdPipe) id: string, @Body() dto: SetQtyDto) {
    return this.carts.setQty(u.sub, id, dto.qty);
  }

  @Put('me/coupon')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(CartCountInterceptor)
  coupon(@CurrentUser() u: AuthUser, @Body(CouponCodePipe) dto: CouponDto) {
    return this.carts.setCoupon(u.sub, dto.code);
  }

  @Delete('me/coupon')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(CartCountInterceptor)
  removeCoupon(@CurrentUser() u: AuthUser) {
    return this.carts.setCoupon(u.sub, null);
  }

  @Delete('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(CartCountInterceptor)
  clear(@CurrentUser() u: AuthUser) {
    return this.carts.clear(u.sub);
  }

  /** INTERNAL — Orders Service reads the cart at checkout. */
  @Get('internal/:userId')
  @UseGuards(InternalKeyGuard)
  raw(@Param('userId') userId: string) {
    return this.carts.raw(userId);
  }

  /** INTERNAL — Orders Service empties the cart after a successful order. */
  @Delete('internal/:userId')
  @UseGuards(InternalKeyGuard)
  clearInternal(@Param('userId') userId: string) {
    return this.carts.clear(userId);
  }
}
