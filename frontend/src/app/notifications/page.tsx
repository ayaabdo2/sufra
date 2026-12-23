import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { timeAgo } from '@/lib/format';
import { serverGet, serverSession } from '@/lib/server';
import { MarkAllRead } from './MarkAllRead';
import { clean } from '@/lib/format';

/**
 * MEMBER 7 — SSR: the personal inbox is rendered on the server for each request using the login cookie.
 * New notifications keep arriving over SSE through the bell in the navigation bar.
 */
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifications' };

const ICON: Record<string, string> = { order: '#0b5d5e', delivery: '#2f6fa8', payment: '#13795b', review: '#e39b0b', support: '#8b3fb5', promo: '#b4372d', restaurant: '#0f1728', system: '#5c6577' };

export default async function NotificationsPage() {
  const { token } = await serverSession();
  if (!token) return <p className="text-muted"><Link href="/login?next=/notifications" className="text-tomato underline">Log in</Link> to see your notifications.</p>;
  const data = await serverGet<any>('/api/notifications/me', { cache: 'no-store', token });
  const items = data?.items ?? [];
  return (
    <div className="max-w-3xl">
      <PageHeader title="Notifications" intro={`${data?.unread ?? 0} unread. Order updates, refunds, replies and offers arrive here the moment they happen.`}>
        {data?.unread ? <MarkAllRead /> : null}
      </PageHeader>
      <ul className="divide-y divide-line rounded-xl border border-line bg-white">
        {items.map((n: any) => (
          <li key={n.id}>
            <Link href={n.link || '#'} className={`flex gap-4 p-4 hover:bg-paper ${n.read ? 'opacity-60' : ''}`}>
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ICON[n.type] ?? '#5c6577' }} title={n.type} />
              <span className="flex-1"><b>{clean(n.title)}</b>{!n.read ? <span className="ml-2 inline-block h-2 w-2 rounded-full bg-tomato" /> : null}<br /><span className="text-muted">{clean(n.body)}</span></span>
              <span className="whitespace-nowrap text-right text-xs text-muted">{timeAgo(n.createdAt)}<br />{n.source}</span>
            </Link>
          </li>
        ))}
        {!items.length ? <li className="p-4 text-muted">Nothing yet.</li> : null}
      </ul>
      <RenderTag mode="SSR" detail="per request, uses the login cookie" owner="Member 7" />
    </div>
  );
}
