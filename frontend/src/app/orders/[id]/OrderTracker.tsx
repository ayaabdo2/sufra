'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { clock, egp } from '@/lib/format';
import { clean } from '@/lib/format';
import { FoodImage } from '@/components/FoodImage';
import { restaurantPhoto } from '@/lib/photos';

const STEPS = [
  { key: 'placed', label: 'Sent' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Cooking' },
  { key: 'ready', label: 'Ready' },
  { key: 'picked_up', label: 'On the way' },
  { key: 'delivered', label: 'Delivered' },
];
const DONE = ['delivered', 'cancelled', 'rejected'];

/**
 * MEMBER 2 — REAL-TIME (HTTP long polling).
 * Loop: GET /api/orders/:id/wait?version=N — the server holds the request until the order changes
 * (or ~25 s), so every kitchen/courier update shows up instantly with no wasted requests.
 */
export function OrderTracker({ initial }: { initial: any }) {
  const toast = useToast();
  const [order, setOrder] = useState(initial);
  const [requests, setRequests] = useState(0);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    let stop = false;
    let version = initial.version;
    let status = initial.status;
    (async () => {
      while (!stop && !DONE.includes(status)) {
        setWaiting(true);
        try {
          const r = await api(`/api/orders/${initial.id}/wait?version=${version}`);
          setRequests((n) => n + 1);
          if (r.changed) {
            version = r.order.version;
            // a version bump can also mean "courier assigned" with the same status: only announce real status changes
            if (r.order.status !== status) toast({ title: r.order.statusText });
            status = r.order.status;
            setOrder(r.order);
          }
        } catch {
          await new Promise((res) => setTimeout(res, 3000));
        }
      }
      setWaiting(false);
    })();
    return () => {
      stop = true;
    };
  }, [initial.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const idx = STEPS.findIndex((s) => s.key === order.status);
  const at = (k: string) => order.history.find((h: any) => h.status === k)?.at;
  return (
    <div className="mx-auto max-w-3xl">
      <FoodImage photo={restaurantPhoto(order.restaurantSlug)} w={1200} h={360} className="mb-6 h-40 w-full rounded-2xl" />
      <p className="text-muted">Order <b className="text-ink">{order.code}</b> from <Link href={`/restaurants/${order.restaurantSlug}`} className="font-semibold text-ink underline">{order.restaurantName}</Link></p>
      <h1 className="mt-2 text-[38px] font-bold">{clean(order.statusText)}</h1>
      {['cancelled', 'rejected', 'awaiting_payment'].includes(order.status) ? null : (
        <ol className="mt-8 grid grid-cols-6 gap-2">
          {STEPS.map((s, i) => (
            <li key={s.key} className="text-center">
              <div className={`h-2.5 rounded-full ${i <= idx ? 'bg-tomato' : 'bg-line'} ${i === idx && order.status !== 'delivered' ? 'animate-pulse' : ''}`} />
              <p className={`mt-2 text-sm ${i <= idx ? 'font-semibold' : 'text-muted'}`}>{s.label}</p>
              <p className="text-xs text-muted">{at(s.key) ? clock(at(s.key)) : ''}</p>
            </li>
          ))}
        </ol>
      )}
      {order.courier && order.status !== 'delivered' ? (
        <Link href={`/track/${order.id}`} className="mt-8 flex items-center gap-4 rounded-xl bg-ink p-5 text-white">
          <span className="grid h-11 w-11 place-items-center rounded-lg bg-tomato text-white"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M8 17.5h7l3-6h-4l-2-4H9m6 4-3 6"/></svg></span>
          <span className="flex-1"><b>{order.courier.name}</b> is your courier<span className="block text-sm opacity-80">Watch them move on the map in real time</span></span>
          <span className="btn btn-primary">Track live</span>
        </Link>
      ) : null}
      <div className="card mt-8 p-5">
        <ul className="space-y-1">{order.items.map((l: any) => <li key={l.menuItemId} className="flex justify-between"><span><span className="num mr-1.5 text-muted">{l.qty}×</span>{l.name}</span><span className="num">{egp(l.price * l.qty)}</span></li>)}</ul>
        <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          <p className="flex justify-between"><span>Delivery</span><span>{egp(order.deliveryFee)}</span></p>
          {order.discount ? <p className="flex justify-between text-molokhia"><span>{order.couponCode}</span><span>−{egp(order.discount)}</span></p> : null}
          <p className="display flex justify-between text-xl font-bold"><span>Paid by {order.paymentMethod}</span><span>{egp(order.total)}</span></p>
        </div>
        <p className="mt-2 text-sm text-muted">To {order.address}, {order.area}{order.notes ? ` · “${order.notes}”` : ''}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {order.status === 'placed' ? <button className="btn btn-ghost" onClick={async () => { try { setOrder(await api(`/api/orders/${order.id}/cancel`, { method: 'POST' })); } catch (e: any) { toast({ title: 'Cannot cancel', body: e.message, tone: 'error' }); } }}>Cancel and refund</button> : null}
          {order.status === 'delivered' ? <Link href="/my-reviews" className="btn btn-primary">Rate this order</Link> : null}
          <Link href={`/support/tickets?order=${order.id}`} className="btn btn-ghost">Get help</Link>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted">{waiting ? 'Waiting for the restaurant — this page updates the moment the status changes.' : 'Tracking finished.'} Long-poll requests so far: {requests}.</p>
    </div>
  );
}
