/** The delivery map is a 100x100 grid of Cairo districts (used by restaurants, orders and tracking). */
export const ZONES = [
  { name: 'Zamalek', center: { x: 30, y: 30 }, fee: 15, color: '#2f6b3a' },
  { name: 'Mohandessin', center: { x: 12, y: 36 }, fee: 15, color: '#0d9488' },
  { name: 'Dokki', center: { x: 22, y: 52 }, fee: 15, color: '#2563eb' },
  { name: 'Downtown', center: { x: 45, y: 42 }, fee: 12, color: '#e5372a' },
  { name: 'Garden City', center: { x: 48, y: 58 }, fee: 15, color: '#65a30d' },
  { name: 'Maadi', center: { x: 60, y: 85 }, fee: 20, color: '#a855f7' },
  { name: 'Nasr City', center: { x: 81, y: 42 }, fee: 20, color: '#ca8a04' },
  { name: 'Heliopolis', center: { x: 84, y: 19 }, fee: 20, color: '#ea580c' },
  { name: 'New Cairo', center: { x: 92, y: 77 }, fee: 25, color: '#db2777' },
];
export const KM_PER_UNIT = 0.18;
