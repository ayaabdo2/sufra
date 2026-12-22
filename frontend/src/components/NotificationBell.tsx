'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { gatewayUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from './Toasts';

/**
 * MEMBER 7 — REAL-TIME (Server-Sent Events).
 * One EventSource per logged-in customer: GET /api/notifications/stream?token=...
 * The server pushes `hello` (unread count) then `notification` events; the browser reconnects automatically.
 */
export function NotificationBell() {
  const { token } = useAuth();
  const toast = useToast();
  const [unread, setUnread] = useState(0);
  const [live, setLive] = useState(false);
  const [ring, setRing] = useState(false);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  useEffect(() => {
    if (!token) return;
    const es = new EventSource(`${gatewayUrl}/api/notifications/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('hello', (e) => {
      setLive(true);
      setUnread(JSON.parse((e as MessageEvent).data).unread);
    });
    es.addEventListener('notification', (e) => {
      const n = JSON.parse((e as MessageEvent).data);
      setUnread((u) => u + 1);
      setRing(true);
      setTimeout(() => setRing(false), 1200);
      toastRef.current({ title: n.title, body: n.body, link: n.link, tone: n.type === 'promo' ? 'promo' : 'info' });
    });
    es.onerror = () => setLive(false);
    const onRead = () => setUnread(0);
    window.addEventListener('sf:notifications-read', onRead);
    return () => {
      es.close();
      window.removeEventListener('sf:notifications-read', onRead);
    };
  }, [token]);

  if (!token) return null;
  return (
    <Link href="/notifications" className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-white hover:border-ink" aria-label={`Notifications, ${unread} unread`} title={live ? 'Live notifications connected (SSE)' : 'Connecting…'}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={ring ? 'animate-bounce' : ''}>
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" />
      </svg>
      {unread > 0 ? <span className="num absolute -right-1 -top-1 min-w-5 rounded-full bg-tomato px-1 text-center text-xs font-bold text-white">{unread > 99 ? '99+' : unread}</span> : null}
      <span className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${live ? 'bg-molokhia' : 'bg-line'}`} />
    </Link>
  );
}
