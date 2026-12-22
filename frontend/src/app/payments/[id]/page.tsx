import Link from 'next/link';
import { RenderTag } from '@/components/RenderTag';
import { egp } from '@/lib/format';
import { serverGet, serverSession } from '@/lib/server';
import { RefreshWhilePending } from './RefreshWhilePending';

/**
 * MEMBER 3 — SSR: a receipt is personal and must be exact at request time, so it is rendered on the
 * server with the customer's token (read from the cookie). It also shows the payment's webhook timeline.
 */
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Payment' };

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { token } = await serverSession();
  if (!token) return <p className="text-muted"><Link href={`/login?next=/payments/${id}`} className="text-tomato underline">Log in</Link> to see this payment.</p>;
  const p = await serverGet<any>(`/api/payments/${id}`, { cache: 'no-store', token });
  if (!p) return <p className="text-muted">Payment not found.</p>;
  const [title, tone] = p.status === 'succeeded' ? ['Paid', 'text-molokhia'] : p.status === 'failed' ? ['Declined', 'text-tomato'] : ['Confirming…', 'text-[#8a6300]'];
  const next = p.purpose === 'order' ? [`/orders/${p.referenceIds?.[0]}`, 'Follow my order'] : ['/wallet', 'Back to my wallet'];
  return (
    <div className="mx-auto max-w-3xl">
      <p className={`display text-7xl font-extrabold ${tone}`}>{title}</p>
      <p className="mt-2 text-xl">{p.description}</p>
      <dl className="card mt-6 grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        <div><dt className="text-sm text-muted">Amount</dt><dd className="num text-3xl font-bold">{egp(p.amount)}</dd></div>
        <div><dt className="text-sm text-muted">Reference</dt><dd className="font-semibold">{p.reference}</dd></div>
        <div><dt className="text-sm text-muted">Card</dt><dd>{p.cardLast4 ? `•••• ${p.cardLast4}` : '—'}</dd></div>
        <div><dt className="text-sm text-muted">Provider transaction</dt><dd className="break-all text-sm">{p.providerTxnId ?? '—'}</dd></div>
      </dl>
      {p.status === 'pending' ? <RefreshWhilePending /> : <Link href={next[0]} className="btn btn-primary mt-6">{next[1]}</Link>}

      <h2 className="mb-2 mt-12 text-3xl font-bold">Webhook timeline</h2>
      <p className="mb-4 text-muted">Signed messages exchanged for this payment, oldest first.</p>
      <ol className="space-y-3">
        {p.webhooks.map((w: any) => (
          <li key={w.id} className="card p-4">
            <p className="flex flex-wrap items-center gap-3">
              <span className="pill" style={w.direction === 'incoming' ? { background: '#e1edf8', color: '#1f5a94' } : { background: '#fff3c4', color: '#8a6300' }}>{w.direction === 'incoming' ? 'Provider → Payments' : 'Payments → receiver'}</span>
              <b>{w.eventType}</b>
              <span className={w.success ? 'font-semibold text-molokhia' : 'font-semibold text-tomato'}>{w.responseStatus ?? 'no response'}</span>
              <span className="text-sm text-muted">attempt {w.attempt}, {w.durationMs} ms</span>
            </p>
            <p className="mt-1 break-all text-xs text-muted">{w.url}</p>
            {w.signature ? <p className="mt-1 break-all font-mono text-xs text-muted">{w.signature}</p> : null}
          </li>
        ))}
        {!p.webhooks.length ? <li className="text-muted">No webhooks yet. They arrive about a second after paying.</li> : null}
      </ol>
      <RenderTag mode="SSR" detail="per request, uses the login cookie" owner="Member 3" />
    </div>
  );
}
