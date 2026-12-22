import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';

/** MEMBER 7 — ISR: live offers, regenerated at most every 60 seconds (new offers also arrive instantly over SSE). */
export const revalidate = 60;
export const metadata = { title: 'Offers' };

export default async function OffersPage() {
  const offers = (await serverGet<any[]>('/api/promotions', { revalidate: 60 })) ?? [];
  return (
    <div>
      <PageHeader title="Offers" intro="Type the code in your cart. Each code works once per customer. New offers also pop up in your notifications the moment they start." />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {offers.map((o) => (
          <Link key={o.code} href={`/offers/${o.code}`} className="group relative overflow-hidden rounded-3xl p-6 text-white transition-transform hover:-translate-y-0.5" style={{ background: o.color }}>
            <span className="absolute -right-4 -top-6 text-[7rem] opacity-25" aria-hidden>{o.emoji}</span>
            <p className="display relative text-3xl font-extrabold">{o.title}</p>
            <p className="relative mt-2 opacity-90">{o.description}</p>
            <div className="relative mt-6 flex items-center justify-between">
              <span className="rounded-lg border-2 border-dashed border-white/70 px-3 py-1 font-mono text-lg font-bold tracking-wider">{o.code}</span>
              <span className="text-sm opacity-90">{o.soldOut ? 'All used up' : `Ends in ${o.endsIn}`}</span>
            </div>
          </Link>
        ))}
      </div>
      {!offers.length ? <p className="text-muted">No offers running right now.</p> : null}
      <RenderTag mode="ISR" detail="revalidates every 60 s" owner="Member 7" />
    </div>
  );
}
