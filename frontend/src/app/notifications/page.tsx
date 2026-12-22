import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { timeAgo } from '@/lib/format';
import { serverGet, serverSession } from '@/lib/server';
import { MarkAllRead } from './MarkAllRead';

/**
 * MEMBER 7 — SSR: the personal inbox is rendered on the server for each request using the login cookie.
 * New notifications keep arriving over SSE through the bell in the navigation bar.
 */
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifications' };

const ICON: Record<string, string> = { order: '🧾', delivery: '🛵', payment: '💳', review: '⭐', support: '💬', promo: '🎁', restaurant: '🍽️', system: '📣' };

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
      <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
        {items.map((n: any) => (
          <li key={n.id}>
            <Link href={n.link || '#'} className={`flex gap-4 p-4 hover:bg-paper ${n.read ? 'opacity-60' : ''}`}>
              <span className="text-2xl">{ICON[n.type] ?? '•'}</span>
              <span className="flex-1"><b>{n.title}</b>{!n.read ? <span className="ml-2 inline-block h-2 w-2 rounded-full bg-tomato" /> : null}<br /><span className="text-muted">{n.body}</span></span>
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
