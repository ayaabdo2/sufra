'use client';
import { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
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
          const r = await api(`/api/orders/kitchen/wait?since=${since}${filter ? `&restaurant=${filter}` : ''}`);
          if (r.changed) {
            since = r.boardVersion;
            for (const o of r.orders) if (o.status === 'placed' && seen.current.size && !seen.current.has(o.id)) toast({ title: `New order ${o.code}`, body: o.restaurantName });
            r.orders.forEach((o: any) => seen.current.add(o.id));
            setOrders(r.orders);
          }
        } catch {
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

  return (
    <>
      <select className="input mb-4 max-w-xs" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="">All restaurants</option>
        {restaurants.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
      </select>
      <div className="grid gap-4 md:grid-cols-4">
        {COLUMNS.map((c) => (
          <section key={c.key} className="rounded-2xl bg-white/60 p-3 ring-1 ring-line">
            <h2 className="mb-3 flex justify-between text-xl font-bold">{c.title}<span className="num text-muted">{orders.filter((o) => o.status === c.key).length}</span></h2>
            <div className="space-y-3">
              {orders.filter((o) => o.status === c.key).map((o) => (
                <article key={o.id} className="card p-3">
                  <p className="flex justify-between"><b className="display text-xl">{o.code}</b><span className="text-xs text-muted">{timeAgo(o.createdAt)}</span></p>
                  <p className="text-sm font-semibold text-tomato">{o.restaurantName}</p>
                  <ul className="my-2 text-sm">{o.items.map((l: any) => <li key={l.menuItemId}>{l.emoji} {l.qty}× {l.name}</li>)}</ul>
                  {o.notes ? <p className="mb-2 text-xs text-muted">“{o.notes}”</p> : null}
                  {c.next ? (
                    <div className="flex gap-2">
                      <button className="btn btn-primary flex-1 px-2 py-1.5 text-sm" onClick={() => move(o.id, c.next!)}>{c.action}</button>
                      {o.status === 'placed' ? <button className="btn btn-ghost px-2 py-1.5 text-sm" onClick={() => move(o.id, 'rejected')}>Reject</button> : null}
                    </div>
                  ) : (
                    <p className="text-sm text-muted">{o.courier ? `🛵 ${o.courier.name} is coming` : 'Assigning a courier…'}</p>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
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
