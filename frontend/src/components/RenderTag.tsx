/** Small fixed note on every page: HOW it is rendered and WHO owns it (handy in the discussion). */
export function RenderTag({ mode, detail, owner }: { mode: 'CSR' | 'SSR' | 'SSG' | 'ISR'; detail?: string; owner: string }) {
  const colors: Record<string, string> = { CSR: '#2563eb', SSR: '#c026d3', SSG: '#2f6b3a', ISR: '#b45309' };
  return (
    <div className="fixed bottom-3 left-3 z-40 rounded-full border border-line bg-white/95 px-3 py-1 text-xs text-muted shadow-sm" title="Rendering method of this page">
      <b style={{ color: colors[mode] }}>{mode}</b>
      {detail ? <span>, {detail}</span> : null}
      <span className="ml-2 opacity-80">{owner}</span>
    </div>
  );
}
