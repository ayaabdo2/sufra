'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { LogoMark } from './LogoMark';
import { NotificationBell } from './NotificationBell';

const LINKS = [
  { href: '/restaurants', label: 'Restaurants' },
  { href: '/offers', label: 'Offers' },
  { href: '/top-rated', label: 'Top rated' },
  { href: '/orders', label: 'My orders' },
  { href: '/support', label: 'Help' },
];

/** Operations screens shown in the bar for the people who run the platform. */
const OPS_LINKS: Record<string, { href: string; label: string }[]> = {
  admin: [{ href: '/live', label: 'Live ops' }, { href: '/kitchen', label: 'Kitchen' }, { href: '/dispatch', label: 'Dispatch' }],
  staff: [{ href: '/live', label: 'Live ops' }, { href: '/kitchen', label: 'Kitchen' }, { href: '/dispatch', label: 'Dispatch' }],
  courier: [{ href: '/dispatch', label: 'Dispatch' }],
  customer: [],
};

const MENU_LINKS: Record<string, { href: string; label: string }[]> = {
  admin: [{ href: '/admin/restaurants', label: 'Restaurants control' }, { href: '/agent', label: 'Support desk' }, { href: '/admin/promotions', label: 'Promotions' }, { href: '/admin/webhooks', label: 'Webhook inspector' }],
  staff: [{ href: '/admin/restaurants', label: 'Restaurant status' }, { href: '/agent', label: 'Support desk' }],
  courier: [],
  customer: [],
};

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Sufra home">
      <LogoMark size={34} />
      <span className="display text-[22px] font-bold tracking-tight">sufra</span>
      <span className="hidden border-l border-line pl-2.5 text-[15px] font-bold text-muted lg:inline" style={{ fontFamily: 'Cairo, sans-serif' }} lang="ar">سفرة</span>
    </Link>
  );
}

function CartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2" />
      <circle cx="9.5" cy="20" r="1.2" />
      <circle cx="17.5" cy="20" r="1.2" />
    </svg>
  );
}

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

  const role = user?.role ?? 'customer';
  const links = [...LINKS, ...(OPS_LINKS[role] ?? [])];
  const isActive = (href: string) => path === href || path?.startsWith(`${href}/`);

  return (
    <nav className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
        <Logo />
        <div className="hidden h-full flex-1 items-stretch gap-6 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`relative flex items-center text-[14px] font-medium transition-colors ${isActive(l.href) ? 'text-ink' : 'text-muted hover:text-ink'}`}
            >
              {OPS_LINKS[role]?.some((o) => o.href === l.href) && l.href === '/live' ? <span className="live-dot mr-1.5 h-1.5 w-1.5 rounded-full bg-mustard" /> : null}
              {l.label}
              {isActive(l.href) ? <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-ink" /> : null}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <NotificationBell />
          {user ? (
            <Link href="/cart" className="relative grid h-9 w-9 place-items-center rounded-lg text-ink hover:bg-paper" aria-label={`Cart, ${cartCount} items`}>
              <CartIcon />
              {cartCount ? <span className="num absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-tomato px-1 text-[10px] font-bold text-white">{cartCount}</span> : null}
            </Link>
          ) : null}
          {ready && !user ? (
            <>
              <Link href="/register" className="btn hidden text-muted hover:text-ink sm:inline-flex">Create account</Link>
              <Link href="/login" className="btn btn-dark">Log in</Link>
            </>
          ) : null}
          {user ? (
            <div className="relative">
              <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-paper" aria-expanded={open}>
                <span className="grid h-7 w-7 place-items-center rounded-md text-[13px] font-semibold text-white" style={{ background: user.avatarColor ?? '#0b5d5e' }}>{user.name[0]}</span>
                <span className="hidden text-[14px] font-medium sm:inline">{user.name.split(' ')[0]}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
              </button>
              {open ? (
                <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-white shadow-[0_16px_40px_-16px_rgba(15,23,40,.35)]" onClick={() => setOpen(false)}>
                  <div className="border-b border-line px-4 py-3">
                    <p className="text-[14px] font-semibold">{user.name}</p>
                    <p className="text-xs text-muted">{user.email}, signed in as {user.role}</p>
                  </div>
                  <div className="p-1.5">
                    {[{ href: '/orders', label: 'My orders' }, { href: '/wallet', label: 'Wallet' }, { href: '/my-reviews', label: 'My reviews' }, { href: '/support/tickets', label: 'Support tickets' }, { href: '/notifications', label: 'Notifications' }, ...(OPS_LINKS[role] ?? []), ...(MENU_LINKS[role] ?? [])].map((l) => (
                      <Link key={l.href} href={l.href} className="block rounded-md px-3 py-1.5 text-[14px] hover:bg-paper">{l.label}</Link>
                    ))}
                    <Link href="/system" className="block rounded-md px-3 py-1.5 text-[14px] hover:bg-paper">System status</Link>
                  </div>
                  <button onClick={logout} className="w-full border-t border-line px-4 py-2.5 text-left text-[14px] text-danger hover:bg-paper">Log out</button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex gap-5 overflow-x-auto border-t border-line px-5 py-2 md:hidden">
        {links.map((l) => <Link key={l.href} href={l.href} className={`shrink-0 text-sm ${isActive(l.href) ? 'font-semibold text-ink' : 'text-muted'}`}>{l.label}</Link>)}
      </div>
    </nav>
  );
}
