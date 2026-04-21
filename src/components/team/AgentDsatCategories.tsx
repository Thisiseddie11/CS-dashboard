import { useMemo, useState } from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';
import type { NormalizedRow } from '../../types';
import {
  computeTeamDsatBreakdown,
  type TeamBreakdownRow,
} from '../../utils/teamMetrics';
import ChartWrapper from '../charts/ChartWrapper';
import type { InsightItem } from '../FullscreenPanel';
import { formatPct } from '../../utils/formatters';

interface Props {
  data: NormalizedRow[];
  activeFilters?: string[];
  /** Optional: scope the whole block to a single agent. */
  agentName?: string;
  /** Custom title/subtitle when reused per-agent. */
  title?: string;
  subtitle?: string;
  /** Show this many categories (defaults to 6). */
  topCategories?: number;
  /** Show this many reasons inside each expanded category (defaults to 5). */
  topReasons?: number;
  /** Show this many details inside each expanded reason (defaults to 5). */
  topDetails?: number;
}

export default function AgentDsatCategories({
  data,
  activeFilters,
  agentName,
  title,
  subtitle,
  topCategories = 6,
  topReasons = 5,
  topDetails = 5,
}: Props) {
  const scoped = useMemo(() => {
    if (!agentName) return data;
    return data.filter((r) => r.operator === agentName);
  }, [data, agentName]);

  const categories = useMemo(
    () =>
      computeTeamDsatBreakdown(scoped, 'contactCategory', {
        limit: topCategories,
      }),
    [scoped, topCategories],
  );

  const totalDsat = useMemo(
    () => scoped.filter((r) => r.isHuman && r.sentiment === 'DSAT').length,
    [scoped],
  );

  const insights = useMemo<InsightItem[]>(() => {
    if (categories.length === 0) return [];
    const top = categories[0];
    const covered = categories.reduce((a, b) => a + b.pct, 0);
    return [
      {
        label: 'Total DSATs',
        value: totalDsat.toLocaleString(),
        hint: agentName ? `by ${agentName}` : 'team-wide',
        tone: 'negative',
      },
      {
        label: 'Top driver',
        value: top.label,
        hint: `${top.count} cases · ${formatPct(top.pct)}`,
        tone: 'negative',
      },
      {
        label: `Top ${categories.length} categories`,
        value: `${formatPct(covered)} of DSATs`,
        tone: 'info',
      },
    ];
  }, [categories, totalDsat, agentName]);

  return (
    <ChartWrapper
      title={title ?? (agentName ? `${agentName} — DSAT Drivers` : 'DSAT Drivers')}
      subtitle={
        subtitle ??
        (agentName
          ? 'Categories → reasons → reason details for this agent'
          : 'Top DSAT categories across the team · click to drill down')
      }
      activeFilters={activeFilters}
      insights={insights}
    >
      {categories.length === 0 ? (
        <div className="h-full flex items-center justify-center text-xs text-themed-muted">
          No DSATs in the current selection.
        </div>
      ) : (
        <div className="h-full min-h-0 overflow-auto pr-1">
          <div className="space-y-1.5">
            {categories.map((cat) => (
              <CategoryRow
                key={cat.label}
                category={cat}
                data={scoped}
                topReasons={topReasons}
                topDetails={topDetails}
              />
            ))}
          </div>
        </div>
      )}
    </ChartWrapper>
  );
}

function CategoryRow({
  category,
  data,
  topReasons,
  topDetails,
}: {
  category: TeamBreakdownRow;
  data: NormalizedRow[];
  topReasons: number;
  topDetails: number;
}) {
  const [open, setOpen] = useState(false);
  const reasons = useMemo(
    () =>
      open
        ? computeTeamDsatBreakdown(data, 'contactReason', {
            category: category.label,
            limit: topReasons,
          })
        : [],
    [open, data, category.label, topReasons],
  );

  return (
    <div className="rounded-lg border border-themed bg-themed-surface/40">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left hover:bg-lime/5 transition rounded-lg"
      >
        <span className="text-themed-muted shrink-0">
          {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-themed truncate">
              {category.label}
            </span>
            <span className="text-[11px] tabular-nums text-dsat font-semibold shrink-0">
              {formatPct(category.pct)}
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-themed-surface overflow-hidden">
            <div
              className="h-full rounded-full bg-dsat"
              style={{ width: `${Math.min(category.pct, 100)}%` }}
            />
          </div>
          <p className="text-[10px] text-themed-muted mt-0.5 tabular-nums">
            {category.count} DSATs
          </p>
        </div>
      </button>

      {open && (
        <div className="px-2.5 pb-2 space-y-1">
          {reasons.length === 0 && (
            <p className="text-[10px] text-themed-muted pl-5">No reasons recorded.</p>
          )}
          {reasons.map((reason) => (
            <ReasonRow
              key={reason.label}
              reason={reason}
              data={data}
              category={category.label}
              topDetails={topDetails}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ReasonRow({
  reason,
  data,
  category,
  topDetails,
}: {
  reason: TeamBreakdownRow;
  data: NormalizedRow[];
  category: string;
  topDetails: number;
}) {
  const [open, setOpen] = useState(false);
  const details = useMemo(
    () =>
      open
        ? computeTeamDsatBreakdown(data, 'reasonDetails', {
            category,
            reason: reason.label,
            limit: topDetails,
          })
        : [],
    [open, data, category, reason.label, topDetails],
  );

  return (
    <div className="pl-4 border-l border-themed/60">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-1.5 px-2 py-1 text-left hover:bg-lime/5 transition rounded"
      >
        <span className="text-themed-muted shrink-0">
          {open ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-themed truncate">{reason.label}</span>
            <span className="text-[10px] tabular-nums text-themed-secondary shrink-0">
              {reason.count} · {formatPct(reason.pct)}
            </span>
          </div>
          <div className="mt-0.5 h-1 rounded-full bg-themed-surface overflow-hidden">
            <div
              className="h-full rounded-full bg-dsat/70"
              style={{ width: `${Math.min(reason.pct, 100)}%` }}
            />
          </div>
        </div>
      </button>

      {open && (
        <div className="pl-4 py-1 space-y-0.5">
          {details.length === 0 && (
            <p className="text-[10px] text-themed-muted">No details recorded.</p>
          )}
          {details.map((d) => (
            <div
              key={d.label}
              className="flex items-center justify-between gap-2 text-[10px]"
            >
              <span className="text-themed-secondary truncate">• {d.label}</span>
              <span className="tabular-nums text-themed-muted shrink-0">
                {d.count} · {formatPct(d.pct)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
