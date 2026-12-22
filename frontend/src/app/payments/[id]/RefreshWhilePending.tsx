'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** While the provider's webhook hasn't arrived yet, re-run the SSR page every 1.5 s (router.refresh). */
export function RefreshWhilePending() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 1500);
    return () => clearInterval(t);
  }, [router]);
  return <p className="mt-6 font-semibold text-[#8a6300]">Waiting for the provider to confirm…</p>;
}
