'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CityMap } from '@/components/CityMap';
import { CountUp } from '@/components/Motion';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { api, gatewayUrl, readCookie } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { TOKEN_COOKIE } from '@/lib/config';
import { ask, connectSocket } from '@/lib/socket';

/**
 * LIVE OPERATIONS CENTER — all five real-time methods of the system running side by side, in one screen:
 *   SSE           Member 1  GET /api/restaurants/live/stream        kitchen status pushed by the server
 *   Long polling  Member 2  GET /api/orders/kitchen/wait            request held until the board changes
 *   WebSockets    Member 4  socket.io /ws/tracking, room "fleet"    courier positions on every tick
 *   Webhooks      Member 3  provider -> Payments -> Orders          signed deliveries, read from the delivery log
 *   Short polling Member 5  GET /api/reviews/restaurant/:slug       asked every few seconds with If-None-Match (ETag/304)
 */

type Channel = 'sse' | 'longpoll' | 'ws' | 'webhook' | 'short';
interface FeedItem { id: number; at: number; channel: Channel; text: string; strong?: string }

const CHANNELS: { key: Channel; name: string; owner: string; route: string; color: string }[] = [
  { key: 'sse', name: 'Server-Sent Events', owner: 'Member 1', route: 'GET /api/restaurants/live/stream', color: '#e39b0b' },
  { key: 'longpoll', name: 'Long polling', owner: 'Member 2', route: 'GET /api/orders/kitchen/wait', color: '#3d82c4' },
  { key: 'webhook', name: 'Webhooks', owner: 'Member 3', route: 'POST /api/orders/webhooks/payment', color: '#b77ce0' },
  { key: 'ws', name: 'WebSockets', owner: 'Member 4', route: 'socket.io /ws/tracking', color: '#1f9d74' },
  { key: 'short', name: 'Short polling', owner: 'Member 5', route: 'GET /api/reviews/… + ETag', color: '#e0646f' },
];
const LABEL: Record<Channel, string> = { sse: 'SSE', longpoll: 'Long poll', ws: 'WebSocket', webhook: 'Webhook', short: 'Short poll' };
const PHASE: Record<string, string> = { to_restaurant: 'heading to the restaurant', at_restaurant: 'picking up', to_customer: 'heading to the customer', arrived: 'delivered' };
const STATUS: Record<string, string> = { placed: 'new', accepted: 'accepted', preparing: 'cooking', ready: 'ready for pickup', picked_up: 'picked up' };
const WINDOW_S = 60;
const BARS = 30;

function Center() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [now, setNow] = useState(Date.now());
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [up, setUp] = useState<Record<Channel, boolean>>({ sse: false, longpoll: false, ws: false, webhook: false, short: false });
  const [count, setCount] = useState<Record<Channel, number>>({ sse: 0, longpoll: 0, ws: 0, webhook: 0, short: 0 });
  const [extra, setExtra] = useState({ held: 0, notModified: 0, changed: 0, okHooks: 0, allHooks: 0 });
  const hits = useRef<Record<Channel, number[]>>({ sse: [], longpoll: [], ws: [], webhook: [], short: [] });
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [trips, setTrips] = useState<Record<string, any>>({});
  const seq = useRef(0);

  const log = (channel: Channel, text: string, strong?: string) =>
    setFeed((f) => [{ id: ++seq.current, at: Date.now(), channel, text, strong }, ...f].slice(0, 80));
  const hit = (channel: Channel, n = 1) => {
    const t = Date.now();
    for (let i = 0; i < n; i++) hits.current[channel].push(t);
    setCount((c) => ({ ...c, [channel]: c[channel] + n }));
  };
  const setOn = (channel: Channel, v: boolean) => setUp((u) => (u[channel] === v ? u : { ...u, [channel]: v }));

  useEffect(() => {
    const t = setInterval(() => {
      const cut = Date.now() - WINDOW_S * 1000;
      for (const k of Object.keys(hits.current) as Channel[]) hits.current[k] = hits.current[k].filter((x) => x > cut);
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(t);
  }, []);

  /* 1. SSE: every restaurant's status, pushed by the Restaurants Service */
  useEffect(() => {
    api<any[]>('/api/restaurants').then(setRestaurants).catch(() => undefined);
    const es = new EventSource(`${gatewayUrl}/api/restaurants/live/stream`);
    es.addEventListener('snapshot', () => setOn('sse', true));
    es.addEventListener('status', (e) => {
      const c = JSON.parse((e as MessageEvent).data);
      hit('sse');
      setRestaurants((l) => l.map((r) => (r.slug === c.slug ? { ...r, status: c.status, activeOrders: c.activeOrders, etaMinutes: c.etaMinutes } : r)));
      setRestaurants((l) => {
        const name = l.find((r) => r.slug === c.slug)?.name ?? c.slug;
        log('sse', `${c.reason}, now ${c.status}, ${c.etaMinutes}–${c.etaMinutes + 10} min`, name);
        return l;
      });
    });
    es.onerror = () => setOn('sse', false);
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 2. Long polling: the kitchen board; the Orders Service holds each request until something changes */
  useEffect(() => {
    let stop = false;
    let since = 0;
    let known = new Map<string, string>();
    let first = true;
    (async () => {
      while (!stop) {
        try {
          const t0 = Date.now();
          const r = await api(`/api/orders/kitchen/wait?since=${since}`);
          if (stop) break;
          setOn('longpoll', true);
          hit('longpoll');
          setExtra((x) => ({ ...x, held: Math.round((Date.now() - t0) / 100) / 10 }));
          if (r.changed) {
            since = r.boardVersion;
            const next = new Map<string, string>();
            for (const o of r.orders) {
              next.set(o.id, o.status);
              if (!first) {
                const was = known.get(o.id);
                if (!was) log('longpoll', `new order at ${o.restaurantName}, ${o.items.length} item${o.items.length === 1 ? '' : 's'}`, `#${o.code}`);
                else if (was !== o.status) log('longpoll', `is now ${STATUS[o.status] ?? o.status}`, `#${o.code}`);
              }
            }
            known = next;
            first = false;
            setOrders(r.orders);
          }
        } catch {
          setOn('longpoll', false);
          await new Promise((res) => setTimeout(res, 3000));
        }
      }
    })();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 3. WebSockets: the whole fleet, one message per courier per tick */
  useEffect(() => {
    const phases = new Map<string, string>();
    const s = connectSocket('/ws/tracking');
    s.on('connect', async () => {
      try {
        const res = await ask(s, 'watch_fleet');
        setTrips(Object.fromEntries((res.trips ?? []).map((t: any) => [t.orderId, t])));
        for (const t of res.trips ?? []) phases.set(t.orderId, t.phase);
        setOn('ws', true);
      } catch {
        setOn('ws', false);
      }
    });
    s.on('disconnect', () => setOn('ws', false));
    s.on('location', (snap: any) => {
      hit('ws');
      setTrips((m) => ({ ...m, [snap.orderId]: snap }));
      if (phases.get(snap.orderId) !== snap.phase) {
        phases.set(snap.orderId, snap.phase);
        log('ws', `is ${PHASE[snap.phase] ?? snap.phase}`, snap.courierName);
      }
      if (snap.phase === 'arrived') setTimeout(() => setTrips((m) => { const n = { ...m }; delete n[snap.orderId]; return n; }), 5000);
    });
    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 4. Webhooks: Payments signs and POSTs every payment event; we read its delivery log (admin only) */
  useEffect(() => {
    if (!isAdmin) return;
    let stop = false;
    let seen: Set<string> | null = null;
    const load = async () => {
      try {
        const rows = await api<any[]>('/api/payments/admin/deliveries');
        if (stop) return;
        setOn('webhook', true);
        const out = rows.filter((d) => d.direction === 'outgoing');
        setExtra((x) => ({ ...x, okHooks: out.filter((d) => d.success).length, allHooks: out.length }));
        if (seen) {
          const fresh = rows.filter((d) => !seen!.has(d.id)).reverse();
          if (fresh.length) hit('webhook', fresh.length);
          for (const d of fresh) log('webhook', `${d.direction === 'incoming' ? 'received from the provider' : `delivered to ${(d.url ?? '').split('/api/')[1]?.split('/')[0] ?? 'service'}`}, ${d.responseStatus ?? d.error ?? '…'}${d.durationMs ? ` in ${d.durationMs} ms` : ''}${d.attempt > 1 ? `, attempt ${d.attempt}` : ''}`, d.eventType ?? 'payment');
        }
        seen = new Set(rows.map((d) => d.id));
      } catch {
        setOn('webhook', false);
      }
    };
    load();
    const t = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  /* 5. Short polling: each restaurant's review feed in turn, with If-None-Match, so unchanged feeds cost a 304 */
  useEffect(() => {
    if (!restaurants.length) return;
    const slugs = restaurants.map((r) => r.slug);
    const names = Object.fromEntries(restaurants.map((r) => [r.slug, r.name]));
    const etags = new Map<string, string>();
    let i = 0;
    let stop = false;
    const tick = async () => {
      const slug = slugs[i++ % slugs.length];
      const token = readCookie(TOKEN_COOKIE);
      try {
        const res = await fetch(`${gatewayUrl}/api/reviews/restaurant/${slug}?limit=1`, {
          headers: { ...(etags.get(slug) ? { 'If-None-Match': etags.get(slug)! } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
        });
        if (stop) return;
        setOn('short', true);
        hit('short');
        if (res.status === 304) setExtra((x) => ({ ...x, notModified: x.notModified + 1 }));
        else if (res.ok) {
          const had = etags.has(slug);
          const tag = res.headers.get('etag');
          if (tag) etags.set(slug, tag);
          setExtra((x) => ({ ...x, changed: x.changed + 1 }));
          if (had) {
            const body = await res.json().catch(() => null);
            const review = body?.data?.reviews?.[0];
            log('short', review ? `new ${review.stars}★ review${review.comment ? `: “${String(review.comment).slice(0, 60)}”` : ''}` : 'review feed changed', names[slug]);
          }
        }
      } catch {
        setOn('short', false);
      }
    };
    const t = setInterval(tick, 2500);
    tick();
    return () => {
      stop = true;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurants.length]);

  const active = Object.values(trips).filter((t: any) => t.position && t.phase !== 'arrived');
  const inKitchen = orders.filter((o) => ['placed', 'accepted', 'preparing'].includes(o.status)).length;
  const waiting = orders.filter((o) => o.status === 'ready').length;
  const open = restaurants.filter((r) => r.status === 'open').length;
  const busy = restaurants.filter((r) => r.status === 'busy').length;
  const rate = (k: Channel) => hits.current[k].length;
  const bars = (k: Channel) => {
    const slot = (WINDOW_S * 1000) / BARS;
    const arr = new Array(BARS).fill(0);
    for (const t of hits.current[k]) {
      const idx = BARS - 1 - Math.floor((now - t) / slot);
      if (idx >= 0 && idx < BARS) arr[idx]++;
    }
    return arr;
  };
  const ago = (t: number) => {
    const s = Math.max(0, Math.round((now - t) / 1000));
    return s < 60 ? `${s}s ago` : `${Math.floor(s / 60)}m ago`;
  };
  const lastOf = (k: Channel) => hits.current[k][hits.current[k].length - 1];
  const detail: Record<Channel, string> = {
    sse: `${open} open, ${busy} busy`,
    longpoll: `last answer held ${extra.held}s`,
    webhook: isAdmin ? `${extra.okHooks}/${extra.allHooks} delivered with 2xx` : 'visible to admins',
    ws: `${active.length} courier${active.length === 1 ? '' : 's'} moving`,
    short: `${extra.notModified} × 304, ${extra.changed} × 200`,
  };

  return (
    <div className="console overflow-hidden">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-px border-b border-edge bg-edge sm:grid-cols-5">
        {[
          ['Kitchens open', `${open}`, `${busy} busy`],
          ['Orders in kitchens', `${inKitchen}`, 'placed, accepted or cooking'],
          ['Waiting for courier', `${waiting}`, 'ready for pickup'],
          ['Couriers on the road', `${active.length}`, 'positions over WebSocket'],
          ['Live messages', `${Object.values(count).reduce((a, b) => a + b, 0)}`, 'since you opened this page'],
        ].map(([k, v, d]) => (
          <div key={k} className="bg-console px-5 py-4">
            <p className="muted text-[12px]">{k}</p>
            <p className="display num mt-1 text-[30px] font-bold leading-none text-white"><CountUp value={Number(v)} /></p>
            <p className="muted mt-1.5 text-[11px]">{d}</p>
          </div>
        ))}
      </div>

      {/* the five channels */}
      <div className="grid gap-px border-b border-edge bg-edge md:grid-cols-5">
        {CHANNELS.map((c) => {
          const b = bars(c.key);
          const max = Math.max(1, ...b);
          const on = up[c.key];
          const last = lastOf(c.key);
          return (
            <div key={c.key} className="bg-console p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-white">
                  <span className={`h-2 w-2 rounded-full ${on ? 'live-dot' : ''}`} style={{ background: on ? c.color : '#3a4658' }} />
                  {c.name}
                </span>
                <span className="muted text-[11px]">{c.owner}</span>
              </div>
              <p className="muted mt-1 truncate font-mono text-[10.5px]" title={c.route}>{c.route}</p>
              <div className="mt-3 flex h-10 items-end gap-[2px]" aria-label={`${rate(c.key)} messages in the last minute`}>
                {b.map((n, i) => (
                  <span key={i} className="flex-1 rounded-[1px]" style={{ height: `${n ? Math.max(12, (n / max) * 100) : 6}%`, background: n ? c.color : '#1a2537', opacity: n ? 0.55 + 0.45 * (i / BARS) : 1 }} />
                ))}
              </div>
              <div className="mt-2.5 flex items-baseline justify-between">
                <span className="display num text-xl font-bold text-white">{count[c.key]}</span>
                <span className="muted text-[11px]">{last ? ago(last) : on ? 'connected' : c.key === 'webhook' && !isAdmin ? 'admin only' : 'connecting…'}</span>
              </div>
              <p className="muted mt-0.5 text-[11px]">{detail[c.key]}</p>
            </div>
          );
        })}
      </div>

      {/* map + event stream */}
      <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="relative aspect-square border-edge lg:border-r">
          <CityMap
            theme="dark"
            restaurants={restaurants.map((r) => ({ slug: r.slug, name: r.name, status: r.status, location: r.location }))}
            couriers={active.map((t: any) => ({ id: t.courierId, name: t.courierName, position: t.position, color: t.color, label: t.courierName?.split(' ')[0] }))}
          />
          <div className="absolute bottom-3 left-3 flex gap-4 rounded-md border border-edge bg-console/90 px-3 py-1.5 text-[11px] backdrop-blur">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px] bg-[#1f9d74]" />open</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px] bg-mustard" />busy</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px] bg-[#7d8798]" />closed</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-white/70" />courier</span>
          </div>
        </div>
        <div className="flex max-h-[640px] min-h-0 flex-col lg:max-h-none lg:[contain:size]">
          <div className="flex items-center justify-between border-b border-edge px-5 py-3">
            <h2 className="text-[14px] font-semibold text-white">Event stream</h2>
            <span className="muted text-[11px]">newest first, every channel</span>
          </div>
          <ol className="flex-1 overflow-y-auto">
            <AnimatePresence initial={false}>
            {feed.map((e) => {
              const c = CHANNELS.find((x) => x.key === e.channel)!;
              return (
                <motion.li layout key={e.id} initial={{ opacity: 0, x: 24, backgroundColor: `${c.color}26` }} animate={{ opacity: 1, x: 0, backgroundColor: 'rgba(0,0,0,0)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], backgroundColor: { duration: 1.6 } }} className="flex gap-3 border-b border-edge/70 px-5 py-2.5 text-[13px]">
                  <span className="num muted w-16 shrink-0 pt-px text-[11px]">{new Date(e.at).toLocaleTimeString('en-GB', { hour12: false })}</span>
                  <span className="w-20 shrink-0"><span className="rounded px-1.5 py-0.5 text-[10.5px] font-semibold" style={{ background: `${c.color}22`, color: c.color }}>{LABEL[e.channel]}</span></span>
                  <span className="min-w-0 flex-1">{e.strong ? <b className="font-semibold text-white">{e.strong} </b> : null}<span className="text-[#c4cedb]">{e.text}</span></span>
                </motion.li>
              );
            })}
            </AnimatePresence>
            {!feed.length ? (
              <li className="px-5 py-10 text-center text-[13px]">
                <p className="text-white">All five channels are listening.</p>
                <p className="muted mx-auto mt-1 max-w-sm">Place an order as a customer in another window, then accept it on the kitchen board. Every step shows up here the moment it happens.</p>
              </li>
            ) : null}
          </ol>
        </div>
      </div>
    </div>
  );
}

export default function LiveOpsPage() {
  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-[34px] font-bold sm:text-[40px]">Live operations</h1>
          <p className="mt-2 text-[16px] text-muted">The five real-time methods of the system, running side by side: what each one carries, how often, and the events as they happen.</p>
        </div>
      </header>
      <RequireLogin roles={['staff', 'admin']}><Center /></RequireLogin>
      <RenderTag mode="CSR" detail="SSE, long poll, WebSocket, webhooks, short poll" owner="All members" />
    </div>
  );
}
