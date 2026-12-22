const STYLE: Record<string, [string, string, string]> = {
  open: ['#e3f1e5', '#2f6b3a', 'Open'],
  busy: ['#fff3c4', '#8a6300', 'Busy'],
  closed: ['#eceeea', '#5d6b62', 'Closed'],
};

export function StatusPill({ status, className = '' }: { status: string; className?: string }) {
  const [bg, fg, label] = STYLE[status] ?? STYLE.closed;
  return (
    <span className={`pill ${className}`} style={{ background: bg, color: fg }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: fg }} />
      {label}
    </span>
  );
}
