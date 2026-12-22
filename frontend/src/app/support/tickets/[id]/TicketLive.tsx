'use client';
import Link from 'next/link';
import { useState } from 'react';
import { SupportChat } from '@/components/SupportChat';
import { api } from '@/lib/api';
import { clock, egp } from '@/lib/format';

export function TicketLive({ initial }: { initial: any }) {
  const [t, setT] = useState(initial);
  // a system message (agent joined, refund, resolved) means the ticket changed: fetch it again
  const refresh = () => api(`/api/support/tickets/${t.id}`).then(setT).catch(() => undefined);
  const steps = [
    ['Opened', t.createdAt],
    ['Agent answered', t.firstResponseAt],
    ['Resolved', t.resolvedAt],
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
      <aside>
        <Link href="/support/tickets" className="text-muted hover:text-ink">← All tickets</Link>
        <p className="mt-3 text-muted">{t.code}, {t.categoryLabel}{t.priority === 'high' ? ', high priority' : ''}</p>
        <h1 className="mt-1 text-4xl font-extrabold">{t.subject}</h1>
        {t.orderCode ? <p className="mt-2">About order <Link href={`/orders/${t.orderId}`} className="underline">{t.orderCode}</Link> from {t.restaurantName}</p> : null}
        <ol className="mt-6 space-y-3 border-l-2 border-line pl-5">
          {steps.map(([label, at]) => (
            <li key={label} className="relative">
              <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ${at ? 'bg-molokhia' : 'bg-line'}`} />
              <b className={at ? '' : 'text-muted'}>{label}</b> <span className="text-sm text-muted">{at ? clock(at) : ''}</span>
            </li>
          ))}
        </ol>
        {t.assignee ? <p className="mt-6">Handled by <b>{t.assignee.name}</b></p> : <p className="mt-6 text-muted">Answer expected by {clock(t.slaDueAt)}.</p>}
        {t.refundAmount ? <p className="mt-3 rounded-xl bg-[#e3f1e5] p-3 font-semibold text-molokhia">{egp(t.refundAmount)} refunded to your wallet</p> : null}
      </aside>
      <SupportChat ticketId={t.id} onSystemMessage={refresh} disabled={t.status === 'resolved'} />
    </div>
  );
}
