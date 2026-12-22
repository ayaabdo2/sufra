import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';

/** MEMBER 3 — SSG: the supported payment methods are fixed content, rendered once at build time. */
export const dynamic = 'force-static';
export const metadata = { title: 'Ways to pay' };

const STEPS = [
  ['You check out', 'Sufra creates a payment and opens the provider’s checkout page.'],
  ['The provider charges your card', 'It answers your browser straight away, then confirms the result separately.'],
  ['A signed webhook arrives', 'The provider calls the Payments Service with an HMAC-SHA256 signature. Unsigned or replayed messages are rejected.'],
  ['Your order goes to the kitchen', 'Payments forwards a second signed webhook to the Orders or Wallet service, which marks the order paid exactly once.'],
];

export default async function MethodsPage() {
  const methods = (await serverGet<any[]>('/api/payments/methods', { cache: 'force-cache' })) ?? [];
  return (
    <div>
      <PageHeader title="Ways to pay" intro="Pay from your Sufra wallet in one tap, or by card through our payment provider." />
      <div className="grid gap-4 sm:grid-cols-2">
        {methods.map((m) => (
          <div key={m.id} className="card flex gap-4 p-5">
            <span className="text-4xl">{m.icon}</span>
            <div>
              <p className="display text-xl font-bold">{m.name}</p>
              <p className="text-muted">Handled by {m.provider}. Fee {m.fee}.</p>
              <p className="mt-1 text-sm">{m.settlement}</p>
            </div>
          </div>
        ))}
      </div>
      <h2 className="mb-4 mt-14 text-3xl font-bold">What happens when you pay by card</h2>
      <ol className="grid gap-4 md:grid-cols-4">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="border-t-4 border-tomato pt-3">
            <p className="num text-sm font-bold text-tomato">Step {i + 1}</p>
            <p className="display text-lg font-bold">{t}</p>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </li>
        ))}
      </ol>
      <RenderTag mode="SSG" detail="built once" owner="Member 3" />
    </div>
  );
}
