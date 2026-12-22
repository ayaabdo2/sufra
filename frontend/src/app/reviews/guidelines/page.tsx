import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';

/** MEMBER 5 — SSG: the review rules are static content, generated once at build time. */
export const dynamic = 'force-static';
export const metadata = { title: 'Review guidelines' };

export default async function GuidelinesPage() {
  const g = await serverGet<any>('/api/reviews/guidelines', { cache: 'force-cache' });
  return (
    <div className="max-w-3xl">
      <PageHeader title="Review guidelines" intro="Honest reviews help restaurants improve and help everyone choose." />
      <ul className="space-y-5">
        {(g?.rules ?? []).map((r: any) => (
          <li key={r.title} className="border-l-4 border-mustard pl-4">
            <p className="display text-xl font-bold">{r.title}</p>
            <p className="text-muted">{r.text}</p>
          </li>
        ))}
      </ul>
      <h2 className="mb-3 mt-10 text-2xl font-bold">Tags you can add</h2>
      <div className="flex flex-wrap gap-2">{(g?.tags ?? []).map((t: string) => <span key={t} className="pill bg-white text-ink">{t}</span>)}</div>
      <RenderTag mode="SSG" detail="built once" owner="Member 5" />
    </div>
  );
}
