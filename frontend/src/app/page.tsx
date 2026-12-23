import Link from 'next/link';
import { LiveCity, LiveRestaurantList } from '@/components/LiveRestaurants';
import { RenderTag } from '@/components/RenderTag';
import { CUISINE_LABEL } from '@/lib/format';
import { serverGet } from '@/lib/server';
import { FoodImage } from '@/components/FoodImage';
import { CountUp, Float, Lift, Reveal, Stagger, StaggerItem } from '@/components/Motion';
import { cuisinePhoto, dishPhoto, restaurantPhoto } from '@/lib/photos';

/** Home — ISR (rebuilt in the background every 30 s); the map and the list then stay live over SSE. */
export const revalidate = 30;

export default async function Home() {
  const [restaurants, offers, popular] = await Promise.all([
    serverGet<any[]>('/api/restaurants', { revalidate: 30 }),
    serverGet<any[]>('/api/promotions', { revalidate: 30 }),
    serverGet<any>('/api/orders/stats/popular', { revalidate: 30 }),
  ]);
  const list = restaurants ?? [];
  const open = list.filter((r) => r.status !== 'closed').length;
  const offerPhoto = (o: any) => (o.restaurantSlug ? restaurantPhoto(o.restaurantSlug) : (['burger', 'pizza', 'konafa', 'grill', 'salad'] as const)[o.code.length % 5]);
  return (
    <div className="space-y-24">
      {/* HERO: real food, floating live cards */}
      <section className="relative grid items-center gap-14 pt-2 lg:grid-cols-[1fr_1.05fr]">
        <Reveal>
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-[13px] font-medium text-muted shadow-sm">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-mustard" />{open} kitchens open in Cairo right now
          </p>
          <h1 className="text-[48px] font-bold leading-[1.02] tracking-[-0.03em] sm:text-[68px]">Cairo’s kitchens,<br />live.</h1>
          <p className="mt-6 max-w-md text-[18px] leading-relaxed text-muted">See which restaurants are open or slammed right now, order in a few taps, and follow your courier across the Nile to your door.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/restaurants" className="btn btn-primary px-6 py-3 text-[15px] shadow-[0_10px_24px_-10px_rgba(11,93,94,.7)]">Order now</Link>
            <Link href="/offers" className="btn btn-ghost px-6 py-3 text-[15px]">Today’s offers</Link>
          </div>
          <dl className="mt-12 flex gap-10">
            {[[list.length, 'restaurants'], [8, 'couriers on the map'], [5, 'real-time channels']].map(([n, l]) => (
              <div key={l as string}><dt className="display num text-[30px] font-bold leading-none"><CountUp value={n as number} /></dt><dd className="mt-1.5 text-[13px] text-muted">{l}</dd></div>
            ))}
          </dl>
        </Reveal>

        <div className="relative h-[520px] sm:h-[560px]">
          <Float className="absolute left-0 top-0 h-[78%] w-[62%]" distance={6}>
            <FoodImage photo="koshary" w={900} h={1100} className="h-full w-full rounded-[28px] shadow-[0_30px_60px_-30px_rgba(15,23,40,.6)]" />
          </Float>
          <Float className="absolute right-0 top-[6%] h-[40%] w-[34%]" delay={0.15} distance={8}>
            <FoodImage photo="burger" w={600} h={700} className="h-full w-full rounded-[24px] shadow-[0_24px_50px_-26px_rgba(15,23,40,.6)]" />
          </Float>
          <Float className="absolute bottom-0 right-[4%] h-[46%] w-[44%]" delay={0.3} distance={7}>
            <FoodImage photo="konafa" w={700} h={700} className="h-full w-full rounded-[24px] shadow-[0_24px_50px_-26px_rgba(15,23,40,.6)]" />
          </Float>
          {/* floating status cards */}
          <Float className="absolute -left-4 bottom-[14%] w-64" delay={0.55} distance={12}>
            <div className="rounded-2xl border border-white/60 bg-white/90 p-3.5 shadow-[0_18px_40px_-18px_rgba(15,23,40,.5)] backdrop-blur-md">
              <div className="flex items-center gap-3">
                <FoodImage photo="courier" w={120} h={120} className="h-10 w-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">Mona is on the way</p>
                  <p className="text-[12px] text-muted">Koshary Corner to Zamalek</p>
                </div>
                <span className="num display text-[18px] font-bold text-tomato">6′</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper"><div className="h-full w-[68%] rounded-full bg-mustard" /></div>
            </div>
          </Float>
          <Float className="absolute right-[38%] top-[44%]" delay={0.75} distance={9}>
            <div className="flex items-center gap-2 rounded-full bg-ink px-3.5 py-2 text-[12px] font-medium text-white shadow-lg">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-mustard" />Kitchen accepted #H9XP
            </div>
          </Float>
          <Float className="absolute right-[-8px] top-[50%]" delay={0.9} distance={10}>
            <div className="rounded-xl bg-white px-3 py-2 text-[12px] shadow-lg"><span className="text-mustard">★★★★★</span><p className="font-semibold">“Still hot on arrival”</p></div>
          </Float>
        </div>
      </section>

      {/* cuisines as real photos */}
      <section>
        <Reveal><h2 className="mb-6 text-[26px] font-semibold">What are you craving?</h2></Reveal>
        <Stagger className="grid grid-cols-4 gap-5 sm:grid-cols-8" gap={0.04}>
          {Object.keys(CUISINE_LABEL).map((c) => (
            <StaggerItem key={c}>
              <Link href={`/restaurants?cuisine=${c}`} className="group block text-center">
                <FoodImage photo={cuisinePhoto(c)} w={240} h={240} className="mx-auto aspect-square w-full max-w-[112px] rounded-full ring-4 ring-white shadow-md transition-transform duration-300 group-hover:-translate-y-1" zoom />
                <span className="mt-3 block text-[14px] font-medium">{CUISINE_LABEL[c]}</span>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {offers?.length ? (
        <section>
          <Reveal><div className="mb-6 flex items-end justify-between"><h2 className="text-[26px] font-semibold">Codes you can use today</h2><Link href="/offers" className="text-[14px] font-medium text-tomato hover:underline">All offers</Link></div></Reveal>
          <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {offers.slice(0, 4).map((o) => (
              <StaggerItem key={o.code}>
                <Lift>
                  <Link href={`/offers/${o.code}`} className="group relative block h-48 overflow-hidden rounded-2xl text-white shadow-[0_18px_36px_-22px_rgba(15,23,40,.6)]">
                    <FoodImage photo={offerPhoto(o)} w={600} h={400} className="absolute inset-0 h-full w-full" zoom />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                    <span className="absolute inset-x-0 bottom-0 p-4">
                      <span className="display block text-[20px] font-bold leading-tight">{o.title}</span>
                      <span className="mt-2 inline-block rounded-md border border-dashed border-white/70 bg-white/15 px-2 py-0.5 font-mono text-[13px] font-semibold tracking-wider backdrop-blur">{o.code}</span>
                    </span>
                  </Link>
                </Lift>
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      ) : null}

      <section>
        <Reveal><div className="mb-2 flex items-end justify-between"><h2 className="text-[26px] font-semibold">Open now</h2><Link href="/restaurants" className="text-[14px] font-medium text-tomato hover:underline">See all {list.length}</Link></div></Reveal>
        <LiveRestaurantList initial={list} limit={6} />
      </section>

      {/* the live city */}
      {list.length ? (
        <section className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <h2 className="text-[34px] font-bold leading-tight">Every kitchen in the city, on one live map.</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-muted">When a kitchen gets slammed, its delivery time changes here the same second. The Restaurants Service pushes each change to your browser over Server-Sent Events, so nothing needs a refresh.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-[13px]">
              {['SSE kitchen status', 'Long-poll order tracker', 'WebSocket courier map', 'Signed payment webhooks', 'ETag review feed'].map((t) => <span key={t} className="rounded-full border border-line bg-white px-3 py-1 text-muted">{t}</span>)}
            </div>
          </Reveal>
          <Reveal delay={0.1}><LiveCity initial={list} /></Reveal>
        </section>
      ) : null}

      {popular?.topDishes?.length ? (
        <section>
          <Reveal><div className="mb-6 flex items-end justify-between"><h2 className="text-[26px] font-semibold">What Cairo is ordering</h2><Link href="/popular" className="text-[14px] font-medium text-tomato hover:underline">This week’s numbers</Link></div></Reveal>
          <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {popular.topDishes.slice(0, 6).map((d: any, i: number) => (
              <StaggerItem key={d.menuItemId}>
                <Link href={`/restaurants/${d.restaurantSlug}`} className="group flex items-center gap-4 rounded-2xl bg-white p-3 ring-1 ring-line transition-shadow hover:shadow-[0_14px_30px_-18px_rgba(15,23,40,.4)]">
                  <FoodImage photo={dishPhoto(d.name, d.restaurantSlug)} w={200} h={200} className="h-16 w-16 shrink-0 rounded-xl" zoom />
                  <span className="min-w-0 flex-1"><b className="block truncate font-semibold">{d.name}</b><span className="block truncate text-[13px] text-muted">{d.restaurantName}</span></span>
                  <span className="text-right"><span className="display num block text-[18px] font-bold">#{i + 1}</span><span className="num text-[12px] text-muted">{d.qty} sold</span></span>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      ) : null}
      <RenderTag mode="ISR" detail="every 30 s, map live via SSE" owner="Shared + Member 1" />
    </div>
  );
}
