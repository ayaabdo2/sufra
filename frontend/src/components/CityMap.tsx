import { ZONES } from '@/lib/format';

type P = { x: number; y: number };
export interface MapRestaurant { slug: string; name: string; status: string; location: P; color?: string }
export interface MapCourier { id: string; name: string; position: P; color?: string; vehicle?: string; label?: string; busy?: boolean }

const STATUS_FILL: Record<string, string> = { open: '#1f9d74', busy: '#e39b0b', closed: '#7d8798' };

const THEME = {
  light: { bg: '#f8f9fb', grid: '#e8ebf0', river: '#cfe0f0', riverCore: '#2f6fa8', label: '#8a93a3', ring: '#ffffff', ink: '#0f1728', route: '#0f1728' },
  dark: { bg: '#0d1626', grid: '#172236', river: '#173a5c', riverCore: '#3d82c4', label: '#56657e', ring: '#0d1626', ink: '#e6ecf4', route: '#e6ecf4' },
};

/**
 * Stylised map of Cairo on the same 100x100 grid the backend uses (restaurants, zones, courier routes).
 * Pure SVG — no map tiles, works offline and in screenshots. `theme="dark"` is used on the operations screens.
 */
export function CityMap({
  restaurants = [], couriers = [], route, trailIndex, dropoff, highlight, flashSlug, className = '', showLabels = true, theme = 'light',
}: {
  restaurants?: MapRestaurant[]; couriers?: MapCourier[]; route?: P[]; trailIndex?: number; dropoff?: P | null; highlight?: string; flashSlug?: string | null; className?: string; showLabels?: boolean; theme?: 'light' | 'dark';
}) {
  const t = THEME[theme];
  const pts = (list: P[]) => list.map((p) => `${p.x},${p.y}`).join(' ');
  const gid = `grid-${theme}`;
  return (
    <svg viewBox="0 0 100 100" className={`h-full w-full ${className}`} role="img" aria-label="City map">
      <defs>
        <pattern id={gid} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M5 0H0V5" fill="none" stroke={t.grid} strokeWidth=".18" />
        </pattern>
      </defs>
      <rect width="100" height="100" fill={t.bg} />
      <rect width="100" height="100" fill={`url(#${gid})`} />
      {/* the Nile, with Zamalek island */}
      <path d="M36 -2 C 34 18, 40 28, 38 40 S 44 62, 50 74 S 56 92, 58 102" fill="none" stroke={t.river} strokeWidth="5" strokeLinecap="round" />
      <path d="M36 -2 C 34 18, 40 28, 38 40 S 44 62, 50 74 S 56 92, 58 102" fill="none" stroke={t.riverCore} strokeOpacity=".35" strokeWidth=".5" />
      <ellipse cx="33.5" cy="29" rx="2.9" ry="6.6" fill={t.bg} stroke={t.river} strokeWidth=".5" />
      {showLabels
        ? ZONES.map((z) => (
            <text key={z.name} x={z.x} y={z.y + 7.4} textAnchor="middle" fontSize="2.1" fill={t.label} stroke={t.bg} strokeWidth=".7" paintOrder="stroke" fontFamily="Instrument Sans, sans-serif" fontWeight="500">
              {z.name}
            </text>
          ))
        : null}
      {route?.length ? (
        <>
          <polyline points={pts(route)} fill="none" stroke={t.route} strokeOpacity=".22" strokeWidth=".6" strokeDasharray="1 1" />
          {trailIndex !== undefined ? <polyline points={pts(route.slice(0, trailIndex + 1))} fill="none" stroke="#e39b0b" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </>
      ) : null}
      {restaurants.map((r) => {
        const big = highlight === r.slug;
        const fill = STATUS_FILL[r.status] ?? '#7d8798';
        return (
          <g key={r.slug} transform={`translate(${r.location.x} ${r.location.y})`}>
            <title>{`${r.name}: ${r.status}`}</title>
            {flashSlug === r.slug ? <circle r="3" fill="none" stroke={fill} strokeWidth=".5" style={{ animation: 'ping-soft 1.2s ease-out 2' }} /> : null}
            <rect x={big ? -2.4 : -1.7} y={big ? -2.4 : -1.7} width={big ? 4.8 : 3.4} height={big ? 4.8 : 3.4} rx={big ? 1.1 : 0.8} fill={fill} stroke={t.ring} strokeWidth=".5" />
            {big ? <text y="5.4" textAnchor="middle" fontSize="2.2" fontWeight="600" fill={t.ink} stroke={t.bg} strokeWidth=".6" paintOrder="stroke" fontFamily="Instrument Sans, sans-serif">{r.name}</text> : null}
          </g>
        );
      })}
      {dropoff ? (
        <g transform={`translate(${dropoff.x} ${dropoff.y})`}>
          <circle r="2.6" fill={t.ink} />
          <circle r="1" fill={t.bg} />
        </g>
      ) : null}
      {couriers.map((c) => (
        <g key={c.id} transform={`translate(${c.position.x} ${c.position.y})`} style={{ transition: 'transform .55s linear' }}>
          <title>{c.name}</title>
          {c.busy !== false ? <circle r="3.6" fill={c.color ?? '#e39b0b'} opacity=".2" /> : null}
          <circle r="1.7" fill={c.color ?? '#e39b0b'} stroke={t.ring} strokeWidth=".5" />
          {c.label ? <text y="-3.4" textAnchor="middle" fontSize="2" fontWeight="600" fill={t.ink} stroke={t.bg} strokeWidth=".6" paintOrder="stroke" fontFamily="Instrument Sans, sans-serif">{c.label}</text> : null}
        </g>
      ))}
    </svg>
  );
}
