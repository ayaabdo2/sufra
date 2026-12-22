import { Suspense } from 'react';
import Link from 'next/link';
import { Empty } from '@/components/Empty';
import { FilterableRestaurants } from '@/components/FilterableRestaurants';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';

/**
 * MEMBER 1 — ISR: the restaurant list is cached as static HTML and regenerated in the background every 30 s.
 * The cuisine filter runs in the browser (so the page stays static) and live status/ETA arrive over SSE.
 */
export const revalidate = 30;
export const metadata = { title: 'Restaurants' };

export default async function RestaurantsPage() {
  const list = (await serverGet<any[]>('/api/restaurants', { revalidate: 30 })) ?? [];
  return (
    <div>
      <PageHeader title="Restaurants" intro="Status, delivery time and rating update live while you browse.">
        <Link href="/cuisines" className="btn btn-ghost">All cuisines</Link>
      </PageHeader>
      {list.length ? (
        <Suspense>
          <FilterableRestaurants initial={list} />
        </Suspense>
      ) : (
        <Empty title="No restaurants yet">Start the backend; this page refreshes within 30 seconds.</Empty>
      )}
      <RenderTag mode="ISR" detail="revalidates every 30 s + SSE" owner="Member 1" />
    </div>
  );
}
