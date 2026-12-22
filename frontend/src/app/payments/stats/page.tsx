import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { egp } from '@/lib/format';
import { serverGet } from '@/lib/server';

/** MEMBER 3 — ISR: platform-wide payment numbers, regenerated at most once a minute. */
export const revalidate = 60;
export const metadata = { title: 'Payment stats' };

const LABEL: Record<string, string> = { order: 'Food orders', wallet_topup: 'Wallet top-ups' };

export default async function StatsPage() {
  const s = await serverGet<any>('/api/payments/stats/public', { revalidate: 60 });
  return (
    <div>
      <PageHeader title="Payments at a glance" intro="Totals across Sufra. This page is regenerated at most once a minute." />
      {s ? (
        <>
          <dl className="grid gap-6 sm:grid-cols-4">
            <div className="card p-5"><dt className="text-muted">Collected</dt><dd className="num mt-1 text-4xl font-bold text-molokhia">{egp(s.volume)}</dd></div>
            <div className="card p-5"><dt className="text-muted">Payments</dt><dd className="num mt-1 text-4xl font-bold">{s.totalPayments}</dd></div>
            <div className="card p-5"><dt className="text-muted">Declined</dt><dd className="num mt-1 text-4xl font-bold">{s.failedPayments}</dd></div>
            <div className="card p-5"><dt className="text-muted">Webhooks delivered</dt><dd className="num mt-1 text-4xl font-bold">{s.webhookSuccessRate}%</dd></div>
          </dl>
          <h2 className="mb-4 mt-12 text-3xl font-bold">By purpose</h2>
          <div className="max-w-2xl space-y-4">
            {s.byPurpose.map((p: any) => (
              <div key={p.purpose}>
                <div className="flex justify-between"><span>{LABEL[p.purpose] ?? p.purpose} ({p.count})</span><span className="num font-semibold">{egp(p.volume)}</span></div>
                <div className="mt-1 h-3 rounded-full bg-line"><div className="h-3 rounded-full bg-molokhia" style={{ width: `${s.volume ? (p.volume / s.volume) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="mt-8 text-sm text-muted">Generated {new Date(s.generatedAt).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' })} Cairo time.</p>
        </>
      ) : <p className="text-muted">Stats are unavailable right now; the next regeneration will try again.</p>}
      <RenderTag mode="ISR" detail="revalidates every 60 s" owner="Member 3" />
    </div>
  );
}
