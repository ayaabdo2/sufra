'use client';
import { io, Socket } from 'socket.io-client';
import { readCookie } from './api';
import { PUBLIC_GATEWAY, TOKEN_COOKIE } from './config';

/**
 * Every socket.io connection goes through the API gateway; the PATH decides which microservice gets it
 * (/ws/tracking -> Tracking Service, /ws/support -> Chat Service). The JWT travels in the handshake.
 */
export function connectSocket(path: '/ws/tracking' | '/ws/support'): Socket {
  const token = readCookie(TOKEN_COOKIE);
  return io(PUBLIC_GATEWAY, { path, auth: token ? { token } : {}, transports: ['websocket', 'polling'] });
}

/** emit + wait for the acknowledgement (or a server `exception`). */
export function ask<T = any>(s: Socket, event: string, payload?: unknown, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const onErr = (e: any) => reject(new Error(e?.message ?? 'Socket error'));
    s.once('exception', onErr);
    s.timeout(timeoutMs).emit(event, payload ?? {}, (err: any, res: T) => {
      s.off('exception', onErr);
      if (err) reject(new Error('No answer from the server'));
      else resolve(res);
    });
  });
}
