import Link from 'next/link';
import { RenderTag } from '@/components/RenderTag';
import { serverGet, serverSession } from '@/lib/server';
import { TicketLive } from './TicketLive';

/** MEMBER 6 — SSR: the ticket header is rendered on the server with the login cookie, then the chat runs over WebSockets. */
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Support chat' };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { token } = await serverSession();
  if (!token) return <p className="text-muted"><Link href={`/login?next=/support/tickets/${id}`} className="text-tomato underline">Log in</Link> to open this ticket.</p>;
  const ticket = await serverGet<any>(`/api/support/tickets/${id}`, { cache: 'no-store', token });
  if (!ticket) return <p className="text-muted">Ticket not found.</p>;
  return (
    <>
      <TicketLive initial={ticket} />
      <RenderTag mode="SSR" detail="then WebSockets" owner="Member 6" />
    </>
  );
}
