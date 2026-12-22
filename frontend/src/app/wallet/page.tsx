'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { egp, timeAgo } from '@/lib/format';

/** MEMBER 3 — CSR: balance, history and card payments are private, loaded in the browser with the JWT. */
function Wallet() {
  const toast = useToast();
  const [wallet, setWallet] = useState<any>(null);
  const [txns, setTxns] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [amount, setAmount] = useState(250);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api('/api/wallets/me').then(setWallet);
    api<any[]>('/api/wallets/me/transactions').then(setTxns);
    api<any[]>('/api/payments/me').then(setPayments);
  }, []);

  async function topUp() {
    setBusy(true);
    try {
      // Idempotency-Key: a double click cannot create two payments
      const r = await api('/api/wallets/topup', { method: 'POST', json: { amount }, headers: { 'Idempotency-Key': `${amount}-${Math.floor(Date.now() / 10000)}` } });
      window.location.href = r.checkoutUrl;
    } catch (e: any) {
      toast({ title: 'Top-up failed', body: e.message, tone: 'error' });
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_1.4fr]">
      <section>
        <div className="rounded-3xl bg-molokhia p-6 text-white">
          <p className="opacity-80">Balance</p>
          <p className="num display text-6xl font-extrabold">{wallet ? egp(wallet.balance) : '…'}</p>
          <p className="mt-2 text-sm opacity-80">Refunds from support land here instantly.</p>
        </div>
        <div className="card mt-6 p-5">
          <p className="display text-xl font-bold">Top up by card</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[100, 250, 500, 1000].map((a) => <button key={a} onClick={() => setAmount(a)} className={`btn ${amount === a ? 'btn-dark' : 'btn-ghost'}`}>{egp(a)}</button>)}
          </div>
          <label className="mt-3 block text-sm text-muted">Other amount
            <input type="number" className="input mt-1" min={50} max={5000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          </label>
          <p className="mt-1 text-xs text-muted">Between EGP 50 and EGP 5,000.</p>
          <button className="btn btn-primary mt-3 w-full" onClick={topUp} disabled={busy}>Top up {egp(amount)}</button>
        </div>
        {payments.length ? (
          <div className="mt-6">
            <p className="mb-2 font-semibold">Card payments</p>
            <ul className="space-y-1 text-sm">
              {payments.slice(0, 5).map((p) => (
                <li key={p.id}><Link href={`/payments/${p.id}`} className="flex justify-between rounded-lg px-2 py-1 hover:bg-white"><span>{p.description}</span><span className={p.status === 'succeeded' ? 'text-molokhia' : 'text-muted'}>{p.status}</span></Link></li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
      <section>
        <h2 className="mb-3 text-3xl font-bold">History</h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {txns.map((t) => (
            <li key={t.id} className="flex items-center gap-4 p-4">
              <span className={`grid h-10 w-10 place-items-center rounded-full text-lg ${t.type === 'credit' ? 'bg-[#e3f1e5]' : 'bg-paper'}`}>{t.type === 'credit' ? '↓' : '↑'}</span>
              <span className="flex-1">{t.reason}<br /><span className="text-xs text-muted">{timeAgo(t.at)}</span></span>
              <span className={`num text-lg font-bold ${t.type === 'credit' ? 'text-molokhia' : ''}`}>{t.type === 'credit' ? '+' : '−'}{egp(t.amount)}</span>
            </li>
          ))}
          {!txns.length ? <li className="p-4 text-muted">No transactions yet.</li> : null}
        </ul>
      </section>
    </div>
  );
}
export default function WalletPage() {
  return (
    <div>
      <PageHeader title="Wallet" intro="Pay for orders in one tap. Card top-ups are confirmed by the payment provider’s webhook in about a second." />
      <RequireLogin><Wallet /></RequireLogin>
      <RenderTag mode="CSR" owner="Member 3" />
    </div>
  );
}
