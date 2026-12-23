'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import Link from 'next/link';
import { clean } from '@/lib/format';

interface Toast { id: number; title: string; body?: string; link?: string; tone?: 'info' | 'error' | 'success' | 'promo' }
const Ctx = createContext<(t: Omit<Toast, 'id'>) => void>(() => undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 6000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed right-4 top-20 z-50 flex w-80 flex-col gap-2" aria-live="polite">
        {toasts.map((t) => {
          const inner = (
            <div className={`slide-in rounded-xl border border-line border-l-[3px] bg-white p-3 shadow-[0_12px_32px_-14px_rgba(15,23,40,.35)] ${t.tone === 'error' ? 'border-l-danger' : t.tone === 'promo' ? 'border-l-mustard' : t.tone === 'success' ? 'border-l-molokhia' : 'border-l-tomato'}`}>
              <p className="text-[14px] font-semibold">{clean(t.title)}</p>
              {t.body ? <p className="text-sm text-muted">{clean(t.body)}</p> : null}
            </div>
          );
          return t.link ? <Link key={t.id} href={t.link}>{inner}</Link> : <div key={t.id}>{inner}</div>;
        })}
      </div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);
