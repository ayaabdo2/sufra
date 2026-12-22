'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth';

/** Wraps CSR pages that need a logged-in user (or a given role). */
export function RequireLogin({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, ready } = useAuth();
  const path = usePathname();
  if (!ready) return <p className="text-muted">Loading…</p>;
  if (!user)
    return (
      <div className="card mx-auto max-w-md p-8 text-center">
        <p className="display text-2xl font-bold">Log in to continue</p>
        <Link href={`/login?next=${path}`} className="btn btn-primary mt-4">Log in</Link>
      </div>
    );
  if (roles && !roles.includes(user.role)) return <p className="text-muted">This page is for {roles.join(' or ')} accounts. Log in with the matching demo account.</p>;
  return <>{children}</>;
}
