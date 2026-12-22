import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { NOTIFICATION_TYPES, NotificationType } from './notification.schema';

/** PIPE (custom) — optional `?type=order,delivery` filter, validated against the known notification types. */
@Injectable()
export class ParseTypeFilterPipe implements PipeTransform<string | undefined, NotificationType[] | undefined> {
  transform(value: string | undefined) {
    if (!value) return undefined;
    const list = value.split(',').map((s) => s.trim()).filter(Boolean) as NotificationType[];
    const bad = list.find((t) => !NOTIFICATION_TYPES.includes(t));
    if (bad) throw new BadRequestException(`Unknown notification type "${bad}"`);
    return list;
  }
}
