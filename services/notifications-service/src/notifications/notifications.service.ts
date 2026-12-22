import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { NotificationStreamService } from './notification-stream.service';
import { Notification, NotificationDocument, NotificationType } from './notification.schema';
import { InternalNotificationDto } from './notifications.dto';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly notifications: Model<NotificationDocument>,
    private readonly stream: NotificationStreamService,
  ) {}

  /** Store + push instantly to the open SSE stream(s). */
  async create(dto: InternalNotificationDto, source: string) {
    const n = await this.notifications.create({
      userId: dto.broadcast ? null : (dto.userId ?? null),
      type: dto.type,
      title: dto.title,
      body: dto.body ?? '',
      link: dto.link ?? '/',
      source,
    });
    const out = this.toDto(n, null);
    this.stream.push(n.userId, out);
    return out;
  }

  async forUser(userId: string, types?: NotificationType[]) {
    const filter: Record<string, unknown> = { $or: [{ userId }, { userId: null }] };
    if (types?.length) filter.type = { $in: types };
    const list = await this.notifications.find(filter).sort({ createdAt: -1 }).limit(50);
    const items = list.map((n) => this.toDto(n, userId));
    return { unread: items.filter((i) => !i.read).length, items };
  }

  async unreadCount(userId: string) {
    return this.notifications.countDocuments({ $or: [{ userId }, { userId: null }], readBy: { $ne: userId } });
  }

  async markRead(id: string, userId: string) {
    const n = await this.notifications.findOne({ _id: id, $or: [{ userId }, { userId: null }] });
    if (!n) throw new NotFoundException('Notification not found');
    if (!n.readBy.includes(userId)) {
      n.readBy.push(userId);
      await n.save();
    }
    return this.toDto(n, userId);
  }

  async markAllRead(userId: string) {
    const res = await this.notifications.updateMany({ $or: [{ userId }, { userId: null }], readBy: { $ne: userId } }, { $push: { readBy: userId } });
    return { updated: res.modifiedCount };
  }

  toDto(n: NotificationDocument, viewer: string | null) {
    return {
      id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, source: n.source,
      broadcast: n.userId === null, read: viewer ? n.readBy.includes(viewer) : false, createdAt: (n as any).createdAt,
    };
  }
}
