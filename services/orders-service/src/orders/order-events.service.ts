import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'events';

/**
 * LONG POLLING engine.
 * A waiting HTTP request registers a one-time listener; when the order (or the kitchen board) changes,
 * every waiter is resolved immediately. If nothing happens within the timeout, it resolves with null
 * and the client simply asks again.
 *
 * Note: listeners live in memory — fine for one instance. With several instances you would put
 * Redis pub/sub behind this same interface.
 */
@Injectable()
export class OrderEventsService {
  private readonly emitter = new EventEmitter();
  private boardVersion = 1;
  private waiting = 0;

  constructor() {
    this.emitter.setMaxListeners(0);
  }

  get board() {
    return this.boardVersion;
  }
  get waiters() {
    return this.waiting;
  }

  orderChanged(orderId: string, payload: unknown) {
    this.boardVersion++;
    this.emitter.emit(`order:${orderId}`, payload);
    this.emitter.emit('board', this.boardVersion);
  }

  wait<T>(channel: string, timeoutMs: number, onAbort: (cb: () => void) => void): Promise<T | null> {
    return new Promise((resolve) => {
      this.waiting++;
      let done = false;
      const finish = (value: T | null) => {
        if (done) return;
        done = true;
        this.waiting--;
        clearTimeout(timer);
        this.emitter.off(channel, listener);
        resolve(value);
      };
      const listener = (payload: T) => finish(payload);
      const timer = setTimeout(() => finish(null), timeoutMs);
      this.emitter.once(channel, listener);
      onAbort(() => finish(null)); // browser navigated away -> free the listener
    });
  }
}
