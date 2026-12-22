import { Body, Controller, Get, Header, Headers, HttpCode, MessageEvent, Param, Patch, Post, Query, Sse, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { defer, from, Observable, switchMap } from 'rxjs';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { AuthUser, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { NotificationStreamService } from './notification-stream.service';
import { NotificationType } from './notification.schema';
import { AnnouncementDto, InternalNotificationDto } from './notifications.dto';
import { NotificationsService } from './notifications.service';
import { ParseTypeFilterPipe } from './parse-type.pipe';
import { UnreadHeaderInterceptor } from './unread-header.interceptor';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService, private readonly stream: NotificationStreamService) {}

  @Get('stats')
  stats() {
    return this.stream.stats();
  }

  /**
   * SSE — personal live notification stream. EventSource can't send headers, so the JWT
   * comes as ?token=... (JwtAuthGuard accepts both). Events: hello, notification, ping.
   */
  @Sse('stream')
  @Header('X-Accel-Buffering', 'no')
  @ApiQuery({ name: 'token', required: true })
  @UseGuards(JwtAuthGuard)
  live(@CurrentUser() user: AuthUser): Observable<MessageEvent> {
    return defer(() => from(this.notifications.unreadCount(user.sub))).pipe(
      switchMap((unread) => this.stream.streamFor(user.sub, { userName: user.name, unread })),
    );
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(UnreadHeaderInterceptor)
  @ApiQuery({ name: 'type', required: false, example: 'order,delivery' })
  mine(@CurrentUser() user: AuthUser, @Query('type', ParseTypeFilterPipe) types?: NotificationType[]) {
    return this.notifications.forUser(user.sub, types);
  }

  @Patch(':id/read')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  read(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.notifications.markRead(id, user.sub);
  }

  @Post('read-all')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user.sub);
  }

  /** INTERNAL — every other microservice sends its notifications here. */
  @Post('internal')
  @UseGuards(InternalKeyGuard)
  internal(@Body() dto: InternalNotificationDto, @Headers('x-caller-service') caller?: string) {
    return this.notifications.create(dto, caller ?? 'internal');
  }

  /** Admin announcement to every connected customer. */
  @Post('announce')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  announce(@Body() dto: AnnouncementDto) {
    return this.notifications.create({ ...dto, broadcast: true, type: 'system' }, 'admin');
  }
}
