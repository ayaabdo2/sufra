import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';

/** MEMBER 2 — ISR: weekly order statistics are expensive to compute and not personal: regenerate once a minute. */
export const revalidate = 60;
export const metadata = { title: 'Popular this week' };

export default async function PopularPage() {
  const p = await serverGet<any>('/api/orders/stats/popular', { revalidate: 60 });
  if (!p) return <p className="text-muted">Statistics are unavailable right now.</p>;
  const max = Math.max(1, ...p.topDishes.map((d: any) => d.qty));
  return (
    <div>
      <PageHeader title="Popular this week" intro="What Cairo ordered on Sufra in the last 7 days." />
      <dl className="mb-10 grid gap-6 sm:grid-cols-3">
        <div className="card p-5"><dt className="text-muted">Orders</dt><dd className="display text-5xl font-extrabold">{p.ordersThisWeek}</dd></div>
        <div className="card p-5"><dt className="text-muted">Delivered</dt><dd className="display text-5xl font-extrabold">{p.deliveredThisWeek}</dd></div>
        <div className="card p-5"><dt className="text-muted">Average order to door</dt><dd className="display text-5xl font-extrabold">{p.averageDeliveryMinutes ? <>{p.averageDeliveryMinutes}<span className="text-xl"> min</span></> : '–'}</dd></div>
      </dl>
      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 text-2xl font-bold">Top dishes</h2>
          <ul className="space-y-3">
            {p.topDishes.map((d: any) => (
              <li key={d.menuItemId}>
                <div className="flex justify-between text-sm"><span>{d.emoji} <b>{d.name}</b> <span className="text-muted">· {d.restaurantName}</span></span><span className="num">{d.qty}</span></div>
                <div className="mt-1 h-2.5 rounded-full bg-line"><div className="h-2.5 rounded-full bg-tomato" style={{ width: `${(d.qty / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="mb-3 text-2xl font-bold">Busiest kitchens</h2>
          <ol className="space-y-2">{p.topRestaurants.map((r: any, i: number) => <li key={r.slug} className="card flex items-center gap-3 p-3"><span className="display w-6 text-xl font-bold text-muted">{i + 1}</span><Link href={`/restaurants/${r.slug}`} className="flex-1 font-semibold">{r.name}</Link><span className="text-sm text-muted">{r.orders} orders</span></li>)}</ol>
        </section>
      </div>
      <p className="mt-8 text-sm text-muted">Generated {new Date(p.generatedAt).toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo' })} Cairo time, refreshed at most once a minute.</p>
      <RenderTag mode="ISR" detail="revalidates every 60 s" owner="Member 2" />
    </div>
  );
}
