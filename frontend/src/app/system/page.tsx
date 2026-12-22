'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { gatewayUrl } from '@/lib/api';

/** Map of every page, its rendering method and its owner: a cheat sheet for the discussion. */
const PAGES: [string, string, string][] = [
  ['Member 1', '/', 'ISR 30 s + SSE'], ['Member 1', '/restaurants', 'ISR 30 s + SSE'], ['Member 1', '/restaurants/[slug]', 'SSR + SSE'], ['Member 1', '/cuisines', 'SSG'], ['Member 1', '/admin/restaurants', 'CSR + SSE'],
  ['Member 2', '/cart', 'CSR'], ['Member 2', '/orders', 'CSR'], ['Member 2', '/orders/[id]', 'SSR + long polling'], ['Member 2', '/kitchen', 'CSR + long polling'], ['Member 2', '/popular', 'ISR 60 s'], ['Member 2', '/how-ordering-works', 'SSG'],
  ['Member 3', '/payments/methods', 'SSG'], ['Member 3', '/payments/stats', 'ISR 60 s'], ['Member 3', '/payments/[id]', 'SSR'], ['Member 3', '/wallet', 'CSR'], ['Member 3', '/admin/webhooks', 'CSR'],
  ['Member 4', '/track/[orderId]', 'SSR + WebSockets'], ['Member 4', '/couriers', 'ISR 30 s'], ['Member 4', '/delivery-zones', 'SSG'], ['Member 4', '/dispatch', 'CSR + WebSockets'],
  ['Member 5', '/restaurants/[slug]/reviews', 'SSR + short polling'], ['Member 5', '/top-rated', 'ISR 60 s'], ['Member 5', '/reviews/guidelines', 'SSG'], ['Member 5', '/my-reviews', 'CSR'],
  ['Member 6', '/support', 'SSG'], ['Member 6', '/support/status', 'ISR 30 s'], ['Member 6', '/support/tickets', 'CSR'], ['Member 6', '/support/tickets/[id]', 'SSR + WebSockets'], ['Member 6', '/agent', 'CSR + WebSockets'],
  ['Member 7', '/offers', 'ISR 60 s'], ['Member 7', '/offers/[code]', 'SSG (generateStaticParams)'], ['Member 7', '/notifications', 'SSR + SSE bell'], ['Member 7', '/admin/promotions', 'CSR'],
];

const LINKABLE = (p: string) => !p.includes('[');

export default function SystemPage() {
  const [status, setStatus] = useState<any>(null);
  const [error, setError] = useState('');
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        setStatus(await fetch(`${gatewayUrl}/api/status`).then((r) => r.json()).then((j) => j.data));
        setCheckedAt(new Date());
        setError('');
      } catch {
        setError('The gateway is not reachable. On a free plan it may be waking up; this page retries every 10 seconds.');
      }
      if (!stop) setTimeout(load, 10_000);
    };
    load();
    return () => {
      stop = true;
    };
  }, []);

  return (
    <div>
      <PageHeader title="System status" intro={`Every request goes through the API gateway at ${gatewayUrl}. This page asks it to ping each microservice every 10 seconds, which also wakes sleeping free instances.`}>
        {status ? <p className="display text-4xl font-extrabold"><span className={status.healthy ? 'text-molokhia' : 'text-[#8a6300]'}>{status.up}/{status.total}</span> up</p> : null}
      </PageHeader>
      {error ? <p className="mb-6 text-tomato">{error}</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left">
          <thead className="bg-paper text-sm text-muted">
            <tr><th className="p-3">Service</th><th className="p-3">Owner</th><th className="p-3">Database</th><th className="p-3">Real-time</th><th className="p-3 text-right">Latency</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(status?.services ?? []).map((s: any) => (
              <tr key={s.service}>
                <td className="p-3 font-medium"><span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${s.up ? 'bg-molokhia' : 'bg-tomato'}`} />{s.service}</td>
                <td className="p-3 text-muted">{s.member}</td>
                <td className="p-3 text-muted">{s.database ? `${s.database.name} (${s.database.state})` : '—'}</td>
                <td className="p-3">{s.realtime ?? ''}</td>
                <td className="num p-3 text-right">{s.latencyMs} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {checkedAt ? <p className="mt-2 text-sm text-muted">Checked {checkedAt.toLocaleTimeString('en-GB')}</p> : null}

      <h2 className="mb-4 mt-12 text-3xl font-bold">Pages and how they render</h2>
      <div className="grid gap-x-8 sm:grid-cols-2">
        {PAGES.map(([owner, path, mode]) => (
          <div key={path} className="flex items-baseline gap-3 border-b border-line py-2">
            {LINKABLE(path) ? <Link href={path} className="flex-1 font-mono text-sm underline-offset-2 hover:underline">{path}</Link> : <code className="flex-1 text-sm">{path}</code>}
            <span className="text-sm font-semibold text-tomato">{mode}</span>
            <span className="w-20 text-right text-xs text-muted">{owner}</span>
          </div>
        ))}
      </div>
      <RenderTag mode="CSR" detail="polls the gateway every 10 s" owner="Shared" />
    </div>
  );
}
