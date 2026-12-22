import { Body, Controller, Get, HttpCode, Param, Patch, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { ArrivedDto, CourierStatusDto, CreateJobDto } from './delivery.dto';
import { DeliveryService } from './delivery.service';
import { DistanceInterceptor } from './distance.interceptor';
import { JobAccessGuard } from './job-access.guard';
import { ZoneNamePipe } from './zone-name.pipe';
import { ZONES } from './zones';

@ApiTags('delivery')
@Controller('delivery')
@UseInterceptors(DistanceInterceptor)
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get('zones')
  zones() {
    return this.delivery.zones();
  }

  @Get('zones/:name')
  zone(@Param('name', ZoneNamePipe) name: string) {
    return ZONES.find((z) => z.name === name);
  }

  @Get('couriers')
  fleet() {
    return this.delivery.fleet();
  }

  @Get('jobs/active')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('courier', 'staff', 'admin')
  active() {
    return this.delivery.activeJobs();
  }

  @Get('jobs/order/:orderId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, JobAccessGuard)
  job(@Req() req: any) {
    return this.delivery.jobDto(req.job);
  }

  /** Courier / admin: mark delivered now (skips the rest of the drive). */
  @Post('jobs/order/:orderId/complete')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('courier', 'admin')
  complete(@Param('orderId', ParseObjectIdPipe) orderId: string) {
    return this.delivery.complete(orderId);
  }

  @Patch('couriers/:id/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('courier', 'admin')
  courierStatus(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: CourierStatusDto) {
    return this.delivery.setCourierStatus(id, dto.status);
  }

  /** INTERNAL — Orders Service (Member 2): order is ready, dispatch a courier. */
  @Post('internal/jobs')
  @UseGuards(InternalKeyGuard)
  createJob(@Body() dto: CreateJobDto) {
    return this.delivery.createJob(dto);
  }

  /** INTERNAL — Tracking Service (same owner): courier reached a stop. */
  @Post('internal/jobs/:id/arrived')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  arrived(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ArrivedDto) {
    return this.delivery.arrived(id, dto.stop, dto.position);
  }
}
