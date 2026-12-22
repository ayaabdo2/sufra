'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Empty } from '@/components/Empty';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { api } from '@/lib/api';
import { egp, timeAgo } from '@/lib/format';

/** MEMBER 2 — CSR: the customer's order history. */
function Orders() {
  const [orders, setOrders] = useState<any[] | null>(null);
  useEffect(() => {
    api<any[]>('/api/orders/me').then(setOrders);
  }, []);
  if (!orders) return <p className="text-muted">Loading…</p>;
  if (!orders.length) return <Empty title="No orders yet"><Link href="/restaurants" className="text-tomato underline">Order something</Link></Empty>;
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={['picked_up'].includes(o.status) ? `/track/${o.id}` : `/orders/${o.id}`} className="flex items-center gap-4 p-4 hover:bg-paper">
            <span className="display w-16 text-lg font-bold">{o.code}</span>
            <span className="flex-1"><b>{o.restaurantName}</b><span className="block text-sm text-muted">{o.items.map((l: any) => `${l.qty}× ${l.name}`).join(', ')}</span></span>
            <span className="text-right text-sm"><span className="block font-semibold">{o.statusText}</span><span className="text-muted">{timeAgo(o.createdAt)} · {egp(o.total)}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
export default function OrdersPage() {
  return (
    <div>
      <PageHeader title="My orders" />
      <RequireLogin><Orders /></RequireLogin>
      <RenderTag mode="CSR" owner="Member 2" />
    </div>
  );
}
