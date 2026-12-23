export const egp = (n: number) => `EGP ${new Intl.NumberFormat('en-EG').format(n)}`;

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });

export const CUISINE_LABEL: Record<string, string> = { egyptian: 'Egyptian', grill: 'Grill', pizza: 'Pizza', burgers: 'Burgers', seafood: 'Seafood', desserts: 'Desserts', asian: 'Asian', healthy: 'Healthy' };
/** v1 showed emojis next to cuisines; v2 drops them (kept as empty strings so old imports still compile). */
export const CUISINE_EMOJI: Record<string, string> = { egyptian: '', grill: '', pizza: '', burgers: '', seafood: '', desserts: '', asian: '', healthy: '' };

/** The same districts as the Delivery Service (used to draw the city map). */
export const ZONES = [
  { name: 'Zamalek', x: 30, y: 30 }, { name: 'Mohandessin', x: 12, y: 36 }, { name: 'Dokki', x: 22, y: 52 }, { name: 'Downtown', x: 45, y: 42 },
  { name: 'Garden City', x: 48, y: 58 }, { name: 'Maadi', x: 60, y: 85 }, { name: 'Nasr City', x: 81, y: 42 }, { name: 'Heliopolis', x: 84, y: 19 }, { name: 'New Cairo', x: 92, y: 77 },
];

/** Backend messages may carry emojis (v1 style); the v2 interface shows plain text. */
export const clean = (text?: string | null) => (text ?? '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
