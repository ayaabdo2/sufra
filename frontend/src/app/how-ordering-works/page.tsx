import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';

/** MEMBER 2 — SSG: a fixed guide; no data, rendered once at build time. */
export const dynamic = 'force-static';
export const metadata = { title: 'How ordering works' };

const STEPS = [
  ['Fill your cart', 'Add dishes from one restaurant. Prices are always re-checked with the restaurant menu when you order.'],
  ['Choose how to pay', 'Pay instantly from your Sufra wallet, or by card through our payment provider — card orders are confirmed a second later.'],
  ['The kitchen accepts', 'The restaurant accepts and starts cooking. Your order page updates the moment they do.'],
  ['A courier is assigned', 'When the food is ready we send the nearest available courier. You can follow them live on the map.'],
  ['Enjoy, then rate', 'After delivery you can rate the food and the delivery. If anything is wrong, open a support chat from the order.'],
];

export default function HowPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="How ordering works" intro="From cart to door in five steps." />
      <ol className="space-y-6">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="flex gap-5">
            <span className="display grid h-12 w-12 shrink-0 place-items-center rounded-full bg-tomato text-xl font-bold text-white">{i + 1}</span>
            <div><h2 className="text-2xl font-bold">{t}</h2><p className="text-muted">{d}</p></div>
          </li>
        ))}
      </ol>
      <Link href="/restaurants" className="btn btn-primary mt-10">Start an order</Link>
      <RenderTag mode="SSG" detail="built once" owner="Member 2" />
    </div>
  );
}
