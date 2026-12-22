'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { Stars } from '@/components/Stars';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';

function StarInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 text-sm text-muted">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} stars`} onClick={() => onChange(n)} className="px-0.5 text-3xl leading-none" style={{ color: n <= value ? '#f2b705' : '#d9ded5' }}>★</button>
        ))}
      </div>
    </div>
  );
}

function ReviewForm({ order, tags, onDone }: { order: any; tags: string[]; onDone: (r: any) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ stars: 5, food: 5, delivery: 5, comment: '', tags: [] as string[] });
  const [busy, setBusy] = useState(false);
  const toggle = (t: string) => setF((x) => ({ ...x, tags: x.tags.includes(t) ? x.tags.filter((y) => y !== t) : x.tags.length < 4 ? [...x.tags, t] : x.tags }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api('/api/reviews', { method: 'POST', json: { orderId: order.id, ...f, comment: f.comment || undefined } });
      toast({ title: 'Thanks for your review', body: `${order.restaurantName} is now rated ${r.rating?.average?.toFixed?.(1) ?? ''}.`, tone: 'success' });
      onDone(r.review);
    } catch (err: any) {
      toast({ title: 'Could not post the review', body: err.message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <p className="display text-xl font-bold">{order.restaurantName} <span className="text-base font-normal text-muted">order {order.code}, {order.items.map((l: any) => l.name).join(', ')}</span></p>
      <StarInput label="Overall" value={f.stars} onChange={(n) => setF({ ...f, stars: n })} />
      <StarInput label="Food" value={f.food} onChange={(n) => setF({ ...f, food: n })} />
      <StarInput label="Delivery" value={f.delivery} onChange={(n) => setF({ ...f, delivery: n })} />
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => <button type="button" key={t} onClick={() => toggle(t)} className={`pill border ${f.tags.includes(t) ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>{t}</button>)}
      </div>
      <textarea className="input" rows={2} maxLength={500} placeholder="What was good, what could be better? (optional)" value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} />
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Posting…' : 'Post review'}</button>
    </form>
  );
}

/** MEMBER 5 — CSR: delivered orders waiting for a review (Orders Service) and the reviews already written. */
function MyReviews() {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [mine, setMine] = useState<any[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  useEffect(() => {
    Promise.all([api<any[]>('/api/orders/me'), api<any[]>('/api/reviews/me'), api('/api/reviews/guidelines')]).then(([o, r, g]) => {
      setOrders(o);
      setMine(r);
      setTags(g.tags);
    });
  }, []);
  if (!orders) return <p className="text-muted">Loading…</p>;
  const reviewed = new Set(mine.map((r) => r.orderId));
  const waiting = orders.filter((o) => o.status === 'delivered' && !reviewed.has(o.id));
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <section>
        <h2 className="mb-3 text-2xl font-bold">Waiting for your review ({waiting.length})</h2>
        <div className="space-y-4">
          {waiting.map((o) => <ReviewForm key={o.id} order={o} tags={tags} onDone={(r) => setMine((m) => [r, ...m])} />)}
          {!waiting.length ? <p className="text-muted">Nothing to review. Delivered orders show up here.</p> : null}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-2xl font-bold">Your reviews</h2>
        <ul className="space-y-3">
          {mine.map((r) => (
            <li key={r.id} className="card p-4">
              <p className="flex items-center gap-2"><Link href={`/restaurants/${r.restaurantSlug}/reviews`} className="font-semibold underline">{r.restaurantName}</Link><Stars value={r.stars} size="text-sm" /><span className="ml-auto text-xs text-muted">{timeAgo(r.createdAt)}</span></p>
              {r.comment ? <p className="mt-1 text-muted">{r.comment}</p> : null}
              {r.reply ? <p className="mt-2 text-sm"><b>Restaurant replied:</b> {r.reply.text}</p> : null}
            </li>
          ))}
          {!mine.length ? <li className="text-muted">You have not written any reviews yet.</li> : null}
        </ul>
      </section>
    </div>
  );
}
export default function MyReviewsPage() {
  return (
    <div>
      <PageHeader title="My reviews" intro="Rate the food and the delivery of orders you received. Your review reaches the restaurant page within 5 seconds." />
      <RequireLogin><MyReviews /></RequireLogin>
      <RenderTag mode="CSR" owner="Member 5" />
    </div>
  );
}
