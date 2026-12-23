const STYLE: Record<string, [string, string, string]> = {
  open: ['#e7f4ee', '#13795b', 'Open'],
  busy: ['#fdf1d8', '#9a6400', 'Busy'],
  closed: ['#eef0f3', '#5c6577', 'Closed'],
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
