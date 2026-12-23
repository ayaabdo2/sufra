import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { CUISINE_LABEL } from '@/lib/format';
import { serverGet } from '@/lib/server';

/** MEMBER 1 — SSG: the cuisine directory hardly ever changes, so it is rendered once at build time. */
export const dynamic = 'force-static';
export const metadata = { title: 'Cuisines' };

export default async function CuisinesPage() {
  const cuisines = (await serverGet<any[]>('/api/restaurants/cuisines', { cache: 'force-cache' })) ?? [];
  return (
    <div>
      <PageHeader title="What are you craving?" intro="Every cuisine on Sufra and how many restaurants serve it." />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {cuisines.map((c) => (
          <li key={c.cuisine}>
            <Link href={`/restaurants?cuisine=${c.cuisine}`} className="card block p-6">
              <span className="num display block text-4xl font-bold text-tomato">{c.restaurants}</span>
              <span className="display mt-6 block text-lg font-semibold">{CUISINE_LABEL[c.cuisine]}</span>
              <span className="text-sm text-muted">{c.restaurants} restaurant{c.restaurants === 1 ? '' : 's'}</span>
            </Link>
          </li>
        ))}
      </ul>
      <RenderTag mode="SSG" detail="built once" owner="Member 1" />
    </div>
  );
}
