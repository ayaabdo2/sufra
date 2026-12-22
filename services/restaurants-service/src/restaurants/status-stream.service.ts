import { Injectable, MessageEvent } from '@nestjs/common';
import { filter, interval, map, merge, Observable, Subject } from 'rxjs';

export interface StatusChange {
  slug: string;
  status: string;
  activeOrders: number;
  etaMinutes: number;
  rating?: { average: number; count: number };
  reason: string;
  at: string;
}

/**
 * REAL-TIME HUB (Server-Sent Events).
 * Every status / ETA / rating change of any restaurant goes through one RxJS Subject.
 * Each open SSE connection subscribes either to everything (restaurant list) or to one slug (restaurant page).
 */
@Injectable()
export class StatusStreamService {
  private readonly bus = new Subject<StatusChange>();
  private open = 0;

  publish(change: StatusChange) {
    this.bus.next(change);
  }
  get connections() {
    return this.open;
  }

  stream(snapshot: unknown, slug?: string): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      this.open++;
      subscriber.next({ type: 'snapshot', data: snapshot } as MessageEvent);
      const sub = merge(
        this.bus.pipe(
          filter((c) => !slug || c.slug === slug),
          map((c) => ({ type: 'status', data: c }) as MessageEvent),
        ),
        interval(15000).pipe(map(() => ({ type: 'ping', data: { t: Date.now() } }) as MessageEvent)),
      ).subscribe(subscriber);
      return () => {
        this.open--;
        sub.unsubscribe();
      };
    });
  }
}
