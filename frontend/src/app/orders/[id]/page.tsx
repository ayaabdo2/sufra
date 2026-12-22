import Link from 'next/link';
import { RenderTag } from '@/components/RenderTag';
import { serverGet, serverSession } from '@/lib/server';
import { OrderTracker } from './OrderTracker';

/** MEMBER 2 — SSR: rendered with the order's current status (login cookie read on the server), then long polling. */
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your order' };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { token } = await serverSession();
  if (!token) return <p className="text-muted"><Link href={`/login?next=/orders/${id}`} className="text-tomato underline">Log in</Link> to follow this order.</p>;
  const order = await serverGet<any>(`/api/orders/${id}`, { cache: 'no-store', token });
  if (!order) return <p className="text-muted">Order not found.</p>;
  return (
    <>
      <OrderTracker initial={order} />
      <RenderTag mode="SSR" detail="then long polling" owner="Member 2" />
    </>
  );
}
