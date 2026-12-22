'use client';
import { useEffect, useState } from 'react';
import { CityMap } from '@/components/CityMap';
import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { RequireLogin } from '@/components/RequireLogin';
import { useToast } from '@/components/Toasts';
import { api } from '@/lib/api';
import { ask, connectSocket } from '@/lib/socket';

const PHASE: Record<string, string> = { to_restaurant: 'To restaurant', at_restaurant: 'Picking up', to_customer: 'To customer', arrived: 'Delivered' };

/** MEMBER 4 — CSR + WebSockets: the whole fleet moving live (room "fleet"), for couriers, staff and admins. */
function Dispatch() {
  const toast = useToast();
  const [trips, setTrips] = useState<Record<string, any>>({});
  const [couriers, setCouriers] = useState<any[]>([]);
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [live, setLive] = useState(false);

  const loadLists = () => {
    api<any[]>('/api/delivery/couriers').then(setCouriers);
    api<any[]>('/api/delivery/jobs/active').then(setJobs).catch(() => undefined);
  };

  useEffect(() => {
    loadLists();
    api<any[]>('/api/restaurants').then(setRestaurants);
    const s = connectSocket('/ws/tracking');
    s.on('connect', async () => {
      try {
        const res = await ask(s, 'watch_fleet');
        setTrips(Object.fromEntries((res.trips ?? []).map((t: any) => [t.orderId, t])));
        setLive(true);
      } catch (e: any) {
        toast({ title: 'Fleet view refused', body: e.message, tone: 'error' });
      }
    });
    s.on('disconnect', () => setLive(false));
    s.on('location', (snap: any) => {
      setTrips((m) => ({ ...m, [snap.orderId]: snap }));
      if (snap.phase === 'arrived') {
        loadLists();
        setTimeout(() => setTrips((m) => { const n = { ...m }; delete n[snap.orderId]; return n; }), 4000);
      }
    });
    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const complete = async (orderId: string) => {
    await api(`/api/delivery/jobs/order/${orderId}/complete`, { method: 'POST' });
    toast({ title: 'Marked as delivered' });
    loadLists();
  };

  const active = Object.values(trips).filter((t: any) => t.position);
  const idle = couriers.filter((c) => !active.some((t: any) => t.courierId === c.id));
  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="card relative aspect-square p-2">
        <CityMap
          restaurants={restaurants.map((r) => ({ slug: r.slug, name: r.name, emoji: r.emoji, status: r.status, location: r.location }))}
          couriers={[
            ...idle.map((c) => ({ id: c.id, name: c.name, position: c.position, color: '#9aa59d', vehicle: c.vehicle })),
            ...active.map((t: any) => ({ id: t.courierId, name: t.courierName, position: t.position, color: t.color, vehicle: t.vehicle, label: t.courierName?.split(' ')[0] })),
          ]}
          showLabels={false}
        />
        <span className={`pill absolute right-4 top-4 ${live ? 'bg-[#e3f1e5] text-molokhia' : 'bg-paper text-muted'}`}>
          <span className={`h-2 w-2 rounded-full ${live ? 'bg-molokhia live-dot' : 'bg-muted'}`} />{live ? `Live, ${active.length} on the road` : 'Connecting…'}
        </span>
      </div>
      <aside className="space-y-6">
        <section>
          <h2 className="mb-2 text-2xl font-bold">On the road</h2>
          <ul className="space-y-2">
            {active.map((t: any) => {
              const job = jobs.find((j) => j.orderId === t.orderId);
              return (
                <li key={t.orderId} className="card flex items-center gap-3 p-3">
                  <span className="h-3 w-3 rounded-full" style={{ background: t.color }} />
                  <span className="flex-1"><b>{t.courierName}</b> <span className="text-muted">{job ? `#${job.orderCode}, ${job.restaurantName} → ${job.area}` : ''}</span><br /><span className="text-sm">{PHASE[t.phase]}, {t.progress}%</span></span>
                  {t.phase !== 'arrived' ? <button className="btn btn-ghost text-xs" onClick={() => complete(t.orderId)}>Complete</button> : null}
                </li>
              );
            })}
            {!active.length ? <li className="text-muted">No deliveries right now. Mark an order ready on the kitchen board to dispatch a courier.</li> : null}
          </ul>
        </section>
        <section>
          <h2 className="mb-2 text-2xl font-bold">Waiting for a job</h2>
          <p className="text-muted">{idle.filter((c) => c.status === 'available').map((c) => c.name.split(' ')[0]).join(', ') || 'Everyone is busy.'}</p>
        </section>
      </aside>
    </div>
  );
}
export default function DispatchPage() {
  return (
    <div>
      <PageHeader title="Live dispatch" intro="Every courier on one map. Positions arrive over a WebSocket on each tick of the Tracking Service." />
      <RequireLogin roles={['courier', 'staff', 'admin']}><Dispatch /></RequireLogin>
      <RenderTag mode="CSR" detail="+ WebSockets" owner="Member 4" />
    </div>
  );
}
