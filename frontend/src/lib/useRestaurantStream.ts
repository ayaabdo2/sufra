'use client';
import { useEffect, useState } from 'react';
import { gatewayUrl } from './api';

/**
 * MEMBER 1 — SSE hook. Subscribes to GET /api/restaurants/live/stream (all) or /api/restaurants/:slug/stream (one)
 * and merges every `status` event (open/busy/closed, active orders, ETA, rating) into local state.
 */
export function useRestaurantStream<T extends { slug: string }>(initial: T[], slug?: string) {
  const [list, setList] = useState<T[]>(initial);
  const [connected, setConnected] = useState(false);
  const [last, setLast] = useState<any>(null);

  useEffect(() => {
    const es = new EventSource(`${gatewayUrl}/api/restaurants/${slug ? `${slug}/stream` : 'live/stream'}`);
    es.addEventListener('snapshot', () => setConnected(true));
    es.addEventListener('status', (e) => {
      const c = JSON.parse((e as MessageEvent).data);
      setLast({ ...c, receivedAt: Date.now() });
      setList((l) => l.map((r) => (r.slug === c.slug ? { ...r, status: c.status, activeOrders: c.activeOrders, etaMinutes: c.etaMinutes, etaLabel: `${c.etaMinutes}–${c.etaMinutes + 10} min`, rating: c.rating ?? (r as any).rating } : r)));
    });
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, [slug]);

  return { list, connected, last };
}
