'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { CUISINE_EMOJI, CUISINE_LABEL } from '@/lib/format';
import { LiveRestaurantList } from './LiveRestaurants';

export function FilterableRestaurants({ initial }: { initial: any[] }) {
  const cuisine = useSearchParams().get('cuisine');
  const router = useRouter();
  const list = cuisine ? initial.filter((r) => r.cuisine === cuisine) : initial;
  const chip = (c: string | null, label: string) => (
    <button key={label} onClick={() => router.replace(c ? `/restaurants?cuisine=${c}` : '/restaurants', { scroll: false })} className={`rounded-full border px-3 py-1.5 text-sm font-medium ${cuisine === c ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink'}`}>{label}</button>
  );
  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        {chip(null, 'All')}
        {Object.keys(CUISINE_LABEL).map((c) => chip(c, `${CUISINE_EMOJI[c]} ${CUISINE_LABEL[c]}`))}
      </div>
      <LiveRestaurantList key={cuisine ?? 'all'} initial={list} />
    </>
  );
}
