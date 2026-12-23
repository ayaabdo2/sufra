/**
 * A restaurant's mark: its initials on a tile tinted with the restaurant's own colour.
 * Replaces the v1 emoji tiles so the product reads as a real brand directory.
 */
export function initials(name: string) {
  const words = name.replace(/&/g, ' ').split(/\s+/).filter((w) => w && !['w', 'bel', 'el', 'and', 'the', 'co'].includes(w.toLowerCase()));
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? name).slice(0, 2)).toUpperCase();
}

export function Mark({ name, color = '#0b5d5e', size = 48, className = '' }: { name: string; color?: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`display grid shrink-0 place-items-center font-bold ${className}`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.24), background: color, color: '#fff', fontSize: size * 0.36, letterSpacing: '-0.02em' }}
    >
      {initials(name)}
    </span>
  );
}
