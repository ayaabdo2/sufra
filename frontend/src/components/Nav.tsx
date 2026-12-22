'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { NotificationBell } from './NotificationBell';

const LINKS = [
  { href: '/restaurants', label: 'Restaurants' },
  { href: '/offers', label: 'Offers' },
  { href: '/top-rated', label: 'Top rated' },
  { href: '/orders', label: 'My orders' },
  { href: '/support', label: 'Help' },
];

export function Nav() {
  const { user, logout, ready } = useAuth();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const load = () => api('/api/carts/me').then((c) => setCartCount(c.items.reduce((n: number, l: any) => n + l.qty, 0))).catch(() => undefined);
    load();
    window.addEventListener('sf:cart-changed', load);
    return () => window.removeEventListener('sf:cart-changed', load);
  }, [user, path]);

  const roleLinks: Record<string, { href: string; label: string }[]> = {
    admin: [{ href: '/admin/restaurants', label: 'Restaurants control' }, { href: '/kitchen', label: 'Kitchen board' }, { href: '/dispatch', label: 'Live dispatch' }, { href: '/agent', label: 'Support desk' }, { href: '/admin/promotions', label: 'Promotions' }, { href: '/admin/webhooks', label: 'Webhooks' }],
    staff: [{ href: '/kitchen', label: 'Kitchen board' }, { href: '/admin/restaurants', label: 'Restaurant status' }, { href: '/agent', label: 'Support desk' }, { href: '/dispatch', label: 'Live dispatch' }],
    courier: [{ href: '/dispatch', label: 'Live dispatch' }],
    customer: [],
  };

  return (
    <nav className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href="/" className="display flex items-center gap-2 text-2xl font-extrabold">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-tomato text-lg text-white">س</span>Sufra
        </Link>
        <div className="hidden flex-1 gap-1 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={`rounded-full px-3 py-1.5 font-medium hover:bg-white ${path?.startsWith(l.href) ? 'bg-white text-tomato' : ''}`}>{l.label}</Link>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <NotificationBell />
          {user ? (
            <Link href="/cart" className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-white hover:border-ink" aria-label={`Cart, ${cartCount} items`}>
              🛒{cartCount ? <span className="num absolute -right-1 -top-1 min-w-5 rounded-full bg-ink px-1 text-center text-xs font-bold text-white">{cartCount}</span> : null}
            </Link>
          ) : null}
          {ready && !user ? <Link href="/login" className="btn btn-primary">Log in</Link> : null}
          {user ? (
            <div className="relative">
              <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 hover:border-ink" aria-expanded={open}>
                <span className="grid h-8 w-8 place-items-center rounded-full font-bold text-white" style={{ background: user.avatarColor ?? '#e5372a' }}>{user.name[0]}</span>
                <span className="hidden text-sm sm:inline">{user.name.split(' ')[0]}</span>
              </button>
              {open ? (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-line bg-white p-2 shadow-xl" onClick={() => setOpen(false)}>
                  <p className="px-3 py-1 text-xs text-muted">{user.email} ({user.role})</p>
                  {[{ href: '/orders', label: 'My orders' }, { href: '/wallet', label: 'Wallet' }, { href: '/my-reviews', label: 'My reviews' }, { href: '/support/tickets', label: 'My support tickets' }, { href: '/notifications', label: 'Notifications' }, ...roleLinks[user.role]].map((l) => (
                    <Link key={l.href} href={l.href} className="block rounded-lg px-3 py-1.5 hover:bg-paper">{l.label}</Link>
                  ))}
                  <Link href="/system" className="block rounded-lg px-3 py-1.5 hover:bg-paper">System status</Link>
                  <button onClick={logout} className="mt-1 w-full rounded-lg px-3 py-1.5 text-left text-tomato hover:bg-paper">Log out</button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
        {LINKS.map((l) => <Link key={l.href} href={l.href} className="shrink-0 rounded-full px-3 py-1 text-sm hover:bg-white">{l.label}</Link>)}
      </div>
    </nav>
  );
}
