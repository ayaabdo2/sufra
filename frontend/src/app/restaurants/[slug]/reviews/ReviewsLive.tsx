'use client';
import { useEffect, useRef, useState } from 'react';
import { Stars } from '@/components/Stars';
import { useToast } from '@/components/Toasts';
import { api, readCookie } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { PUBLIC_GATEWAY, TOKEN_COOKIE } from '@/lib/config';
import { timeAgo } from '@/lib/format';

const POLL_MS = 5000;

/**
 * SHORT POLLING with ETags. Every 5 s we ask again, sending the version we already have in If-None-Match.
 * Nothing new -> the services answer 304 with an empty body, so polling stays cheap.
 */
async function poll(path: string, etag: string | null) {
  const token = readCookie(TOKEN_COOKIE);
  const res = await fetch(`${PUBLIC_GATEWAY}${path}`, {
    headers: { ...(etag ? { 'If-None-Match': etag } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    cache: 'no-store',
  });
  if (res.status === 304) return { changed: false as const };
  const body = await res.json();
  return { changed: true as const, data: body.data, etag: res.headers.get('etag') };
}

export function ReviewsLive({ slug, initialFeed, initialSummary }: { slug: string; initialFeed: any; initialSummary: any }) {
  const toast = useToast();
  const { user } = useAuth();
  const [feed, setFeed] = useState<any[]>(initialFeed?.reviews ?? []);
  const [summary, setSummary] = useState<any>(initialSummary);
  const [stats, setStats] = useState({ polls: 0, notModified: 0, lastAt: null as Date | null });
  const [fresh, setFresh] = useState<string[]>([]);
  const etags = useRef<{ feed: string | null; summary: string | null }>({
    feed: initialFeed ? `"v${initialFeed.version}"` : null,
    summary: initialSummary ? `"v${initialSummary.version}"` : null,
  });

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const [f, s] = await Promise.all([poll(`/api/reviews/restaurant/${slug}?limit=30`, etags.current.feed), poll(`/api/ratings/restaurant/${slug}`, etags.current.summary)]);
        if (f.changed) {
          etags.current.feed = f.etag;
          setFeed((old) => {
            const known = new Set(old.map((r) => r.id));
            const added = f.data.reviews.filter((r: any) => !known.has(r.id)).map((r: any) => r.id);
            if (added.length && old.length) setFresh(added);
            return f.data.reviews;
          });
        }
        if (s.changed) {
          etags.current.summary = s.etag;
          setSummary(s.data);
        }
        setStats((st) => ({ polls: st.polls + 1, notModified: st.notModified + (f.changed ? 0 : 1) + (s.changed ? 0 : 1), lastAt: new Date() }));
      } catch {
        /* next tick tries again */
      }
      if (!stop) setTimeout(tick, POLL_MS);
    };
    const t = setTimeout(tick, POLL_MS);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [slug]);

  async function helpful(id: string) {
    if (!user) return toast({ title: 'Log in to mark reviews helpful' });
    const r = await api(`/api/reviews/${id}/helpful`, { method: 'POST' });
    setFeed((l) => l.map((x) => (x.id === id ? r : x)));
  }
  async function reply(id: string) {
    const text = window.prompt('Public reply from the restaurant');
    if (!text) return;
    try {
      const r = await api(`/api/reviews/${id}/reply`, { method: 'POST', json: { text } });
      setFeed((l) => l.map((x) => (x.id === id ? r : x)));
    } catch (e: any) {
      toast({ title: 'Reply failed', body: e.message, tone: 'error' });
    }
  }

  const dist = summary?.distribution ?? {};
  const total = summary?.count ?? 0;
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_2fr]">
      <aside className="self-start lg:sticky lg:top-24">
        <div className="card p-6">
          <p className="num display text-7xl font-extrabold">{total ? summary.average.toFixed(1) : '—'}</p>
          <Stars value={summary?.average ?? 0} size="text-2xl" />
          <p className="mt-1 text-muted">{total} review{total === 1 ? '' : 's'}</p>
          <div className="mt-4 space-y-1.5">
            {[5, 4, 3, 2, 1].map((n) => (
              <div key={n} className="flex items-center gap-2 text-sm">
                <span className="w-3">{n}</span>
                <div className="h-2 flex-1 rounded-full bg-line"><div className="h-2 rounded-full bg-mustard" style={{ width: `${total ? ((dist[n] ?? 0) / total) * 100 : 0}%` }} /></div>
                <span className="num w-6 text-right text-muted">{dist[n] ?? 0}</span>
              </div>
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div><dt className="text-sm text-muted">Food</dt><dd className="num text-2xl font-bold">{summary?.food?.toFixed?.(1) ?? '—'}</dd></div>
            <div><dt className="text-sm text-muted">Delivery</dt><dd className="num text-2xl font-bold">{summary?.delivery?.toFixed?.(1) ?? '—'}</dd></div>
          </dl>
        </div>
        <p className="mt-3 text-xs text-muted">
          Checking for new reviews every 5 s. {stats.polls} checks, {stats.notModified} answered “304 Not Modified”.{stats.lastAt ? ` Last check ${stats.lastAt.toLocaleTimeString('en-GB')}.` : ''}
        </p>
      </aside>
      <ul className="space-y-4">
        {feed.map((r) => (
          <li key={r.id} className={`card p-5 ${fresh.includes(r.id) ? 'flash' : ''}`}>
            <div className="flex flex-wrap items-center gap-3">
              <b>{r.userName}</b>
              <Stars value={r.stars} />
              <span className="text-sm text-muted">food {r.food}/5, delivery {r.delivery}/5</span>
              <span className="ml-auto text-sm text-muted">{timeAgo(r.createdAt)}</span>
            </div>
            {r.comment ? <p className="mt-2 text-lg">{r.comment}</p> : null}
            {r.tags?.length ? <div className="mt-2 flex flex-wrap gap-1.5">{r.tags.map((t: string) => <span key={t} className="pill bg-paper text-muted">{t}</span>)}</div> : null}
            {r.reply ? (
              <div className="mt-3 rounded-xl border-l-4 border-molokhia bg-paper p-3 text-sm">
                <p className="font-semibold">Reply from the restaurant</p>
                <p>{r.reply.text}</p>
              </div>
            ) : null}
            <div className="mt-3 flex gap-2">
              <button onClick={() => helpful(r.id)} className={`btn btn-ghost text-sm ${r.helpfulByMe ? 'border-ink' : ''}`}>Helpful ({r.helpfulCount})</button>
              {user && ['staff', 'admin'].includes(user.role) && !r.reply ? <button onClick={() => reply(r.id)} className="btn btn-ghost text-sm">Reply</button> : null}
            </div>
          </li>
        ))}
        {!feed.length ? <li className="card p-8 text-center text-muted">No reviews yet. Reviews appear here a few seconds after they are written.</li> : null}
      </ul>
    </div>
  );
}
