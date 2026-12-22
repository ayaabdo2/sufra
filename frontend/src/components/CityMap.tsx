import { ZONES } from '@/lib/format';

type P = { x: number; y: number };
export interface MapRestaurant { slug: string; name: string; emoji: string; status: string; location: P }
export interface MapCourier { id: string; name: string; position: P; color?: string; vehicle?: string; label?: string }

const STATUS_FILL: Record<string, string> = { open: '#2f6b3a', busy: '#f2b705', closed: '#9aa59d' };

/**
 * Stylised map of Cairo on the same 100x100 grid the backend uses (restaurants, zones, courier routes).
 * Pure SVG — no map tiles, works offline and in screenshots.
 */
export function CityMap({
  restaurants = [], couriers = [], route, trailIndex, dropoff, highlight, flashSlug, className = '', showLabels = true,
}: {
  restaurants?: MapRestaurant[]; couriers?: MapCourier[]; route?: P[]; trailIndex?: number; dropoff?: P | null; highlight?: string; flashSlug?: string | null; className?: string; showLabels?: boolean;
}) {
  const pts = (list: P[]) => list.map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <svg viewBox="0 0 100 100" className={`h-full w-full ${className}`} role="img" aria-label="City map">
      <defs>
        <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0V10" fill="none" stroke="#e4e9df" strokeWidth=".3" />
        </pattern>
      </defs>
      <rect width="100" height="100" rx="4" fill="#f7f8f3" />
      <rect width="100" height="100" rx="4" fill="url(#grid)" />
      {/* the Nile, with Zamalek island */}
      <path d="M36 -2 C 34 18, 40 28, 38 40 S 44 62, 50 74 S 56 92, 58 102" fill="none" stroke="#b9d6ee" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M36 -2 C 34 18, 40 28, 38 40 S 44 62, 50 74 S 56 92, 58 102" fill="none" stroke="#3b82c4" strokeOpacity=".25" strokeWidth="1" />
      <ellipse cx="33.5" cy="29" rx="3.2" ry="7" fill="#f7f8f3" stroke="#b9d6ee" strokeWidth=".6" />
      {showLabels
        ? ZONES.map((z) => (
            <text key={z.name} x={z.x} y={z.y + 6.5} textAnchor="middle" fontSize="2.4" fill="#8a968d" fontFamily="Figtree, sans-serif" letterSpacing=".05">
              {z.name}
            </text>
          ))
        : null}
      {route?.length ? (
        <>
          <polyline points={pts(route)} fill="none" stroke="#14201a" strokeOpacity=".25" strokeWidth=".8" strokeDasharray="1.2 1.2" />
          {trailIndex !== undefined ? <polyline points={pts(route.slice(0, trailIndex + 1))} fill="none" stroke="#e5372a" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </>
      ) : null}
      {restaurants.map((r) => {
        const big = highlight === r.slug;
        return (
          <g key={r.slug} transform={`translate(${r.location.x} ${r.location.y})`}>
            <title>{`${r.name} — ${r.status}`}</title>
            {flashSlug === r.slug ? <circle r="3" fill="none" stroke={STATUS_FILL[r.status]} strokeWidth=".6" style={{ animation: 'ping-soft 1.2s ease-out 2' }} /> : null}
            <circle r={big ? 3.6 : 2.6} fill="#fff" stroke={STATUS_FILL[r.status] ?? '#999'} strokeWidth={big ? 1 : 0.8} />
            <text y={big ? 1.3 : 0.95} textAnchor="middle" fontSize={big ? 3.6 : 2.6}>{r.emoji}</text>
          </g>
        );
      })}
      {dropoff ? (
        <g transform={`translate(${dropoff.x} ${dropoff.y})`}>
          <circle r="3.2" fill="#14201a" />
          <text y="1.1" textAnchor="middle" fontSize="3">🏠</text>
        </g>
      ) : null}
      {couriers.map((c) => (
        <g key={c.id} transform={`translate(${c.position.x} ${c.position.y})`} style={{ transition: 'transform .55s linear' }}>
          <circle r="3.4" fill={c.color ?? '#e5372a'} opacity=".18" />
          <circle r="2.4" fill={c.color ?? '#e5372a'} stroke="#fff" strokeWidth=".6" />
          <text y=".9" textAnchor="middle" fontSize="2.4">{c.vehicle === 'car' ? '🚗' : c.vehicle === 'bike' ? '🚲' : '🛵'}</text>
          {c.label ? <text y="-4" textAnchor="middle" fontSize="2.2" fontWeight="700" fill="#14201a" fontFamily="Figtree, sans-serif">{c.label}</text> : null}
        </g>
      ))}
    </svg>
  );
}
