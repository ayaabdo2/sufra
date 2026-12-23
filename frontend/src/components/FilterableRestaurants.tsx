'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { CUISINE_LABEL } from '@/lib/format';
import { LiveRestaurantList } from './LiveRestaurants';

export function FilterableRestaurants({ initial }: { initial: any[] }) {
  const cuisine = useSearchParams().get('cuisine');
  const router = useRouter();
  const list = cuisine ? initial.filter((r) => r.cuisine === cuisine) : initial;
  const chip = (c: string | null, label: string) => (
    <button key={label} onClick={() => router.replace(c ? `/restaurants?cuisine=${c}` : '/restaurants', { scroll: false })} className={`rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors ${cuisine === c ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted hover:border-[#b9c0cc] hover:text-ink'}`}>{label}</button>
  );
  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        {chip(null, 'All')}
        {Object.keys(CUISINE_LABEL).map((c) => chip(c, CUISINE_LABEL[c]))}
      </div>
      <LiveRestaurantList key={cuisine ?? 'all'} initial={list} />
    </>
  );
}
