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
  const available = idle.filter((c) => c.status === 'available');
  return (
    <div className="console overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-edge px-5 py-3 text-[13px]">
        <span className="flex items-center gap-2 font-medium">
          <span className={`h-2 w-2 rounded-full ${live ? 'live-dot bg-mustard' : 'bg-fog'}`} />
          {live ? 'Fleet socket connected' : 'Connecting to the fleet socket…'}
        </span>
        <span className="muted">On the road <b className="num ml-1 text-white">{active.length}</b></span>
        <span className="muted">Available <b className="num ml-1 text-white">{available.length}</b></span>
        <span className="muted">Fleet <b className="num ml-1 text-white">{couriers.length}</b></span>
        <span className="muted ml-auto">WebSocket room <code className="text-white">fleet</code> on /ws/tracking</span>
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="aspect-square border-edge lg:border-r">
          <CityMap
            theme="dark"
            restaurants={restaurants.map((r) => ({ slug: r.slug, name: r.name, status: r.status, location: r.location }))}
            couriers={[
              ...idle.map((c) => ({ id: c.id, name: c.name, position: c.position, color: '#56657e', vehicle: c.vehicle, busy: false })),
              ...active.map((t: any) => ({ id: t.courierId, name: t.courierName, position: t.position, color: t.color, vehicle: t.vehicle, label: t.courierName?.split(' ')[0] })),
            ]}
          />
        </div>
        <aside className="space-y-6 p-5">
          <section>
            <h2 className="mb-3 text-[15px] font-semibold text-white">On the road</h2>
            <ul className="space-y-2">
              {active.map((t: any) => {
                const job = jobs.find((j) => j.orderId === t.orderId);
                return (
                  <li key={t.orderId} className="panel p-3">
                    <div className="flex items-center gap-3">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
                      <span className="flex-1 text-[14px]"><b className="text-white">{t.courierName}</b> <span className="muted">{job ? `#${job.orderCode}` : ''}</span></span>
                      {t.phase !== 'arrived' ? <button className="btn btn-ghost px-2.5 py-1 text-xs" onClick={() => complete(t.orderId)}>Complete</button> : null}
                    </div>
                    {job ? <p className="muted mt-1 pl-5 text-[13px]">{job.restaurantName} to {job.area}</p> : null}
                    <div className="mt-2 flex items-center gap-3 pl-5">
                      <span className="h-1 flex-1 overflow-hidden rounded-full bg-edge"><span className="block h-full rounded-full bg-mustard transition-all duration-500" style={{ width: `${t.progress}%` }} /></span>
                      <span className="num muted w-28 text-right text-xs">{PHASE[t.phase]}, {t.progress}%</span>
                    </div>
                  </li>
                );
              })}
              {!active.length ? <li className="panel muted p-4 text-[14px]">No deliveries right now. Mark an order ready on the kitchen board to dispatch the nearest courier.</li> : null}
            </ul>
          </section>
          <section>
            <h2 className="mb-3 text-[15px] font-semibold text-white">Waiting for a job</h2>
            <div className="flex flex-wrap gap-1.5">
              {available.map((c) => <span key={c.id} className="rounded-md border border-edge px-2 py-1 text-[13px]">{c.name.split(' ')[0]}</span>)}
              {!available.length ? <span className="muted text-[14px]">Everyone is busy.</span> : null}
            </div>
          </section>
        </aside>
      </div>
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
