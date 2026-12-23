import { PageHeader } from '@/components/PageHeader';
import { RenderTag } from '@/components/RenderTag';
import { serverGet } from '@/lib/server';

/** MEMBER 4 — ISR: the courier roster changes slowly, so it is regenerated at most every 30 seconds. */
export const revalidate = 30;
export const metadata = { title: 'Our couriers' };

const STATUS: Record<string, [string, string]> = { available: ['#e3f1e5', '#2f6b3a'], busy: ['#fff3c4', '#8a6300'], offline: ['#eceeea', '#5d6b62'] };
const ICON: Record<string, string> = { bike: 'Bike', motorbike: 'Motorbike', car: 'Car' };

export default async function CouriersPage() {
  const couriers = (await serverGet<any[]>('/api/delivery/couriers', { revalidate: 30 })) ?? [];
  const counts = couriers.reduce((m: Record<string, number>, c) => ({ ...m, [c.status]: (m[c.status] ?? 0) + 1 }), {});
  return (
    <div>
      <PageHeader title="Our couriers" intro="The nearest available courier is dispatched to every order. Bikes move one block per tick, motorbikes and cars two.">
        <p className="text-muted"><b className="text-molokhia">{counts.available ?? 0}</b> available, <b className="text-[#8a6300]">{counts.busy ?? 0}</b> on a delivery</p>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {couriers.map((c) => (
          <div key={c.id} className="card p-5">
            <div className="flex items-center gap-3">
              <span className="display grid h-11 w-11 place-items-center rounded-lg text-base font-bold text-white" style={{ background: c.color }} title={ICON[c.vehicle]}>{c.name[0]}</span>
              <div><p className="font-semibold">{c.name}</p><p className="text-sm capitalize text-muted">{c.vehicle}</p></div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="pill capitalize" style={{ background: STATUS[c.status]?.[0], color: STATUS[c.status]?.[1] }}>{c.status}</span>
              <span className="text-sm"><b>★ {c.rating}</b> <span className="text-muted">{c.deliveries} trips</span></span>
            </div>
          </div>
        ))}
      </div>
      {!couriers.length ? <p className="text-muted">The roster is unavailable right now.</p> : null}
      <RenderTag mode="ISR" detail="revalidates every 30 s" owner="Member 4" />
    </div>
  );
}
