'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { RenderTag } from '@/components/RenderTag';
import { useAuth } from '@/lib/auth';
import { ZONES } from '@/lib/format';

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '', area: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register(form.name, form.email, form.password, form.area);
      router.push('/restaurants');
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-5xl font-extrabold">Create your account</h1>
      <p className="mt-2 text-muted">New customers get EGP 300 in their wallet for the first orders.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block">Full name<input className="input mt-1" required minLength={2} value={form.name} onChange={set('name')} autoComplete="name" /></label>
        <label className="block">Email<input className="input mt-1" type="email" required value={form.email} onChange={set('email')} autoComplete="email" /></label>
        <label className="block">Password<input className="input mt-1" type="password" required minLength={6} value={form.password} onChange={set('password')} autoComplete="new-password" /></label>
        <label className="block">Your area
          <select className="input mt-1" value={form.area} onChange={set('area')}>
            <option value="">Choose later</option>
            {ZONES.map((z) => <option key={z.name}>{z.name}</option>)}
          </select>
        </label>
        {error ? <p className="text-tomato">{error}</p> : null}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <RenderTag mode="CSR" owner="Shared (Auth)" />
    </div>
  );
}
