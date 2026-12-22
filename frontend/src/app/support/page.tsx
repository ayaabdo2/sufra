import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';

/** MEMBER 6 — SSG: the help centre FAQ is fixed content, generated once at build time. */
export const dynamic = 'force-static';
export const metadata = { title: 'Help' };

export default async function SupportPage() {
  const faq = (await serverGet<any[]>('/api/support/faq', { cache: 'force-cache' })) ?? [];
  return (
    <div className="grid gap-10 lg:grid-cols-[2fr_1fr]">
      <div>
        <PageHeader title="How can we help?" intro="Most answers are below. For anything about a specific order, open a ticket and chat with an agent." />
        <div className="space-y-3">
          {faq.map((f) => (
            <details key={f.q} className="card group p-5">
              <summary className="display cursor-pointer list-none text-lg font-bold">{f.q}<span className="float-right text-muted group-open:rotate-45">+</span></summary>
              <p className="mt-2 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
      <aside className="space-y-4 lg:pt-28">
        <div className="rounded-3xl bg-ink p-6 text-white">
          <p className="display text-2xl font-bold">Talk to a person</p>
          <p className="mt-2 opacity-80">Late, missing or wrong items are answered within 5 minutes. Refunds go straight to your wallet.</p>
          <Link href="/support/tickets" className="btn btn-primary mt-4">Open a ticket</Link>
        </div>
        <Link href="/support/status" className="card block p-5 hover:border-ink"><b>Support status</b><span className="block text-muted">Open tickets and response times right now</span></Link>
      </aside>
      <RenderTag mode="SSG" detail="built once" owner="Member 6" />
    </div>
  );
}
