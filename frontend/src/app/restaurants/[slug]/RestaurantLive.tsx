'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { StatusPill } from '@/components/StatusPill';
import { Stars } from '@/components/Stars';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useRestaurantStream } from '@/lib/useRestaurantStream';
import { motion } from 'framer-motion';
import { FoodImage } from '@/components/FoodImage';
import { Mark } from '@/components/Mark';
import { restaurantPhoto } from '@/lib/photos';

/** Header of the restaurant page — live over SSE (GET /api/restaurants/:slug/stream). */
export function LiveHeader({ initial }: { initial: any }) {
  const { list, connected, last } = useRestaurantStream([initial], initial.slug);
  const r = list[0];
  return (
    <header className="relative -mx-5 overflow-hidden sm:mx-0 sm:rounded-3xl">
      <FoodImage photo={restaurantPhoto(r.slug, r.cuisine)} w={1600} h={600} className="h-[300px] w-full sm:h-[340px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end gap-5 p-6 sm:p-8">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="rounded-2xl bg-white p-1.5 shadow-xl">
          <Mark name={r.name} color={r.color} size={72} />
        </motion.div>
        <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5, delay: 0.1 }} className="min-w-0 flex-1 text-white">
          <h1 className="text-[36px] font-bold leading-tight sm:text-[44px]">{r.name}</h1>
          <p className="mt-1 text-[16px] text-white/85">{r.tagline}</p>
        </motion.div>
        <motion.div key={last?.receivedAt} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="min-w-56 rounded-2xl bg-white/95 p-4 text-ink shadow-xl backdrop-blur">
          <StatusPill status={r.status} className="pop" />
          <p className="display num mt-2 text-[28px] font-bold leading-none">{r.status === 'closed' ? 'Closed' : r.etaLabel}</p>
          <p className="mt-1 text-sm text-muted">{r.activeOrders} order{r.activeOrders === 1 ? '' : 's'} in the kitchen</p>
          <p className="mt-1 text-sm">{r.rating.count ? <><Stars value={r.rating.average} /> {r.rating.average} ({r.rating.count})</> : 'No ratings yet'}</p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted"><span className={`h-1.5 w-1.5 rounded-full ${connected ? 'live-dot bg-mustard' : 'bg-line'}`} />Live over SSE</p>
        </motion.div>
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
    <motion.button whileTap={{ scale: 0.85 }} whileHover={{ scale: 1.08 }} className="grid h-9 w-9 place-items-center rounded-full bg-white text-xl font-semibold text-tomato shadow-[0_6px_16px_-6px_rgba(15,23,40,.45)] ring-1 ring-line disabled:opacity-40" disabled={disabled || busy} onClick={() => add()} aria-label={`Add ${item.name}`}>+</motion.button>
  );
}
