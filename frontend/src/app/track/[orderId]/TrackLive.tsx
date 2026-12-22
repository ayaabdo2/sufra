'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { CityMap } from '@/components/CityMap';
import { ask, connectSocket } from '@/lib/socket';

const PHASE: Record<string, [string, string]> = {
  to_restaurant: ['Heading to the restaurant', 'Your courier is on the way to pick up the food.'],
  at_restaurant: ['Picking up your food', 'The courier is at the restaurant collecting your bag.'],
  to_customer: ['On the way to you', 'Your food has been picked up and is coming to your door.'],
  arrived: ['Delivered', 'Enjoy your meal!'],
};

const fmt = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60}s` : `${s}s`);

export function TrackLive({ order, initialTrip, restaurants }: { order: any; initialTrip: any; restaurants: any[] }) {
  const [trip, setTrip] = useState<any>(initialTrip);
  const [live, setLive] = useState(false);
  const [error, setError] = useState('');
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    const s = connectSocket('/ws/tracking');
    s.on('connect', async () => {
      try {
        const res = await ask(s, 'track_order', { orderId: order.id });
        if (res.trip) setTrip(res.trip);
        setLive(true);
        setError('');
      } catch (e: any) {
        setError(e.message);
      }
    });
    s.on('disconnect', () => setLive(false));
    s.on('location', (snap: any) => {
      if (snap.orderId !== order.id) return;
      setTicks((n) => n + 1);
      setTrip((t: any) => ({ ...(t ?? {}), ...snap }));
    });
    return () => {
      s.disconnect();
    };
  }, [order.id]);

  // Index of the courier on the route = how much of the trail to paint red.
  const trailIndex = useMemo(() => {
    if (!trip?.route || !trip.position) return undefined;
    const i = trip.route.findIndex((p: any) => p.x === trip.position.x && p.y === trip.position.y);
    return i < 0 ? undefined : i;
  }, [trip]);

  if (!trip)
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <p className="display text-2xl font-bold">No courier yet</p>
        <p className="mt-2 text-muted">A courier is assigned as soon as the kitchen marks your order ready.</p>
        <Link href={`/orders/${order.id}`} className="btn btn-primary mt-4">See the order status</Link>
      </div>
    );

  const [title, sub] = PHASE[trip.phase] ?? PHASE.to_restaurant;
  const done = trip.phase === 'arrived' || order.status === 'delivered';
  return (
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
      <div className="card relative aspect-square overflow-hidden p-2">
        <CityMap
          restaurants={restaurants.map((r) => ({ slug: r.slug, name: r.name, emoji: r.emoji, status: r.status, location: r.location }))}
          couriers={trip.position ? [{ id: trip.courierId, name: trip.courierName, position: trip.position, color: trip.color, vehicle: trip.vehicle, label: trip.courierName?.split(' ')[0] }] : []}
          route={trip.route}
          trailIndex={trailIndex}
          dropoff={trip.dropoff}
          highlight={order.restaurantSlug}
        />
        <span className={`pill absolute right-4 top-4 ${live ? 'bg-[#e3f1e5] text-molokhia' : 'bg-paper text-muted'}`}>
          <span className={`h-2 w-2 rounded-full ${live ? 'bg-molokhia live-dot' : 'bg-muted'}`} />{live ? 'Live' : 'Connecting…'}
        </span>
      </div>
      <aside>
        <p className="text-muted">Order {order.code} from {order.restaurantName}</p>
        <h1 className="mt-1 text-4xl font-extrabold">{title}</h1>
        <p className="mt-2 text-lg text-muted">{sub}</p>
        {!done ? (
          <div className="mt-6 flex items-end gap-6">
            <div><p className="text-sm text-muted">Arriving in</p><p className="num display text-5xl font-extrabold text-tomato">{fmt(trip.etaSeconds ?? 0)}</p></div>
            <div className="flex-1"><p className="text-sm text-muted">Trip</p><div className="mt-2 h-3 rounded-full bg-line"><div className="h-3 rounded-full bg-tomato transition-all" style={{ width: `${trip.progress ?? 0}%` }} /></div></div>
          </div>
        ) : null}
        <div className="card mt-6 flex items-center gap-4 p-4">
          <span className="grid h-12 w-12 place-items-center rounded-full text-2xl" style={{ background: `${trip.color}22` }}>{trip.vehicle === 'car' ? '🚗' : trip.vehicle === 'bike' ? '🚲' : '🛵'}</span>
          <div className="flex-1"><p className="font-semibold">{trip.courierName}</p><p className="text-sm text-muted">Your courier, by {trip.vehicle}</p></div>
        </div>
        <p className="mt-3 text-sm text-muted">Delivering to {order.area}{order.address ? `, ${order.address}` : ''}.</p>
        {error ? <p className="mt-3 text-tomato">{error}</p> : null}
        <p className="mt-3 text-xs text-muted">{ticks} live location updates received over the WebSocket.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {done ? <Link href="/my-reviews" className="btn btn-primary">Rate this order</Link> : null}
          <Link href={`/orders/${order.id}`} className="btn btn-ghost">Order details</Link>
          <Link href={`/support/tickets?order=${order.id}`} className="btn btn-ghost">Get help</Link>
        </div>
      </aside>
    </div>
  );
}
