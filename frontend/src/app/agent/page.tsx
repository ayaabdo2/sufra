'use client';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { SupportChat } from '@/components/SupportChat';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { egp, timeAgo } from '@/lib/format';

const PRIORITY: Record<string, string> = { high: '#e5372a', normal: '#f2b705', low: '#9aa59d' };

/** MEMBER 6 — CSR agent desk: queue ordered by priority and SLA, live chat, refund to wallet (Member 3), resolve. */
function Desk() {
  const toast = useToast();
  const [status, setStatus] = useState<'open' | 'in_progress' | 'resolved'>('open');
  const [queue, setQueue] = useState<any[]>([]);
  const [sel, setSel] = useState<any>(null);
  const [refund, setRefund] = useState({ amount: 30, reason: '' });

  const load = () => api<any[]>(`/api/support/queue?status=${status}`).then(setQueue).catch(() => undefined);
  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  const reloadSel = () => sel && api(`/api/support/tickets/${sel.id}`).then(setSel);

  async function act(path: string, json?: unknown, done?: string) {
    try {
      const t = await api(`/api/support/tickets/${sel.id}/${path}`, { method: 'POST', json });
      setSel(t);
      if (path === 'assign') setStatus('in_progress'); // follow the ticket to its new tab
      else load();
      if (done) toast({ title: done, tone: 'success' });
    } catch (e: any) {
      toast({ title: 'Action failed', body: e.message, tone: 'error' });
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
      <section>
        <div className="mb-3 flex gap-1">
          {(['open', 'in_progress', 'resolved'] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={`btn text-sm ${status === s ? 'btn-dark' : 'btn-ghost'}`}>{s === 'open' ? 'Waiting' : s === 'in_progress' ? 'In progress' : 'Resolved'}</button>
          ))}
        </div>
        <ul className="space-y-2">
          {queue.map((t) => (
            <li key={t.id}>
              <button onClick={() => setSel(t)} className={`card w-full p-3 text-left hover:border-ink ${sel?.id === t.id ? 'border-ink' : ''}`}>
                <p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: PRIORITY[t.priority] }} /><b className="flex-1 truncate">{t.subject}</b><span className="text-xs text-muted">{t.code}</span></p>
                <p className="mt-1 text-sm text-muted">{t.userName}, {t.categoryLabel}, {timeAgo(t.createdAt)}</p>
                {t.status !== 'resolved' && t.slaMinutesLeft !== null ? (
                  <p className={`mt-1 text-xs font-semibold ${t.slaBreached ? 'text-tomato' : 'text-molokhia'}`}>{t.slaBreached ? `Answer overdue by ${Math.abs(t.slaMinutesLeft)} min` : `Answer within ${t.slaMinutesLeft} min`}</p>
                ) : null}
              </button>
            </li>
          ))}
          {!queue.length ? <li className="text-muted">Nothing here.</li> : null}
        </ul>
      </section>
      <section>
        {sel ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1"><p className="text-sm text-muted">{sel.code}{sel.orderCode ? `, order ${sel.orderCode} from ${sel.restaurantName}` : ''}</p><p className="display text-2xl font-bold">{sel.subject}</p></div>
              {sel.status === 'open' ? <button className="btn btn-dark" onClick={() => act('assign', undefined, 'Ticket assigned to you')}>Take this ticket</button> : null}
              {sel.status === 'in_progress' ? <button className="btn btn-ghost" onClick={() => act('resolve', undefined, 'Ticket resolved')}>Resolve</button> : null}
            </div>
            {sel.status === 'in_progress' ? (
              <form className="card flex flex-wrap items-end gap-2 p-3" onSubmit={(e) => { e.preventDefault(); act('refund', refund, `Refunded ${egp(refund.amount)} to the wallet`); }}>
                <label className="w-28 text-sm">Refund (EGP)<input type="number" min={1} max={5000} className="input mt-1" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: Number(e.target.value) })} /></label>
                <label className="flex-1 text-sm">Reason<input className="input mt-1" required maxLength={120} placeholder="Missing drink" value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} /></label>
                <button className="btn btn-primary">Refund to wallet</button>
                {sel.refundAmount ? <p className="w-full text-sm text-molokhia">Already refunded {egp(sel.refundAmount)}.</p> : null}
              </form>
            ) : null}
            <SupportChat key={sel.id} ticketId={sel.id} onSystemMessage={reloadSel} disabled={sel.status === 'resolved'} />
          </div>
        ) : <div className="card grid h-80 place-items-center text-muted">Pick a ticket from the queue.</div>}
      </section>
    </div>
  );
}
export default function AgentPage() {
  return (
    <div>
      <PageHeader title="Support desk" intro="High priority first, then by how close the answer deadline is. Chats are live over WebSockets." />
      <RequireLogin roles={['staff', 'admin']}><Desk /></RequireLogin>
      <RenderTag mode="CSR" detail="+ WebSockets" owner="Member 6" />
    </div>
  );
}
