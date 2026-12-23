'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Empty } from '@/components/Empty';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { api } from '@/lib/api';
import { egp, timeAgo } from '@/lib/format';
import { clean } from '@/lib/format';
import { FoodImage } from '@/components/FoodImage';
import { restaurantPhoto } from '@/lib/photos';

/** MEMBER 2 — CSR: the customer's order history. */
function Orders() {
  const [orders, setOrders] = useState<any[] | null>(null);
  useEffect(() => {
    api<any[]>('/api/orders/me').then(setOrders);
  }, []);
  if (!orders) return <p className="text-muted">Loading…</p>;
  if (!orders.length) return <Empty title="No orders yet"><Link href="/restaurants" className="text-tomato underline">Order something</Link></Empty>;
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-white">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={['picked_up'].includes(o.status) ? `/track/${o.id}` : `/orders/${o.id}`} className="group flex items-center gap-4 p-4 hover:bg-paper">
            <FoodImage photo={restaurantPhoto(o.restaurantSlug)} w={160} h={160} className="h-14 w-14 shrink-0 rounded-xl" zoom />
            <span className="display w-16 text-lg font-bold">{o.code}</span>
            <span className="flex-1"><b>{o.restaurantName}</b><span className="block text-sm text-muted">{o.items.map((l: any) => `${l.qty}× ${l.name}`).join(', ')}</span></span>
            <span className="text-right text-sm"><span className="block font-semibold">{clean(o.statusText)}</span><span className="text-muted">{timeAgo(o.createdAt)} · {egp(o.total)}</span></span>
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
