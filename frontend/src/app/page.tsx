import Link from 'next/link';
import { LiveCity, LiveRestaurantList } from '@/components/LiveRestaurants';
import { RenderTag } from '@/components/RenderTag';
import { CUISINE_EMOJI, CUISINE_LABEL } from '@/lib/format';
import { serverGet } from '@/lib/server';

/** Home — ISR (rebuilt in the background every 30 s); the map and the list then stay live over SSE. */
export const revalidate = 30;

export default async function Home() {
  const [restaurants, offers, popular] = await Promise.all([
    serverGet<any[]>('/api/restaurants', { revalidate: 30 }),
    serverGet<any[]>('/api/promotions', { revalidate: 30 }),
    serverGet<any>('/api/orders/stats/popular', { revalidate: 30 }),
  ]);
  const list = restaurants ?? [];
  return (
    <div className="space-y-14">
      <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <h1 className="text-5xl font-extrabold leading-[0.95] sm:text-7xl">Cairo’s kitchens, live.</h1>
          <p className="mt-5 max-w-md text-lg text-muted">See which restaurants are open or slammed right now, order in a few taps, and watch your courier cross the Nile to your door.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {Object.keys(CUISINE_LABEL).map((c) => (
              <Link key={c} href={`/restaurants?cuisine=${c}`} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium hover:border-ink">{CUISINE_EMOJI[c]} {CUISINE_LABEL[c]}</Link>
            ))}
          </div>
          <div className="mt-8 flex gap-3">
            <Link href="/restaurants" className="btn btn-primary">Browse restaurants</Link>
            <Link href="/offers" className="btn btn-ghost">Today’s offers</Link>
          </div>
        </div>
        {list.length ? <LiveCity initial={list} /> : <p className="text-muted">Start the backend and run the seed script to see restaurants.</p>}
      </section>

      {offers?.length ? (
        <section>
          <h2 className="mb-4 text-3xl font-bold">Codes you can use today</h2>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {offers.map((o) => (
              <Link key={o.code} href={`/offers/${o.code}`} className="min-w-64 rounded-2xl p-4 text-white" style={{ background: o.color }}>
                <p className="text-2xl">{o.emoji}</p>
                <p className="display mt-1 text-xl font-bold">{o.title}</p>
                <p className="mt-2 inline-block rounded-md border border-dashed border-white/70 px-2 font-mono text-sm">{o.code}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-4 flex items-end justify-between"><h2 className="text-3xl font-bold">Open now</h2><Link href="/restaurants" className="text-sm font-semibold underline">See all {list.length}</Link></div>
        <LiveRestaurantList initial={list} limit={6} />
      </section>

      {popular?.topDishes?.length ? (
        <section>
          <div className="mb-4 flex items-end justify-between"><h2 className="text-3xl font-bold">What Cairo is ordering</h2><Link href="/popular" className="text-sm font-semibold underline">This week’s numbers</Link></div>
          <ol className="grid gap-x-8 sm:grid-cols-2">
            {popular.topDishes.slice(0, 6).map((d: any, i: number) => (
              <li key={d.menuItemId} className="flex items-center gap-3 border-b border-line py-3">
                <span className="display w-6 text-xl font-bold text-muted">{i + 1}</span>
                <span className="text-2xl">{d.emoji}</span>
                <Link href={`/restaurants/${d.restaurantSlug}`} className="flex-1"><b>{d.name}</b><span className="block text-sm text-muted">{d.restaurantName}</span></Link>
                <span className="num text-sm text-muted">{d.qty} ordered</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      <RenderTag mode="ISR" detail="every 30 s, map live via SSE" owner="Shared + Member 1" />
    </div>
  );
}
