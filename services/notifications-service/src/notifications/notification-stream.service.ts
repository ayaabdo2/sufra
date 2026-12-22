import { Injectable, MessageEvent } from '@nestjs/common';
import { filter, interval, map, merge, Observable, Subject } from 'rxjs';

interface Push {
  userId: string | null; // null = everyone
  payload: unknown;
}

/**
 * REAL-TIME HUB (Server-Sent Events, one stream per logged-in customer).
 * Personal notifications go only to that user's stream(s); broadcasts go to every open stream.
 */
@Injectable()
export class NotificationStreamService {
  private readonly bus = new Subject<Push>();
  private readonly online = new Map<string, number>();

  push(userId: string | null, payload: unknown) {
    this.bus.next({ userId, payload });
  }

  stats() {
    return { connectedUsers: this.online.size, openStreams: [...this.online.values()].reduce((a, b) => a + b, 0) };
  }

  streamFor(userId: string, hello: unknown): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      this.online.set(userId, (this.online.get(userId) ?? 0) + 1);
      subscriber.next({ type: 'hello', data: hello } as MessageEvent);
      const sub = merge(
        this.bus.pipe(
          filter((p) => p.userId === null || p.userId === userId),
          map((p) => ({ type: 'notification', data: p.payload }) as MessageEvent),
        ),
        interval(15000).pipe(map(() => ({ type: 'ping', data: { t: Date.now() } }) as MessageEvent)),
      ).subscribe(subscriber);
      return () => {
        sub.unsubscribe();
        const left = (this.online.get(userId) ?? 1) - 1;
        if (left <= 0) this.online.delete(userId);
        else this.online.set(userId, left);
      };
    });
  }
}
