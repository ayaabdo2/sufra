import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="display text-5xl font-bold text-line" aria-hidden>404</p>
      <h1 className="mt-4 text-[38px] font-bold">This plate is empty</h1>
      <p className="mt-2 text-lg text-muted">The page you asked for is not on the menu.</p>
      <Link href="/restaurants" className="btn btn-primary mt-6">See the restaurants</Link>
    </div>
  );
}
