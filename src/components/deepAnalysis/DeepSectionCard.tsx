import type { ReactNode } from 'react';

export default function DeepSectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-themed bg-themed-card p-4 flex flex-col gap-3">
      <div>
        <h2 className="text-sm font-semibold text-themed">{title}</h2>
        {subtitle && <p className="text-[10px] text-themed-muted mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}
