'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';

const EMPTY = { code: '', title: '', description: '', type: 'percent', value: 15, minOrder: 100, maxDiscount: 50, restaurantSlug: '', days: 3, usageLimit: '', emoji: '🎉', color: '#7c3aed', announce: true };

/** MEMBER 7 — CSR admin: create offers (announced to everyone over SSE), send flash alerts, pause or resume. */
function Admin() {
  const toast = useToast();
  const [list, setList] = useState<any[]>([]);
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [f, setF] = useState<any>(EMPTY);
  const [busy, setBusy] = useState(false);
  const load = () => api<any[]>('/api/promotions/admin/all').then(setList);
  useEffect(() => {
    load();
    api<any[]>('/api/restaurants').then(setRestaurants);
  }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? Number(e.target.value) : e.target.value });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { days, usageLimit, restaurantSlug, ...rest } = f;
      await api('/api/promotions', {
        method: 'POST',
        json: {
          ...rest,
          code: f.code.toUpperCase(),
          value: f.type === 'free_delivery' ? 0 : f.value,
          maxDiscount: f.type === 'percent' ? f.maxDiscount : undefined,
          restaurantSlug: restaurantSlug || undefined,
          usageLimit: usageLimit ? Number(usageLimit) : undefined,
          endsAt: new Date(Date.now() + days * 86_400_000).toISOString(),
        },
      });
      toast({ title: `${f.code.toUpperCase()} is live`, body: f.announce ? 'Every connected customer was notified.' : undefined, tone: 'success' });
      setF(EMPTY);
      load();
    } catch (err: any) {
      toast({ title: 'Could not create the offer', body: err.message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  }
  const flash = async (code: string) => {
    await api(`/api/promotions/${code}/flash`, { method: 'POST' });
    toast({ title: 'Flash alert sent', body: 'It appears in every open browser through Server-Sent Events.' });
  };
  const toggle = async (o: any) => {
    await api(`/api/promotions/${o.code}`, { method: 'PATCH', json: { active: !o.active } });
    load();
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
      <form onSubmit={create} className="card space-y-3 self-start p-6">
        <p className="display text-2xl font-bold">New offer</p>
        <div className="grid grid-cols-[1fr_5rem_5rem] gap-2">
          <label className="text-sm">Code<input className="input mt-1 font-mono uppercase" required pattern="[A-Za-z0-9]{3,20}" value={f.code} onChange={set('code')} placeholder="IFTAR25" /></label>
          <label className="text-sm">Emoji<input className="input mt-1" maxLength={4} value={f.emoji} onChange={set('emoji')} /></label>
          <label className="text-sm">Colour<input type="color" className="input mt-1 h-11 p-1" value={f.color} onChange={set('color')} /></label>
        </div>
        <label className="block text-sm">Title<input className="input mt-1" required maxLength={60} value={f.title} onChange={set('title')} placeholder="25% off tonight" /></label>
        <label className="block text-sm">Description<input className="input mt-1" required maxLength={200} value={f.description} onChange={set('description')} /></label>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-sm">Type
            <select className="input mt-1" value={f.type} onChange={set('type')}><option value="percent">Percent</option><option value="fixed">Fixed EGP</option><option value="free_delivery">Free delivery</option></select>
          </label>
          {f.type !== 'free_delivery' ? <label className="text-sm">{f.type === 'percent' ? 'Percent' : 'EGP off'}<input type="number" min={1} className="input mt-1" value={f.value} onChange={set('value')} /></label> : <span />}
          {f.type === 'percent' ? <label className="text-sm">Max EGP<input type="number" min={1} className="input mt-1" value={f.maxDiscount} onChange={set('maxDiscount')} /></label> : <span />}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-sm">Min order<input type="number" min={0} className="input mt-1" value={f.minOrder} onChange={set('minOrder')} /></label>
          <label className="text-sm">Runs (days)<input type="number" min={1} max={60} className="input mt-1" value={f.days} onChange={set('days')} /></label>
          <label className="text-sm">Total uses<input type="number" min={1} className="input mt-1" placeholder="No limit" value={f.usageLimit} onChange={set('usageLimit')} /></label>
        </div>
        <label className="block text-sm">Restaurant
          <select className="input mt-1" value={f.restaurantSlug} onChange={set('restaurantSlug')}><option value="">Every restaurant</option>{restaurants.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}</select>
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.announce} onChange={set('announce')} /> Notify every customer now</label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Create offer'}</button>
      </form>
      <ul className="space-y-3">
        {list.map((o) => (
          <li key={o.code} className={`card flex items-center gap-4 p-4 ${o.active ? '' : 'opacity-60'}`}>
            <span className="grid h-12 w-12 place-items-center rounded-2xl text-2xl" style={{ background: o.color }}>{o.emoji}</span>
            <span className="flex-1"><Link href={`/offers/${o.code}`} className="font-mono font-bold underline">{o.code}</Link> <span className="text-muted">{o.title}</span><br /><span className="text-sm text-muted">{o.usedCount} used{o.usageLimit ? ` of ${o.usageLimit}` : ''}, {o.isLive ? `ends in ${o.endsIn}` : o.active ? 'not running' : 'paused'}</span></span>
            <button className="btn btn-ghost text-sm" onClick={() => flash(o.code)} disabled={!o.isLive}>Flash alert</button>
            <button className="btn btn-ghost text-sm" onClick={() => toggle(o)}>{o.active ? 'Pause' : 'Resume'}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
export default function AdminPromotionsPage() {
  return (
    <div>
      <PageHeader title="Promotions" intro="Offers are checked by the cart and the checkout (Member 2) and announced to customers over Server-Sent Events." />
      <RequireLogin roles={['admin']}><Admin /></RequireLogin>
      <RenderTag mode="CSR" owner="Member 7" />
    </div>
  );
}
