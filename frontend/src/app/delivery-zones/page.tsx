import { CityMap } from '@/components/CityMap';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { egp } from '@/lib/format';
import { serverGet } from '@/lib/server';

/** MEMBER 4 — SSG: delivery zones and fees are fixed, so the page is generated once at build time. */
export const dynamic = 'force-static';
export const metadata = { title: 'Where we deliver' };

export default async function ZonesPage() {
  const zones = (await serverGet<any[]>('/api/delivery/zones', { cache: 'force-cache' })) ?? [];
  return (
    <div>
      <PageHeader title="Where we deliver" intro="Nine Cairo districts. The fee depends on your district; the time depends on how far the nearest courier is." />
      <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <div className="card aspect-square p-2"><CityMap /></div>
        <ul className="divide-y divide-line self-start rounded-2xl border border-line bg-white">
          {zones.map((z) => (
            <li key={z.name} className="flex items-center gap-4 p-4">
              <span className="h-4 w-4 rounded-full" style={{ background: z.color }} />
              <span className="flex-1 text-lg font-medium">{z.name}</span>
              <span className="num text-lg font-bold">{egp(z.fee)}</span>
            </li>
          ))}
        </ul>
      </div>
      <RenderTag mode="SSG" detail="built once" owner="Member 4" />
    </div>
  );
}
