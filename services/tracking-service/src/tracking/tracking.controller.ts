import { Body, Controller, ForbiddenException, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { AuthUser, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { ClampPointsPipe } from './clamp-points.pipe';
import { StartTripDto } from './tracking.dto';
import { TrackingService } from './tracking.service';

@ApiTags('tracking')
@Controller('tracking')
export class TrackingController {
  constructor(private readonly tracking: TrackingService) {}

  /** Current position + full route (used for the SSR first paint of the tracking page). */
  @Get('order/:orderId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async order(@Param('orderId', ParseObjectIdPipe) orderId: string, @CurrentUser() user: AuthUser) {
    const snap = await this.tracking.forOrder(orderId);
    if (snap.userId !== user.sub && !['courier', 'staff', 'admin'].includes(user.role)) throw new ForbiddenException('Not your order');
    return snap;
  }

  @Get('fleet')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('courier', 'staff', 'admin')
  fleet() {
    return this.tracking.fleet();
  }

  /** INTERNAL — Delivery Service (same owner) starts a trip when it assigns a courier. */
  @Post('internal/start')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  start(@Body(ClampPointsPipe) dto: StartTripDto) {
    return this.tracking.start(dto);
  }

  @Post('internal/stop/:orderId')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  stop(@Param('orderId') orderId: string) {
    return this.tracking.stop(orderId);
  }
}
