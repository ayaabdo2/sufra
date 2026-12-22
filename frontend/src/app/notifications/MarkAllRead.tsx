'use client';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export function MarkAllRead() {
  const router = useRouter();
  return (
    <button
      className="btn btn-ghost"
      onClick={async () => {
        await api('/api/notifications/read-all', { method: 'POST' });
        window.dispatchEvent(new Event('sf:notifications-read')); // the bell resets its counter
        router.refresh(); // re-runs the SSR page
      }}
    >
      Mark all as read
    </button>
  );
}
