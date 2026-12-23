/** Small fixed note on every page: HOW it is rendered and WHO owns it (handy in the discussion). */
export function RenderTag({ mode, detail, owner }: { mode: 'CSR' | 'SSR' | 'SSG' | 'ISR'; detail?: string; owner: string }) {
  const colors: Record<string, string> = { CSR: '#2f6fa8', SSR: '#8b3fb5', SSG: '#13795b', ISR: '#b86e00' };
  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg border border-line bg-white/95 py-1 pl-1 pr-3 text-xs text-muted shadow-[0_6px_20px_-10px_rgba(15,23,40,.3)] backdrop-blur" title="Rendering method of this page">
      <b className="rounded-md px-1.5 py-0.5 text-[11px] text-white" style={{ background: colors[mode] }}>{mode}</b>
      {detail ? <span>{detail}</span> : null}
      <span className="border-l border-line pl-2 font-medium text-ink">{owner}</span>
    </div>
  );
}
