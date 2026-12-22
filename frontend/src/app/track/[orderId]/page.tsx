import Link from 'next/link';
import { RenderTag } from '@/components/RenderTag';
import { serverGet, serverSession } from '@/lib/server';
import { TrackLive } from './TrackLive';

/**
 * MEMBER 4 — SSR: the first paint already has the courier's route and position (fetched on the server
 * with the login cookie), then a WebSocket moves the courier on the map every tick.
 */
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live tracking' };

export default async function TrackPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const { token } = await serverSession();
  if (!token) return <p className="text-muted"><Link href={`/login?next=/track/${orderId}`} className="text-tomato underline">Log in</Link> to track this order.</p>;
  const [order, trip, restaurants] = await Promise.all([
    serverGet<any>(`/api/orders/${orderId}`, { cache: 'no-store', token }),
    serverGet<any>(`/api/tracking/order/${orderId}`, { cache: 'no-store', token }),
    serverGet<any[]>('/api/restaurants', { cache: 'no-store' }),
  ]);
  if (!order) return <p className="text-muted">Order not found.</p>;
  return (
    <>
      <TrackLive order={order} initialTrip={trip} restaurants={(restaurants ?? []).filter((r) => r.slug === order.restaurantSlug)} />
      <RenderTag mode="SSR" detail="then WebSockets" owner="Member 4" />
    </>
  );
}
