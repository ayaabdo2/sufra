'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Empty } from '@/components/Empty';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { egp } from '@/lib/format';
import { FoodImage } from '@/components/FoodImage';
import { dishPhoto, restaurantPhoto } from '@/lib/photos';

/** MEMBER 2 — CSR: the cart is private and changes with every tap, so it lives in the browser. */
function Cart() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [cart, setCart] = useState<any>(null);
  const [zones, setZones] = useState<any[]>([]);
  const [wallet, setWallet] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [form, setForm] = useState({ area: user?.area ?? 'Maadi', address: '', notes: '', paymentMethod: 'wallet' });
  const [busy, setBusy] = useState(false);

  const refresh = (c: any) => {
    setCart(c);
    window.dispatchEvent(new Event('sf:cart-changed'));
  };
  useEffect(() => {
    api('/api/carts/me').then(setCart);
    api<any[]>('/api/delivery/zones').then(setZones);
    api('/api/wallets/me').then((w) => setWallet(w.balance));
  }, []);

  const qty = async (id: string, q: number) => refresh(await api(`/api/carts/me/items/${id}`, { method: 'PATCH', json: { qty: q } }));
  const applyCode = async () => {
    try {
      refresh(await api('/api/carts/me/coupon', { method: 'PUT', json: { code } }));
      toast({ title: 'Code applied' });
    } catch (e: any) {
      toast({ title: 'Code not applied', body: e.message, tone: 'error' });
    }
  };
  const checkout = async () => {
    setBusy(true);
    try {
      const r = await api('/api/orders', { method: 'POST', json: form });
      window.dispatchEvent(new Event('sf:cart-changed'));
      if (r.checkoutUrl) window.location.href = r.checkoutUrl; // MockPay -> webhook -> order placed
      else router.push(`/orders/${r.order.id}`);
    } catch (e: any) {
      toast({ title: 'Order not placed', body: e.message, tone: 'error' });
      setBusy(false);
    }
  };

  if (!cart) return <p className="text-muted">Loading your cart…</p>;
  if (!cart.items.length) return <Empty title="Your cart is empty"><Link href="/restaurants" className="font-semibold text-tomato underline">Find something to eat</Link></Empty>;
  const lowWallet = form.paymentMethod === 'wallet' && wallet !== null && wallet < cart.total;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <section className="card overflow-hidden">
        <div className="relative">
          <FoodImage photo={restaurantPhoto(cart.restaurant.slug)} w={1000} h={300} className="h-28 w-full" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 to-black/10" />
          <div className="absolute inset-y-0 left-6 flex flex-col justify-center text-white">
            <p className="text-sm text-white/80">Your order from</p>
            <Link href={`/restaurants/${cart.restaurant.slug}`} className="display text-[28px] font-bold hover:underline">{cart.restaurant.name}</Link>
          </div>
        </div>
        <div className="p-6 pt-2">
        <ul className="mt-4 divide-y divide-line">
          {cart.items.map((l: any) => (
            <li key={l.menuItemId} className="flex items-center gap-3 py-3">
              <FoodImage photo={dishPhoto(l.name, cart.restaurant.slug)} w={160} h={160} className="h-14 w-14 shrink-0 rounded-xl" />
              <span className="flex-1 font-medium">{l.name}<span className="block text-sm text-muted">{egp(l.price)}</span></span>
              <button className="btn btn-ghost h-8 w-8 p-0" onClick={() => qty(l.menuItemId, l.qty - 1)} aria-label="One less">−</button>
              <span className="num w-5 text-center font-semibold">{l.qty}</span>
              <button className="btn btn-ghost h-8 w-8 p-0" onClick={() => qty(l.menuItemId, l.qty + 1)} aria-label="One more">+</button>
              <span className="num w-20 text-right font-semibold">{egp(l.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex gap-2">
          <input className="input" placeholder="Promo code, e.g. YALLA20" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn btn-dark" onClick={applyCode} disabled={!code}>Apply</button>
        </div>
        {cart.couponCode ? <p className="mt-2 text-sm text-molokhia">{cart.couponCode}: {cart.couponTitle} <button className="ml-2 underline" onClick={async () => refresh(await api('/api/carts/me/coupon', { method: 'DELETE' }))}>remove</button></p> : null}
        {cart.couponError ? <p className="mt-2 text-sm text-tomato">{cart.couponError}</p> : null}
      </div>
      </section>
      <aside className="card h-fit space-y-3 p-6">
        <dl className="space-y-1">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="num">{egp(cart.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd className="num">{egp(cart.deliveryFee)}</dd></div>
          {cart.discount ? <div className="flex justify-between text-molokhia"><dt>Discount</dt><dd className="num">−{egp(cart.discount)}</dd></div> : null}
          <div className="display flex justify-between border-t border-line pt-2 text-2xl font-bold"><dt>Total</dt><dd className="num">{egp(cart.total)}</dd></div>
        </dl>
        {!cart.meetsMinimum ? <p className="rounded-xl bg-[#fff3c4] p-3 text-sm">Minimum order is {egp(cart.minOrder)} — add {egp(cart.minOrder - cart.subtotal)} more.</p> : null}
        <label className="block text-sm">Deliver to
          <select className="input mt-1" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>{zones.map((z) => <option key={z.name}>{z.name}</option>)}</select>
        </label>
        <input className="input" placeholder="Street, building, floor" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <input className="input" placeholder="Note for the restaurant (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <fieldset className="grid grid-cols-2 gap-2">
          {[['wallet', `Wallet${wallet !== null ? ` (${egp(wallet)})` : ''}`], ['card', 'Card']].map(([v, l]) => (
            <label key={v} className={`cursor-pointer rounded-xl border p-3 text-sm ${form.paymentMethod === v ? 'border-ink bg-paper' : 'border-line'}`}>
              <input type="radio" className="sr-only" checked={form.paymentMethod === v} onChange={() => setForm({ ...form, paymentMethod: v })} />{l}
            </label>
          ))}
        </fieldset>
        {lowWallet ? <p className="text-sm text-tomato">Not enough in your wallet — <Link href="/wallet" className="underline">top up</Link> or pay by card.</p> : null}
        <button className="btn btn-primary w-full" disabled={busy || !cart.meetsMinimum || !form.address || lowWallet} onClick={checkout}>
          {form.paymentMethod === 'card' ? `Pay ${egp(cart.total)} by card` : `Place order · ${egp(cart.total)}`}
        </button>
      </aside>
    </div>
  );
}
export default function CartPage() {
  return (
    <div>
      <PageHeader title="Your cart" />
      <RequireLogin><Cart /></RequireLogin>
      <RenderTag mode="CSR" owner="Member 2" />
    </div>
  );
}
