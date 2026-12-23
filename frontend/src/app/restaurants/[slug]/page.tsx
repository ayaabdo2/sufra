import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RenderTag } from '@/components/RenderTag';
import { CUISINE_LABEL } from '@/lib/format';
import { serverGet } from '@/lib/server';
import { LiveHeader, MenuItemButton } from './RestaurantLive';
import { FoodImage } from '@/components/FoodImage';
import { Stagger, StaggerItem } from '@/components/Motion';
import { dishPhoto } from '@/lib/photos';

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
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_17rem]">
        <div className="space-y-8">
          {(menu ?? []).map((group) => (
            <section key={group.section}>
              <h2 className="mb-3 text-xl font-semibold">{SECTION[group.section]}</h2>
              <Stagger className="grid gap-4 sm:grid-cols-2" gap={0.04}>
                {group.items.map((i: any) => (
                  <StaggerItem key={i.id} className={i.available ? '' : 'opacity-50'}>
                    <div className="group flex h-full gap-4 rounded-2xl bg-white p-3 ring-1 ring-line transition-shadow duration-300 hover:shadow-[0_16px_32px_-20px_rgba(15,23,40,.45)]">
                      <div className="flex min-w-0 flex-1 flex-col py-1 pl-1">
                        <b className="font-semibold leading-snug">{i.name}</b>
                        {i.popular ? <span className="pill mt-1 w-fit bg-[#fdf1d8] text-[#9a6400]">Popular</span> : null}
                        <span className="mt-1 line-clamp-2 text-[13px] text-muted">{i.description}</span>
                        <span className="num mt-auto pt-2 font-semibold">{i.priceLabel}</span>
                      </div>
                      <div className="relative shrink-0">
                        <FoodImage photo={dishPhoto(i.name, r.slug)} w={260} h={260} className="h-28 w-28 rounded-xl" zoom />
                        <span className="absolute -bottom-2 -right-2"><MenuItemButton item={i} restaurantName={r.name} disabled={!i.available || r.status === 'closed'} /></span>
                      </div>
                    </div>
                  </StaggerItem>
                ))}
              </Stagger>
            </section>
          ))}
        </div>
        <aside className="space-y-4">
          <div className="card sticky top-24 space-y-1 p-5 text-sm">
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
