import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { Stars } from '@/components/Stars';
import { serverGet } from '@/lib/server';

/** MEMBER 5 — ISR: the ranking only needs to be roughly current, so it is regenerated at most once a minute. */
export const revalidate = 60;
export const metadata = { title: 'Top rated' };

export default async function TopRatedPage() {
  const [top, restaurants] = await Promise.all([serverGet<any[]>('/api/ratings/top?limit=10', { revalidate: 60 }), serverGet<any[]>('/api/restaurants', { revalidate: 60 })]);
  const emoji = Object.fromEntries((restaurants ?? []).map((r) => [r.slug, r.emoji]));
  return (
    <div className="max-w-3xl">
      <PageHeader title="Top rated" intro="Ranked by a Bayesian score: a 5.0 from two reviews does not beat a 4.6 from fifty. Regenerated at most once a minute." />
      <ol className="space-y-3">
        {(top ?? []).map((r, i) => (
          <li key={r.restaurantSlug}>
            <Link href={`/restaurants/${r.restaurantSlug}/reviews`} className="card flex items-center gap-5 p-4 hover:border-ink">
              <span className={`num display w-10 text-center text-3xl font-extrabold ${i < 3 ? 'text-tomato' : 'text-muted'}`}>{i + 1}</span>
              <span className="text-4xl">{emoji[r.restaurantSlug] ?? '🍽️'}</span>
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
