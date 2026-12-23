import Link from 'next/link';
import { FoodImage } from '@/components/FoodImage';
import { restaurantPhoto } from '@/lib/photos';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { Stars } from '@/components/Stars';
import { serverGet } from '@/lib/server';
import { Mark } from '@/components/Mark';

/** MEMBER 5 — ISR: the ranking only needs to be roughly current, so it is regenerated at most once a minute. */
export const revalidate = 60;
export const metadata = { title: 'Top rated' };

export default async function TopRatedPage() {
  const [top, restaurants] = await Promise.all([serverGet<any[]>('/api/ratings/top?limit=10', { revalidate: 60 }), serverGet<any[]>('/api/restaurants', { revalidate: 60 })]);
  const color = Object.fromEntries((restaurants ?? []).map((r) => [r.slug, r.color]));
  return (
    <div className="max-w-3xl">
      <PageHeader title="Top rated" intro="Ranked by a Bayesian score: a 5.0 from two reviews does not beat a 4.6 from fifty. Regenerated at most once a minute." />
      <ol className="space-y-3">
        {(top ?? []).map((r, i) => (
          <li key={r.restaurantSlug}>
            <Link href={`/restaurants/${r.restaurantSlug}/reviews`} className="card group flex items-center gap-5 p-3 pr-5">
              <span className={`num display w-8 text-center text-2xl font-bold ${i < 3 ? 'text-ink' : 'text-muted/60'}`}>{i + 1}</span>
              <FoodImage photo={restaurantPhoto(r.restaurantSlug)} w={200} h={200} className="h-16 w-16 shrink-0 rounded-xl" zoom />
              <span className="flex-1">
                <b className="text-lg">{r.restaurantName}</b>
                <span className="block text-sm text-muted">{r.count} reviews, food {r.food}, delivery {r.delivery}</span>
              </span>
              <span className="text-right"><span className="num block text-2xl font-bold">{r.average.toFixed(1)}</span><Stars value={r.average} size="text-sm" /></span>
            </Link>
          </li>
        ))}
      </ol>
      {!top?.length ? <p className="text-muted">No ratings yet.</p> : null}
      <RenderTag mode="ISR" detail="revalidates every 60 s" owner="Member 5" />
    </div>
  );
}
