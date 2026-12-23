'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { FoodImage } from '@/components/FoodImage';
import { PageHeader } from '@/components/PageHeader';
import { dishPhoto } from '@/lib/photos';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';

const COLUMNS = [
  { key: 'placed', title: 'New', next: 'accepted', action: 'Accept' },
  { key: 'accepted', title: 'Accepted', next: 'preparing', action: 'Start cooking' },
  { key: 'preparing', title: 'Cooking', next: 'ready', action: 'Ready for pickup' },
  { key: 'ready', title: 'Waiting for courier', next: null, action: '' },
];

/** MEMBER 2 — CSR kitchen board kept live with long polling (GET /api/orders/kitchen/wait). */
function Board() {
  const toast = useToast();
  const [orders, setOrders] = useState<any[]>([]);
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [filter, setFilter] = useState('');
  const seen = useRef<Set<string>>(new Set());
  const [polls, setPolls] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    api<any[]>('/api/restaurants').then(setRestaurants);
  }, []);
  useEffect(() => {
    let stop = false;
    let since = 0;
    seen.current = new Set();
    (async () => {
      while (!stop) {
        try {
          const t0 = Date.now();
          const r = await api(`/api/orders/kitchen/wait?since=${since}${filter ? `&restaurant=${filter}` : ''}`);
          if (stop) break;
          setPolls((n) => n + 1);
          setHeld(Math.round((Date.now() - t0) / 100) / 10);
          setConnected(true);
          if (r.changed) {
            since = r.boardVersion;
            for (const o of r.orders) if (o.status === 'placed' && seen.current.size && !seen.current.has(o.id)) toast({ title: `New order ${o.code}`, body: o.restaurantName });
            r.orders.forEach((o: any) => seen.current.add(o.id));
            setOrders(r.orders);
          }
        } catch {
          setConnected(false);
          await new Promise((res) => setTimeout(res, 3000));
        }
      }
    })();
    return () => {
      stop = true;
    };
  }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = async (id: string, status: string) => {
    try {
      await api(`/api/orders/${id}/status`, { method: 'PATCH', json: { status } });
    } catch (e: any) {
      toast({ title: 'Update failed', body: e.message, tone: 'error' });
    }
  };

  const TONE: Record<string, string> = { placed: '#e39b0b', accepted: '#3d82c4', preparing: '#1f9d74', ready: '#93a0b5' };
  return (
    <div className="console overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-edge px-5 py-3 text-[13px]">
        <span className="flex items-center gap-2 font-medium">
          <span className={`h-2 w-2 rounded-full ${connected ? 'live-dot bg-mustard' : 'bg-fog'}`} />
          {connected ? 'Long-poll connected' : 'Connecting…'}
        </span>
        <span className="muted">Requests answered <b className="num ml-1 text-white">{polls}</b></span>
        <span className="muted">Last answer after <b className="num ml-1 text-white">{held ?? '–'}s</b></span>
        <span className="muted">In the kitchen <b className="num ml-1 text-white">{orders.filter((o) => o.status !== 'ready').length}</b></span>
        <select className="input ml-auto w-56 py-1.5 text-[13px]" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Restaurant">
          <option value="">All restaurants</option>
          {restaurants.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
        </select>
      </div>
      <LayoutGroup>
      <div className="grid gap-px bg-edge md:grid-cols-4">
        {COLUMNS.map((c) => {
          const list = orders.filter((o) => o.status === c.key);
          return (
            <section key={c.key} className="min-h-[60vh] bg-console p-3">
              <h2 className="mb-3 flex items-center gap-2 px-1 text-[14px] font-semibold text-white">
                <span className="h-2 w-2 rounded-sm" style={{ background: TONE[c.key] }} />{c.title}
                <span className="num muted ml-auto font-medium">{list.length}</span>
              </h2>
              <div className="space-y-2.5">
                <AnimatePresence initial={false}>
                {list.map((o) => (
                  <motion.article
                    key={o.id}
                    layoutId={o.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9, y: -12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="panel overflow-hidden p-3"
                    style={{ borderLeft: `3px solid ${TONE[c.key]}` }}
                  >
                    <div className="flex items-center gap-3">
                      <FoodImage photo={dishPhoto(o.items[0]?.name ?? '', o.restaurantSlug)} w={120} h={120} className="h-11 w-11 shrink-0 rounded-lg" />
                      <p className="flex flex-1 items-baseline justify-between"><b className="display num text-lg tracking-wide text-white">{o.code}</b><span className="muted text-xs">{timeAgo(o.createdAt)}</span></p>
                    </div>
                    <p className="text-[13px] font-medium text-[#9fd8c6]">{o.restaurantName}</p>
                    <ul className="my-2 space-y-0.5 text-[13px]">{o.items.map((l: any) => <li key={l.menuItemId}><span className="num muted mr-1.5">{l.qty}×</span>{l.name}</li>)}</ul>
                    {o.notes ? <p className="muted mb-2 text-xs italic">{o.notes}</p> : null}
                    {c.next ? (
                      <div className="flex gap-2">
                        <button className="btn btn-primary flex-1 px-2 py-1.5 text-[13px]" onClick={() => move(o.id, c.next!)}>{c.action}</button>
                        {o.status === 'placed' ? <button className="btn btn-ghost px-2 py-1.5 text-[13px]" onClick={() => move(o.id, 'rejected')}>Reject</button> : null}
                      </div>
                    ) : (
                      <p className="muted text-[13px]">{o.courier ? `${o.courier.name} is on the way` : 'Assigning a courier…'}</p>
                    )}
                  </motion.article>
                ))}
                </AnimatePresence>
                {!list.length ? <p className="muted rounded-lg border border-dashed border-edge px-3 py-6 text-center text-[13px]">Nothing here</p> : null}
              </div>
            </section>
          );
        })}
      </div>
      </LayoutGroup>
    </div>
  );
}
export default function KitchenPage() {
  return (
    <div>
      <PageHeader title="Kitchen board" intro="New orders appear instantly; moving a card updates the customer's tracker at the same moment. “Ready” dispatches the nearest courier." />
      <RequireLogin roles={['staff', 'admin']}><Board /></RequireLogin>
      <RenderTag mode="CSR" detail="long polling" owner="Member 2" />
    </div>
  );
}
