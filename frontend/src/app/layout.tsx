import '@fontsource/bricolage-grotesque/500.css';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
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
            <main className="mx-auto max-w-6xl px-4 pb-24 pt-8">{children}</main>
            <footer className="border-t border-line py-8 text-center text-sm text-muted">
              Sufra, a CS425 service-oriented system: Next.js, an API gateway and 15 NestJS microservices.{' '}
              <Link href="/system" className="underline">System status</Link>
            </footer>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
