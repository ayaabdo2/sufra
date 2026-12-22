import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { ETagInterceptor } from './etag.interceptor';
import { ParseLimitPipe } from './parse-limit.pipe';
import { AddRatingDto } from './ratings.dto';
import { RatingsService } from './ratings.service';

@ApiTags('ratings')
@Controller('ratings')
export class RatingsController {
  constructor(private readonly ratings: RatingsService) {}

  /** Polled together with the reviews feed; carries a `version`, so the ETagInterceptor can answer 304. */
  @Get('restaurant/:slug')
  @UseInterceptors(ETagInterceptor)
  forRestaurant(@Param('slug') slug: string) {
    return this.ratings.forRestaurant(slug);
  }

  @Get('top')
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  top(@Query('limit', ParseLimitPipe) limit: number) {
    return this.ratings.top(limit);
  }

  /** INTERNAL — Reviews Service (same owner). */
  @Post('internal/add')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  add(@Body() dto: AddRatingDto) {
    return this.ratings.add(dto);
  }
}
