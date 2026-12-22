import { Body, Controller, Get, HttpCode, Param, Patch, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { Roles } from '../common/decorators/roles.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CouponCodePipe } from './coupon-code.pipe';
import { ExpiryInterceptor } from './expiry.interceptor';
import { CreatePromotionDto, RedeemDto, ValidateDto } from './promotions.dto';
import { PromotionsService } from './promotions.service';

class ActiveDto {
  @IsBoolean() active: boolean;
}

@ApiTags('promotions')
@Controller('promotions')
@UseInterceptors(ExpiryInterceptor)
export class PromotionsController {
  constructor(private readonly promos: PromotionsService) {}

  @Get()
  live() {
    return this.promos.live();
  }

  /** All active codes — used by Next.js generateStaticParams (SSG offer pages). */
  @Get('codes')
  codes() {
    return this.promos.codes();
  }

  /** Admin list: includes paused and expired offers. Declared before ':code' so it is not read as a code. */
  @Get('admin/all')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  all() {
    return this.promos.all();
  }

  @Get(':code')
  get(@Param('code', CouponCodePipe) code: string) {
    return this.promos.get(code);
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() dto: CreatePromotionDto) {
    return this.promos.create(dto);
  }

  @Patch(':code')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  setActive(@Param('code', CouponCodePipe) code: string, @Body() dto: ActiveDto) {
    return this.promos.setActive(code, dto.active);
  }

  @Post(':code/flash')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  flash(@Param('code', CouponCodePipe) code: string) {
    return this.promos.flash(code);
  }

  /** INTERNAL — Carts / Orders (Member 2). */
  @Post('internal/validate')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  validate(@Body() dto: ValidateDto) {
    return this.promos.validate(dto);
  }

  @Post('internal/redeem')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  redeem(@Body() dto: RedeemDto) {
    return this.promos.redeem(dto.code.toUpperCase(), dto.userId, dto.orderId, dto.discount);
  }
}
