'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';

/** MEMBER 3 — CSR webhook inspector: every signed delivery in both directions, with redelivery. */
function Inspector() {
  const toast = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api<any[]>('/api/payments/admin/deliveries').then(setRows).catch(() => undefined);
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  const redeliver = async (paymentId: string) => {
    await api(`/api/payments/${paymentId}/redeliver`, { method: 'POST' });
    toast({ title: 'Webhook sent again', body: 'The receiver recognises the event id and ignores the duplicate.' });
    setTimeout(load, 800);
  };
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-paper text-muted"><tr><th className="p-3">When</th><th className="p-3">Direction</th><th className="p-3">Event</th><th className="p-3">Receiver</th><th className="p-3">Result</th><th className="p-3" /></tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map((w) => (
            <tr key={w.id}>
              <td className="whitespace-nowrap p-3 text-muted">{timeAgo(w.at)}</td>
              <td className="p-3">{w.direction === 'incoming' ? 'From provider' : 'To service'}</td>
              <td className="p-3"><Link href={`/payments/${w.paymentId}`} className="underline">{w.eventType}</Link></td>
              <td className="max-w-72 truncate p-3 text-muted" title={w.url}>{w.url}</td>
              <td className={`whitespace-nowrap p-3 font-semibold ${w.success ? 'text-molokhia' : 'text-tomato'}`}>{w.responseStatus ?? 'timeout'} <span className="font-normal text-muted">#{w.attempt}, {w.durationMs} ms</span></td>
              <td className="p-3">{w.direction === 'outgoing' ? <button className="btn btn-ghost text-xs" onClick={() => redeliver(w.paymentId)}>Send again</button> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default function WebhooksPage() {
  return (
    <div>
      <PageHeader title="Webhook inspector" intro="Signed HMAC-SHA256 deliveries between the payment provider, the Payments Service and the services that receive results. Refreshes every 5 seconds." />
      <RequireLogin roles={['admin']}><Inspector /></RequireLogin>
      <RenderTag mode="CSR" owner="Member 3" />
    </div>
  );
}
