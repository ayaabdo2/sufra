'use client';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { StatusPill } from '@/components/StatusPill';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { Mark } from '@/components/Mark';

/** MEMBER 1 — CSR control panel: staff open/close restaurants or set them busy. Every change is pushed over SSE. */
function Control() {
  const toast = useToast();
  const [list, setList] = useState<any[]>([]);
  const load = () => api<any[]>('/api/restaurants').then(setList);
  useEffect(() => {
    load();
  }, []);
  const set = async (slug: string, status: string) => {
    try {
      await api(`/api/restaurants/${slug}/status`, { method: 'PATCH', json: { status } });
      toast({ title: `${slug.replace(/-/g, ' ')} → ${status}`, body: 'Customers see it instantly.' });
      load();
    } catch (e: any) {
      toast({ title: 'Not changed', body: e.message, tone: 'error' });
    }
  };
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-white">
      {list.map((r) => (
        <li key={r.slug} className="flex flex-wrap items-center gap-4 p-4">
          <Mark name={r.name} color={r.color} size={40} />
          <span className="min-w-48 flex-1"><b>{r.name}</b><span className="block text-sm text-muted">{r.activeOrders} active orders · ETA {r.etaLabel} · {r.manualStatus ? 'set by staff' : 'automatic'}</span></span>
          <StatusPill status={r.status} />
          <div className="flex gap-1">
            {['open', 'busy', 'closed', 'auto'].map((s) => (
              <button key={s} className={`btn px-3 py-1 text-sm ${(!r.manualStatus && s === 'auto') || (r.manualStatus && r.status === s) ? 'btn-dark' : 'btn-ghost'}`} onClick={() => set(r.slug, s)}>{s}</button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
export default function AdminRestaurantsPage() {
  return (
    <div>
      <PageHeader title="Restaurant status" intro="“auto” turns a restaurant busy at 4+ orders in the kitchen. Changes reach every open page through Server-Sent Events." />
      <RequireLogin roles={['staff', 'admin']}><Control /></RequireLogin>
      <RenderTag mode="CSR" owner="Member 1" />
    </div>
  );
}
