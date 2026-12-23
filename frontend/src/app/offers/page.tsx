import Link from 'next/link';
import { FoodImage } from '@/components/FoodImage';
import { restaurantPhoto } from '@/lib/photos';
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
          <Link key={o.code} href={`/offers/${o.code}`} className="group relative flex min-h-64 flex-col justify-end overflow-hidden rounded-2xl p-6 text-white shadow-[0_18px_36px_-22px_rgba(15,23,40,.6)]">
            <FoodImage photo={o.restaurantSlug ? restaurantPhoto(o.restaurantSlug) : (['burger', 'pizza', 'konafa', 'grill', 'salad'] as const)[o.code.length % 5]} w={700} h={500} className="absolute inset-0 h-full w-full" zoom />
            <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/5" />
            <p className="display relative text-2xl font-bold">{o.title}</p>
            <p className="relative mt-2 opacity-90">{o.description}</p>
            <div className="relative mt-6 flex items-center justify-between">
              <span className="rounded-md border border-dashed border-white/60 bg-white/10 px-3 py-1 font-mono text-[15px] font-bold tracking-wider">{o.code}</span>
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
