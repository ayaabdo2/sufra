'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { StatusPill } from '@/components/StatusPill';
import { Stars } from '@/components/Stars';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useRestaurantStream } from '@/lib/useRestaurantStream';

/** Header of the restaurant page — live over SSE (GET /api/restaurants/:slug/stream). */
export function LiveHeader({ initial }: { initial: any }) {
  const { list, connected, last } = useRestaurantStream([initial], initial.slug);
  const r = list[0];
  return (
    <header className="overflow-hidden rounded-3xl text-white" style={{ background: `linear-gradient(120deg, ${r.color}, ${r.color}cc)` }}>
      <div className="flex flex-wrap items-end gap-6 p-8">
        <span className="grid h-24 w-24 place-items-center rounded-3xl bg-white/90 text-6xl">{r.emoji}</span>
        <div className="flex-1">
          <h1 className="text-5xl font-extrabold">{r.name}</h1>
          <p className="mt-1 text-lg opacity-90">{r.tagline}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 text-ink" key={last?.receivedAt}>
          <StatusPill status={r.status} className="pop" />
          <p className="display mt-2 text-3xl font-extrabold">{r.status === 'closed' ? 'Closed' : r.etaLabel}</p>
          <p className="text-sm text-muted">{r.activeOrders} order{r.activeOrders === 1 ? '' : 's'} in the kitchen</p>
          <p className="mt-1 text-sm">{r.rating.count ? <><Stars value={r.rating.average} /> {r.rating.average} ({r.rating.count})</> : 'No ratings yet'}</p>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-muted"><span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-molokhia' : 'bg-line'}`} />live</p>
        </div>
      </div>
    </header>
  );
}

export function MenuItemButton({ item, restaurantName, disabled }: { item: any; restaurantName: string; disabled: boolean }) {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const add = async (replace = false) => {
    if (!user) return router.push(`/login?next=/restaurants/${item.restaurantSlug}`);
    setBusy(true);
    try {
      await api('/api/carts/me/items', { method: 'POST', json: { menuItemId: item.id, qty: 1, replace } });
      window.dispatchEvent(new Event('sf:cart-changed'));
      toast({ title: `${item.name} added`, body: restaurantName, link: '/cart' });
    } catch (e: any) {
      if (e.status === 409 && /Your cart has items/.test(e.message) && window.confirm(`${e.message.split('.')[0]}. Start a new cart from ${restaurantName}?`)) return add(true);
      toast({ title: 'Not added', body: e.message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <button className="btn btn-primary h-9 w-9 p-0 text-xl" disabled={disabled || busy} onClick={() => add()} aria-label={`Add ${item.name}`}>+</button>
  );
}
