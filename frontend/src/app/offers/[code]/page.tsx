import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RenderTag } from '@/components/RenderTag';
import { egp } from '@/lib/format';
import { serverGet } from '@/lib/server';

/**
 * MEMBER 7 — SSG with generateStaticParams: one static page per offer code, built at build time.
 * dynamicParams = true means a code created later is generated on its first visit and then cached.
 */
export const dynamicParams = true;

export async function generateStaticParams() {
  const codes = (await serverGet<string[]>('/api/promotions/codes', { cache: 'force-cache' })) ?? [];
  return codes.map((code) => ({ code }));
}

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  return { title: `Offer ${(await params).code}` };
}

export default async function OfferPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const o = await serverGet<any>(`/api/promotions/${code}`, { cache: 'force-cache' });
  if (!o) notFound();
  const rules = [
    o.type === 'percent' ? `${o.value}% off your food${o.maxDiscount ? `, up to ${egp(o.maxDiscount)}` : ''}` : o.type === 'fixed' ? `${egp(o.value)} off your order` : 'No delivery fee',
    o.minOrder ? `Orders of ${egp(o.minOrder)} or more` : 'No minimum order',
    o.restaurantSlug ? `Only at this restaurant` : 'At every restaurant',
    'Once per customer',
    o.usageLimit ? `Limited to ${o.usageLimit} orders in total` : null,
  ].filter(Boolean);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/offers" className="text-muted hover:text-ink">← All offers</Link>
      <div className="relative mt-4 overflow-hidden rounded-3xl p-10 text-white" style={{ background: o.color }}>
        <span className="absolute -right-6 -top-10 text-[12rem] opacity-25" aria-hidden>{o.emoji}</span>
        <h1 className="relative text-5xl font-extrabold">{o.title}</h1>
        <p className="relative mt-3 text-xl opacity-90">{o.description}</p>
        <p className="relative mt-8 inline-block rounded-xl border-2 border-dashed border-white/80 px-5 py-2 font-mono text-3xl font-bold tracking-widest">{o.code}</p>
      </div>
      <ul className="mt-8 space-y-2 text-lg">{rules.map((r) => <li key={r as string} className="flex gap-3"><span className="text-molokhia">✓</span>{r}</li>)}</ul>
      <p className="mt-4 text-muted">Valid until {new Date(o.endsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Africa/Cairo' })}. Built at {new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo' })} Cairo time.</p>
      <Link href={o.restaurantSlug ? `/restaurants/${o.restaurantSlug}` : '/restaurants'} className="btn btn-primary mt-6">Order now</Link>
      <RenderTag mode="SSG" detail="generateStaticParams" owner="Member 7" />
    </div>
  );
}
