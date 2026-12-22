import { Body, Controller, Delete, Get, Header, HttpCode, MessageEvent, Param, Patch, Post, Query, Sse, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { catchError, defer, from, Observable, of, switchMap } from 'rxjs';
import { Roles } from '../common/decorators/roles.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { EtaLabelInterceptor } from './eta-label.interceptor';
import { ParseCuisinePipe } from './parse-cuisine.pipe';
import { Cuisine } from './restaurant.schema';
import { CreateRestaurantDto, LoadDto, RatingDto, SetStatusDto, UpdateRestaurantDto } from './restaurants.dto';
import { RestaurantsService } from './restaurants.service';
import { StatusStreamService } from './status-stream.service';

@ApiTags('restaurants')
@Controller('restaurants')
@UseInterceptors(EtaLabelInterceptor)
export class RestaurantsController {
  constructor(private readonly restaurants: RestaurantsService, private readonly stream: StatusStreamService) {}

  @Get()
  @ApiQuery({ name: 'cuisine', required: false, example: 'egyptian' })
  @ApiQuery({ name: 'area', required: false, example: 'Downtown' })
  @ApiQuery({ name: 'status', required: false, example: 'open' })
  list(@Query('cuisine', ParseCuisinePipe) cuisine?: Cuisine, @Query('area') area?: string, @Query('status') status?: string) {
    return this.restaurants.list(cuisine, area, status);
  }

  @Get('cuisines')
  cuisines() {
    return this.restaurants.cuisines();
  }

  @Get('areas')
  areas() {
    return this.restaurants.areas();
  }

  /** SSE — status/ETA/rating changes of EVERY restaurant (restaurant list page). */
  @Sse('live/stream')
  @Header('X-Accel-Buffering', 'no')
  liveAll(): Observable<MessageEvent> {
    return defer(() => from(this.restaurants.list())).pipe(switchMap((snap) => this.stream.stream(snap)));
  }

  @Get('live/stats')
  stats() {
    return { sseConnections: this.stream.connections };
  }

  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.restaurants.get(idOrSlug);
  }

  /** SSE — one restaurant (restaurant page): snapshot first, then every change. */
  @Sse(':slug/stream')
  @Header('X-Accel-Buffering', 'no')
  liveOne(@Param('slug') slug: string): Observable<MessageEvent> {
    return defer(() => from(this.restaurants.get(slug))).pipe(
      switchMap((snap) => this.stream.stream(snap, snap.slug)),
      catchError(() => of({ type: 'error', data: { message: 'Restaurant not found' } } as MessageEvent)),
    );
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() dto: CreateRestaurantDto) {
    return this.restaurants.create(dto);
  }

  @Patch(':idOrSlug')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  update(@Param('idOrSlug') idOrSlug: string, @Body() dto: UpdateRestaurantDto) {
    return this.restaurants.update(idOrSlug, dto);
  }

  /** Restaurant staff: open / busy / closed / auto — pushed live to every customer over SSE. */
  @Patch(':idOrSlug/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('staff', 'admin')
  setStatus(@Param('idOrSlug') idOrSlug: string, @Body() dto: SetStatusDto) {
    return this.restaurants.setStatus(idOrSlug, dto.status);
  }

  @Delete(':idOrSlug')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  remove(@Param('idOrSlug') idOrSlug: string) {
    return this.restaurants.remove(idOrSlug);
  }

  /** INTERNAL — Orders Service (Member 2) reports kitchen load. */
  @Post('internal/load')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  load(@Body() dto: LoadDto) {
    return this.restaurants.applyLoad(dto.slug, dto.delta);
  }

  /** INTERNAL — Ratings Service (Member 5) pushes the new average rating. */
  @Post('internal/rating')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  rating(@Body() dto: RatingDto) {
    return this.restaurants.applyRating(dto.slug, dto.average, dto.count);
  }
}
