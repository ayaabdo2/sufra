import '@fontsource/schibsted-grotesk/500.css';
import '@fontsource/schibsted-grotesk/600.css';
import '@fontsource/schibsted-grotesk/700.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import '@fontsource/cairo/700.css';
import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Nav } from '@/components/Nav';
import { ToastProvider } from '@/components/Toasts';
import { AuthProvider } from '@/lib/auth';

export const metadata: Metadata = {
  title: { default: 'Sufra — food from Cairo’s kitchens', template: '%s | Sufra' },
  description: 'Order from Cairo restaurants, track your courier live, pay by wallet or card.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <ToastProvider>
            <Nav />
            <main className="mx-auto max-w-6xl px-5 pb-24 pt-10">{children}</main>
            <footer className="border-t border-line bg-white">
              <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted">
                <p><span className="display font-semibold text-ink">Sufra</span> is a CS425 service-oriented system: Next.js, an API gateway and 15 NestJS microservices.</p>
                <p className="flex gap-5">
                  <Link href="/live" className="hover:text-ink">Live operations</Link>
                  <Link href="/system" className="hover:text-ink">System status</Link>
                  <Link href="/how-ordering-works" className="hover:text-ink">How it works</Link>
                </p>
              </div>
            </footer>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
