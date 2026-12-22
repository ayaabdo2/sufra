'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { RenderTag } from '@/components/RenderTag';
import { useAuth } from '@/lib/auth';

const DEMO = [
  { label: 'Customer', hint: 'order, track, review, chat', email: 'customer@sufra.app', password: 'Customer@123' },
  { label: 'Restaurant staff', hint: 'kitchen board, support desk', email: 'staff@sufra.app', password: 'Staff@123' },
  { label: 'Courier', hint: 'live dispatch map', email: 'courier@sufra.app', password: 'Courier@123' },
  { label: 'Admin', hint: 'everything, offers, webhooks', email: 'admin@sufra.app', password: 'Admin@123' },
];

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get('next') ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent | React.MouseEvent, creds?: { email: string; password: string }) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(creds?.email ?? email, creds?.password ?? password);
      router.push(next);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-10 md:grid-cols-2">
      <div>
        <h1 className="text-5xl font-extrabold">Log in</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">Email<input className="input mt-1" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          <label className="block">Password<input className="input mt-1" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
          {error ? <p className="text-tomato">{error}</p> : null}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        </form>
        <p className="mt-4 text-muted">New to Sufra? <Link href="/register" className="text-tomato underline">Create an account</Link></p>
      </div>
      <div className="rounded-3xl bg-white p-6 ring-1 ring-line">
        <p className="display text-xl font-bold">Try a demo account</p>
        <p className="text-sm text-muted">Each role sees different pages.</p>
        <div className="mt-4 space-y-2">
          {DEMO.map((d) => (
            <button key={d.email} className="flex w-full items-center justify-between rounded-2xl border border-line px-4 py-3 text-left hover:border-ink" onClick={(e) => submit(e, d)} disabled={busy}>
              <span><b>{d.label}</b><span className="block text-sm text-muted">{d.hint}</span></span>
              <span className="text-xs text-muted">{d.email}</span>
            </button>
          ))}
        </div>
      </div>
      <RenderTag mode="CSR" owner="Shared (Auth)" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
