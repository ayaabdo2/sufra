import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RenderTag } from '@/components/RenderTag';
import { CUISINE_LABEL } from '@/lib/format';
import { serverGet } from '@/lib/server';
import { LiveHeader, MenuItemButton } from './RestaurantLive';

/**
 * MEMBER 1 — SSR: the restaurant page is rendered on each request (current status, ETA and menu availability),
 * then the header stays live over SSE and dishes are added to the cart client-side.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await serverGet<any>(`/api/restaurants/${(await params).slug}`, { cache: 'no-store' });
  return { title: r?.name ?? 'Restaurant' };
}

const SECTION: Record<string, string> = { mains: 'Mains', sides: 'Sides', drinks: 'Drinks', desserts: 'Desserts' };

export default async function RestaurantPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [r, menu] = await Promise.all([serverGet<any>(`/api/restaurants/${slug}`, { cache: 'no-store' }), serverGet<any[]>(`/api/menus/restaurant/${slug}`, { cache: 'no-store' })]);
  if (!r) notFound();
  return (
    <div>
      <LiveHeader initial={r} />
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_17rem]">
        <div className="space-y-8">
          {(menu ?? []).map((group) => (
            <section key={group.section}>
              <h2 className="mb-3 text-2xl font-bold">{SECTION[group.section]}</h2>
              <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
                {group.items.map((i: any) => (
                  <li key={i.id} className={`flex items-center gap-4 p-4 ${i.available ? '' : 'opacity-50'}`}>
                    <span className="text-3xl">{i.emoji}</span>
                    <span className="flex-1"><b>{i.name}</b>{i.popular ? <span className="pill ml-2 bg-[#fff3c4] text-[#8a6300]">Popular</span> : null}<span className="block text-sm text-muted">{i.description}</span></span>
                    <span className="num font-semibold">{i.priceLabel}</span>
                    <MenuItemButton item={i} restaurantName={r.name} disabled={!i.available || r.status === 'closed'} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <aside className="space-y-4">
          <div className="card p-5 text-sm">
            <p><b>Cuisine</b> {CUISINE_LABEL[r.cuisine]}</p>
            <p><b>Address</b> {r.address}, {r.area}</p>
            <p><b>Delivery fee</b> EGP {r.deliveryFee}</p>
            <p><b>Minimum order</b> EGP {r.minOrder}</p>
          </div>
          <Link href={`/restaurants/${r.slug}/reviews`} className="btn btn-ghost w-full">Read reviews ({r.rating.count})</Link>
          <Link href="/cart" className="btn btn-dark w-full">Go to cart</Link>
        </aside>
      </div>
      <RenderTag mode="SSR" detail="then live status via SSE" owner="Member 1" />
    </div>
  );
}
