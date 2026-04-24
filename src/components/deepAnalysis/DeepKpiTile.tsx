export default function DeepKpiTile({
  label,
  value,
  hint,
  variant = 'lime',
}: {
  label: string;
  value: string;
  hint?: string;
  variant?: 'lime' | 'red' | 'neutral';
}) {
  const color =
    variant === 'lime' ? 'text-lime' : variant === 'red' ? 'text-dsat' : 'text-themed';
  return (
    <div className="rounded-xl border border-themed bg-themed-surface/40 p-3 min-w-[120px] flex-1">
      <div className="text-[10px] uppercase tracking-wider text-themed-muted font-medium">{label}</div>
      <div className={`text-lg font-bold tabular-nums mt-0.5 ${color}`}>{value}</div>
      {hint && <div className="text-[9px] text-themed-muted mt-1">{hint}</div>}
    </div>
  );
}
