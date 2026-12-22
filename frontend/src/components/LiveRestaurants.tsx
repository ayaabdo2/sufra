'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CityMap } from '@/components/CityMap';
import { StatusPill } from '@/components/StatusPill';
import { CUISINE_LABEL } from '@/lib/format';
import { useRestaurantStream } from '@/lib/useRestaurantStream';

/** Restaurant rows that update live from the SSE stream (status, ETA, rating). */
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
      <p className="mb-3 flex items-center gap-2 text-sm text-muted"><span className={`h-2 w-2 rounded-full ${connected ? 'bg-molokhia' : 'bg-line'}`} />{connected ? 'Live: status and delivery times update by themselves' : 'Connecting to live updates…'}</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown.map((r) => (
          <li key={r.slug}>
            <Link href={`/restaurants/${r.slug}`} className={`card flex items-center gap-4 p-4 transition hover:border-ink ${flash === r.slug ? 'flash' : ''} ${r.status === 'closed' ? 'opacity-60' : ''}`}>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl" style={{ background: `${r.color}1f` }}>{r.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2"><span className="display truncate text-xl font-bold">{r.name}</span><StatusPill status={r.status} /></span>
                <span className="block truncate text-sm text-muted">{CUISINE_LABEL[r.cuisine]} · {r.area}</span>
              </span>
              <span className="text-right text-sm">
                <span className="block font-semibold">{r.status === 'closed' ? '—' : r.etaLabel}</span>
                <span className="text-muted">{r.rating?.count ? `★ ${r.rating.average} (${r.rating.count})` : 'New'}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The home-page hero: Cairo map with every restaurant's live status + an activity line. */
export function LiveCity({ initial }: { initial: any[] }) {
  const { list, connected, last } = useRestaurantStream(initial);
  const open = list.filter((r) => r.status === 'open').length;
  const busy = list.filter((r) => r.status === 'busy').length;
  const name = (slug: string) => list.find((r) => r.slug === slug)?.name ?? slug;
  return (
    <div className="card relative overflow-hidden p-3">
      <div className="aspect-square w-full">
        <CityMap restaurants={list} flashSlug={last?.slug} />
      </div>
      <div className="absolute left-5 top-5 rounded-2xl bg-white/95 px-4 py-2 shadow-sm">
        <p className="display text-3xl font-extrabold">{open}<span className="text-base font-semibold text-muted"> open</span>{busy ? <span className="text-base font-semibold text-[#8a6300]"> · {busy} busy</span> : null}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted"><span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-molokhia' : 'bg-line'}`} />live kitchen status</p>
      </div>
      <p className="absolute bottom-5 left-5 right-5 rounded-xl bg-ink px-4 py-2 text-sm text-white">
        {last ? <><b>{name(last.slug)}</b>: {last.reason} · now {last.status}, {last.etaMinutes}–{last.etaMinutes + 10} min</> : 'Waiting for the next kitchen update…'}
      </p>
    </div>
  );
}
