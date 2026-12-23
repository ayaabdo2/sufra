'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { clean } from '@/lib/format';

const CATEGORIES = [
  ['late', 'Late delivery'], ['missing_item', 'Missing item'], ['wrong_item', 'Wrong item'], ['quality', 'Food quality'], ['payment', 'Payment problem'], ['other', 'Something else'],
];
const STATUS: Record<string, [string, string, string]> = { open: ['#fff3c4', '#8a6300', 'Waiting'], in_progress: ['#e1edf8', '#1f5a94', 'In progress'], resolved: ['#e3f1e5', '#2f6b3a', 'Resolved'] };

/** MEMBER 6 — CSR: the customer's tickets, and a form that opens a new one (linked to an order from Member 2). */
function Tickets() {
  const toast = useToast();
  const router = useRouter();
  const prefill = useSearchParams().get('order') ?? '';
  const [tickets, setTickets] = useState<any[] | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [f, setF] = useState({ orderId: prefill, category: 'missing_item', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<any[]>('/api/support/tickets/me').then(setTickets);
    api<any[]>('/api/orders/me').then(setOrders);
  }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const t = await api('/api/support/tickets', { method: 'POST', json: { ...f, orderId: f.orderId || undefined } });
      router.push(`/support/tickets/${t.id}`);
    } catch (err: any) {
      toast({ title: 'Could not open the ticket', body: err.message, tone: 'error' });
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
      <form onSubmit={submit} className="card space-y-4 self-start p-6">
        <p className="display text-2xl font-bold">Open a ticket</p>
        <label className="block">Which order?
          <select className="input mt-1" value={f.orderId} onChange={set('orderId')}>
            <option value="">Not about an order</option>
            {orders.map((o) => <option key={o.id} value={o.id}>{o.code}, {o.restaurantName} ({clean(o.statusText)})</option>)}
          </select>
        </label>
        <fieldset>
          <legend>What went wrong?</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {CATEGORIES.map(([v, l]) => <button type="button" key={v} onClick={() => setF({ ...f, category: v })} className={`pill border ${f.category === v ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>{l}</button>)}
          </div>
        </fieldset>
        <label className="block">Subject<input className="input mt-1" required minLength={5} maxLength={120} placeholder="The drink was missing" value={f.subject} onChange={set('subject')} /></label>
        <label className="block">Tell us more<textarea className="input mt-1" required minLength={2} maxLength={1000} rows={3} value={f.message} onChange={set('message')} /></label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Opening…' : 'Open ticket and chat'}</button>
      </form>
      <section>
        <h2 className="mb-3 text-2xl font-bold">Your tickets</h2>
        {!tickets ? <p className="text-muted">Loading…</p> : null}
        <ul className="space-y-3">
          {(tickets ?? []).map((t) => {
            const [bg, fg, label] = STATUS[t.status];
            return (
              <li key={t.id}>
                <Link href={`/support/tickets/${t.id}`} className="card flex items-center gap-4 p-4">
                  <span className="flex-1"><b>{t.subject}</b><span className="block text-sm text-muted">{t.code}, {t.categoryLabel}{t.orderCode ? `, order ${t.orderCode}` : ''}, {timeAgo(t.createdAt)}</span></span>
                  {t.refundAmount ? <span className="text-sm font-semibold text-molokhia">EGP {t.refundAmount} refunded</span> : null}
                  <span className="pill" style={{ background: bg, color: fg }}>{label}</span>
                </Link>
              </li>
            );
          })}
          {tickets && !tickets.length ? <li className="text-muted">No tickets. We hope it stays that way.</li> : null}
        </ul>
      </section>
    </div>
  );
}
export default function TicketsPage() {
  return (
    <div>
      <PageHeader title="Support tickets" intro="Each ticket opens a live chat with our support team." />
      <RequireLogin><Suspense><Tickets /></Suspense></RequireLogin>
      <RenderTag mode="CSR" owner="Member 6" />
    </div>
  );
}
