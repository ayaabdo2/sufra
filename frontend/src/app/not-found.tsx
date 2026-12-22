import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-8xl" aria-hidden>🍽️</p>
      <h1 className="mt-4 text-5xl font-extrabold">This plate is empty</h1>
      <p className="mt-2 text-lg text-muted">The page you asked for is not on the menu.</p>
      <Link href="/restaurants" className="btn btn-primary mt-6">See the restaurants</Link>
    </div>
  );
}
