import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';

/** MEMBER 6 — ISR: support load and response times, regenerated at most every 30 seconds. */
export const revalidate = 30;
export const metadata = { title: 'Support status' };

export default async function SupportStatusPage() {
  const s = await serverGet<any>('/api/support/stats', { revalidate: 30 });
  const max = Math.max(1, ...(s?.byCategory ?? []).map((c: any) => c.count));
  return (
    <div>
      <PageHeader title="Support status" intro="How busy the support team is right now. Regenerated at most every 30 seconds." />
      {s ? (
        <>
          <dl className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['Open tickets', s.open],
              ['Being handled', s.inProgress],
              ['Resolved today', s.resolvedToday],
              ['First answer', `${s.averageFirstResponseMinutes} min`],
              ['Answered on time', `${s.withinSla}%`],
            ].map(([k, v]) => (
              <div key={k} className="card p-5"><dt className="text-sm text-muted">{k}</dt><dd className="num mt-1 text-4xl font-bold">{v}</dd></div>
            ))}
          </dl>
          <h2 className="mb-4 mt-12 text-3xl font-bold">Tickets by reason</h2>
          <div className="max-w-2xl space-y-3">
            {s.byCategory.map((c: any) => (
              <div key={c.category} className="flex items-center gap-3">
                <span className="w-36">{c.label}</span>
                <div className="h-3 flex-1 rounded-full bg-line"><div className="h-3 rounded-full bg-nile" style={{ width: `${(c.count / max) * 100}%` }} /></div>
                <span className="num w-8 text-right">{c.count}</span>
              </div>
            ))}
          </div>
          <p className="mt-8 text-sm text-muted">Generated {new Date(s.generatedAt).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' })} Cairo time.</p>
        </>
      ) : <p className="text-muted">Status is unavailable right now.</p>}
      <RenderTag mode="ISR" detail="revalidates every 30 s" owner="Member 6" />
    </div>
  );
}
