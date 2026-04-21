import { ChevronLeft, ChevronRight, CalendarRange, CalendarDays, CalendarClock } from 'lucide-react';
import type { BdPeriodBucket, BdGranularity } from '../../types';

interface Props {
  periods: BdPeriodBucket[];
  currentKey: string | null;
  onChange: (key: string) => void;
  granularity: BdGranularity;
  onGranularityChange: (g: BdGranularity) => void;
}

export default function BdPeriodSelector({
  periods, currentKey, onChange, granularity, onGranularityChange,
}: Props) {
  const idx = Math.max(0, periods.findIndex(p => p.key === currentKey));
  const current = periods[idx];
  const prev = idx > 0 ? periods[idx - 1] : null;
  const next = idx < periods.length - 1 ? periods[idx + 1] : null;

  const granOptions: { id: BdGranularity; label: string; icon: React.ReactNode }[] = [
    { id: 'weekly',  label: 'Weekly',  icon: <CalendarDays size={12} /> },
    { id: 'monthly', label: 'Monthly', icon: <CalendarClock size={12} /> },
  ];

  return (
    <div className="flex items-center flex-wrap gap-2">
      <div className="flex items-center gap-1 bg-themed-surface border border-themed rounded-lg p-1">
        {granOptions.map(opt => (
          <button
            key={opt.id}
            onClick={() => onGranularityChange(opt.id)}
            className={`flex items-center gap-1 px-3 py-1 rounded-md text-xs font-medium transition ${
              granularity === opt.id ? 'accent-bg' : 'text-themed-muted hover:text-themed'
            }`}
          >
            {opt.icon}
            {opt.label}
          </button>
        ))}
      </div>

      {periods.length > 0 && (
        <>
          <button
            disabled={!prev}
            onClick={() => prev && onChange(prev.key)}
            className="p-2 rounded-lg border border-themed text-themed-muted hover:text-themed disabled:opacity-30 disabled:cursor-not-allowed transition"
            title={prev ? `Previous: ${prev.label}` : 'No previous period'}
          >
            <ChevronLeft size={16} />
          </button>

          <div className="flex items-center gap-2 bg-themed-surface border border-themed rounded-lg px-3 py-2 min-w-[240px]">
            <CalendarRange size={14} className="text-themed-muted" />
            <select
              value={current?.key ?? ''}
              onChange={(e) => onChange(e.target.value)}
              className="bg-transparent border-none text-sm text-themed font-medium flex-1 outline-none"
            >
              {periods.map(p => (
                <option key={p.key} value={p.key}>{p.label}</option>
              ))}
            </select>
          </div>

          <button
            disabled={!next}
            onClick={() => next && onChange(next.key)}
            className="p-2 rounded-lg border border-themed text-themed-muted hover:text-themed disabled:opacity-30 disabled:cursor-not-allowed transition"
            title={next ? `Next: ${next.label}` : 'No next period'}
          >
            <ChevronRight size={16} />
          </button>
        </>
      )}
    </div>
  );
}
