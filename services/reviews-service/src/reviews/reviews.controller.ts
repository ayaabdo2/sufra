import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, JwtAuthGuard, verifyToken } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CleanCommentPipe } from './clean-comment.pipe';
import { ETagInterceptor } from './etag.interceptor';
import { ReviewEligibilityGuard } from './review-eligibility.guard';
import { CreateReviewDto, ReplyDto } from './reviews.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('guidelines')
  guidelines() {
    return this.reviews.guidelines();
  }

  /** SHORT POLLING — restaurant page polls every 5 s with If-None-Match; unchanged -> 304. */
  @Get('restaurant/:slug')
  @UseInterceptors(ETagInterceptor)
  @ApiHeader({ name: 'If-None-Match', required: false, example: '"v7"' })
  feed(@Param('slug') slug: string, @Headers('if-none-match') inm?: string, @Headers('authorization') auth?: string, @Query('limit') limit?: string) {
    let viewer: string | undefined;
    try {
      viewer = auth?.startsWith('Bearer ') ? verifyToken(auth.slice(7)).sub : undefined;
    } catch {
      viewer = undefined;
    }
    return this.reviews.feed(slug, inm, Math.min(50, Number(limit) || 20), viewer);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: AuthUser) {
    return this.reviews.mine(user.sub);
  }

  /** Verified review: the guard checks with the Orders Service that the order is yours and delivered. */
  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, ReviewEligibilityGuard)
  create(@CurrentUser() user: AuthUser, @Req() req: any, @Body(CleanCommentPipe) dto: CreateReviewDto) {
    return this.reviews.create(user, req.order, dto);
  }

  @Post(':id/helpful')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  helpful(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.reviews.toggleHelpful(id, user);
  }

  @Post(':id/reply')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('staff', 'admin')
  reply(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ReplyDto, @CurrentUser() user: AuthUser) {
    return this.reviews.reply(id, dto.text, user);
  }

  @Patch(':id/hide')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  hide(@Param('id', ParseObjectIdPipe) id: string) {
    return this.reviews.setHidden(id, true);
  }
}
