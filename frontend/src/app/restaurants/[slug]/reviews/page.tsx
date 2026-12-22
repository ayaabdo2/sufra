import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';
import { ReviewsLive } from './ReviewsLive';

/** MEMBER 5 — SSR: reviews and the rating summary are rendered fresh on every request, then short polling keeps them current. */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await serverGet<any>(`/api/restaurants/${(await params).slug}`, { cache: 'no-store' });
  return { title: r ? `${r.name} reviews` : 'Reviews' };
}

export default async function ReviewsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [restaurant, feed, summary] = await Promise.all([
    serverGet<any>(`/api/restaurants/${slug}`, { cache: 'no-store' }),
    serverGet<any>(`/api/reviews/restaurant/${slug}?limit=30`, { cache: 'no-store' }),
    serverGet<any>(`/api/ratings/restaurant/${slug}`, { cache: 'no-store' }),
  ]);
  if (!restaurant) notFound();
  return (
    <div>
      <Link href={`/restaurants/${slug}`} className="text-muted hover:text-ink">← Back to {restaurant.name}</Link>
      <h1 className="mt-2 text-5xl font-extrabold">{restaurant.emoji} {restaurant.name} reviews</h1>
      <ReviewsLive slug={slug} initialFeed={feed} initialSummary={summary} />
      <RenderTag mode="SSR" detail="then short polling (ETag)" owner="Member 5" />
    </div>
  );
}
