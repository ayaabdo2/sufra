'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CityMap } from '@/components/CityMap';
import { StatusPill } from '@/components/StatusPill';
import { CUISINE_LABEL } from '@/lib/format';
import { useRestaurantStream } from '@/lib/useRestaurantStream';
import { FoodImage } from '@/components/FoodImage';
import { Mark } from '@/components/Mark';
import { Lift, Stagger, StaggerItem } from '@/components/Motion';
import { restaurantPhoto } from '@/lib/photos';

/** Restaurant photo cards that update live from the SSE stream (status, ETA, rating). */
export function LiveRestaurantList({ initial, limit }: { initial: any[]; limit?: number }) {
  const { list, connected, last } = useRestaurantStream(initial);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!last) return;
    setFlash(last.slug);
    const t = setTimeout(() => setFlash(null), 2000);
    return () => clearTimeout(t);
  }, [last]);
  const rank: Record<string, number> = { open: 0, busy: 1, closed: 2 };
  const shown = [...list].sort((a, b) => rank[a.status] - rank[b.status]).slice(0, limit ?? list.length);
  return (
    <div>
      <p className="mb-4 flex items-center gap-2 text-[13px] text-muted"><span className={`h-1.5 w-1.5 rounded-full ${connected ? 'live-dot bg-mustard' : 'bg-line'}`} />{connected ? 'Live: status and delivery times update by themselves' : 'Connecting to live updates…'}</p>
      <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((r) => (
          <StaggerItem key={r.slug}>
            <Lift>
              <Link href={`/restaurants/${r.slug}`} className={`group block overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,40,.06)] ring-1 transition-shadow duration-300 hover:shadow-[0_22px_44px_-22px_rgba(15,23,40,.45)] ${flash === r.slug ? 'ring-2 ring-mustard' : 'ring-line'} ${r.status === 'closed' ? 'opacity-70 grayscale-[.6]' : ''}`}>
                <span className="relative block">
                  <FoodImage photo={restaurantPhoto(r.slug, r.cuisine)} w={640} h={400} className="aspect-[16/10]" zoom />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/0 to-black/0" />
                  <span className="absolute left-3 top-3"><StatusPill status={r.status} className="shadow-sm" /></span>
                  <span className="num absolute bottom-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-semibold text-ink shadow-sm backdrop-blur">{r.status === 'closed' ? 'Closed now' : r.etaLabel}</span>
                  <span className="absolute -bottom-6 left-4 rounded-xl bg-white p-1 shadow-md"><Mark name={r.name} color={r.color} size={44} /></span>
                </span>
                <span className="block px-4 pb-4 pt-8">
                  <span className="flex items-start justify-between gap-3">
                    <span className="display text-[18px] font-semibold leading-tight">{r.name}</span>
                    <span className="num shrink-0 text-[13px] font-medium">{r.rating?.count ? <><span className="text-mustard">★</span> {r.rating.average} <span className="text-muted">({r.rating.count})</span></> : <span className="text-muted">New</span>}</span>
                  </span>
                  <span className="mt-1 block truncate text-[13px] text-muted">{CUISINE_LABEL[r.cuisine]}, {r.area}, delivery EGP {r.deliveryFee}</span>
                </span>
              </Link>
            </Lift>
          </StaggerItem>
        ))}
      </Stagger>
    </div>
  );
}

/** The home-page hero: Cairo map with every restaurant's live status + an activity line (SSE). */
export function LiveCity({ initial }: { initial: any[] }) {
  const { list, connected, last } = useRestaurantStream(initial);
  const [events, setEvents] = useState(0);
  useEffect(() => {
    if (last) setEvents((n) => n + 1);
  }, [last]);
  const open = list.filter((r) => r.status === 'open').length;
  const busy = list.filter((r) => r.status === 'busy').length;
  const closed = list.length - open - busy;
  const name = (slug: string) => list.find((r) => r.slug === slug)?.name ?? slug;
  return (
    <div className="console overflow-hidden">
      <div className="flex items-center justify-between border-b border-edge px-4 py-2.5 text-[12px]">
        <span className="flex items-center gap-2 font-medium"><span className={`h-1.5 w-1.5 rounded-full ${connected ? 'live-dot bg-mustard' : 'bg-fog'}`} />{connected ? 'Live kitchen status' : 'Connecting…'}</span>
        <span className="muted">Server-Sent Events, <span className="num text-white">{events}</span> received</span>
      </div>
      <div className="relative aspect-[1/0.92] w-full">
        <CityMap restaurants={list} flashSlug={last?.slug} highlight={last?.slug} theme="dark" />
        <div className="absolute left-4 top-4 flex gap-4 rounded-lg border border-edge bg-console/90 px-4 py-2.5 backdrop-blur">
          <span><span className="display num block text-2xl font-bold text-white">{open}</span><span className="text-[11px] text-[#5fd0a8]">open</span></span>
          <span><span className="display num block text-2xl font-bold text-white">{busy}</span><span className="text-[11px] text-mustard">busy</span></span>
          <span><span className="display num block text-2xl font-bold text-white">{closed}</span><span className="muted text-[11px]">closed</span></span>
        </div>
      </div>
      <p key={last?.receivedAt} className="slide-in border-t border-edge px-4 py-3 text-[13px]">
        {last ? <><b className="text-white">{name(last.slug)}</b> <span className="muted">{last.reason}, now</span> {last.status}, <span className="num">{last.etaMinutes}–{last.etaMinutes + 10} min</span></> : <span className="muted">Waiting for the next kitchen update…</span>}
      </p>
    </div>
  );
}
