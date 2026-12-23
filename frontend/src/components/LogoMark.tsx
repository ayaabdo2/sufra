/**
 * The Sufra mark: a steaming bowl, white on Nile teal with saffron steam.
 * Used in the header and as the browser-tab icon (app/icon.svg holds the same drawing).
 */
export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#0b5d5e" />
      <path d="M24 25c-3-3.5 3-5.5 0-9.5M32 25c-3.5-4 3.5-6.5 0-11M40 25c-3-3.5 3-5.5 0-9.5" fill="none" stroke="#f2a516" strokeWidth="3.4" strokeLinecap="round" />
      <rect x="10" y="30" width="44" height="4.5" rx="2.25" fill="#fff" />
      <path d="M13.5 34.5h37a18.5 18.5 0 0 1-37 0z" fill="#fff" />
      <rect x="25" y="51.5" width="14" height="3" rx="1.5" fill="#fff" opacity=".9" />
    </svg>
  );
}
