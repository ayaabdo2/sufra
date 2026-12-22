'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import Link from 'next/link';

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
            <div className={`rounded-2xl border p-3 shadow-xl ${t.tone === 'error' ? 'border-tomato bg-[#fff1ef]' : t.tone === 'promo' ? 'border-mustard bg-[#fff8db]' : t.tone === 'success' ? 'border-molokhia bg-[#eef6ef]' : 'border-line bg-white'}`}>
              <p className="font-semibold">{t.title}</p>
              {t.body ? <p className="text-sm text-muted">{t.body}</p> : null}
            </div>
          );
          return t.link ? <Link key={t.id} href={t.link}>{inner}</Link> : <div key={t.id}>{inner}</div>;
        })}
      </div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);
