export function PageHeader({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div className="max-w-2xl">
        <h1 className="text-[34px] font-bold sm:text-[40px]">{title}</h1>
        {intro ? <p className="mt-2 text-[16px] text-muted">{intro}</p> : null}
      </div>
      {children}
    </header>
  );
}
