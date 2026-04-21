import { useMemo, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AgentStats } from '../../types';
import { formatDurationShort, formatPct } from '../../utils/formatters';
import ChartWrapper from '../charts/ChartWrapper';
import { useChartSettings } from '../../contexts/ChartSettings';
import type { InsightItem } from '../FullscreenPanel';

export type AgentMetricKey =
  | 'volume'
  | 'csatPct'
  | 'dsatPct'
  | 'avgAsa'
  | 'avgAwt'
  | 'avgArt'
  | 'avgAht'
  | 'avgAhtOperator'
  | 'avgAhtStrike'
  | 'serviceLevelPct';

interface MetricSpec {
  key: AgentMetricKey;
  title: string;
  subtitle: string;
  color: string;
  /** For asc sort metrics (lower is better), highlight bottom values red-ish. */
  lowerIsBetter: boolean;
  format: (v: number | null | undefined) => string;
  /** Get the raw sortable value out of an AgentStats row. */
  pick: (a: AgentStats) => number | null;
}

const SPECS: Record<AgentMetricKey, MetricSpec> = {
  volume: {
    key: 'volume',
    title: 'Volume per Agent',
    subtitle: 'Cases handled by each agent',
    color: '#6366f1',
    lowerIsBetter: false,
    format: (v) => (v == null ? '—' : Math.round(v).toLocaleString()),
    pick: (a) => a.volume,
  },
  csatPct: {
    key: 'csatPct',
    title: 'CSAT by Agent',
    subtitle: 'Customer satisfaction score (higher is better)',
    color: '#22c55e',
    lowerIsBetter: false,
    format: formatPct,
    pick: (a) => a.csatPct,
  },
  dsatPct: {
    key: 'dsatPct',
    title: 'DSAT by Agent',
    subtitle: 'Dissatisfaction rate (lower is better)',
    color: '#ef4444',
    lowerIsBetter: true,
    format: formatPct,
    pick: (a) => a.dsatPct,
  },
  avgAsa: {
    key: 'avgAsa',
    title: 'ASA by Agent',
    subtitle: 'Average speed of answer (lower is better)',
    color: '#06b6d4',
    lowerIsBetter: true,
    format: formatDurationShort,
    pick: (a) => a.avgAsa,
  },
  avgAwt: {
    key: 'avgAwt',
    title: 'AWT by Agent',
    subtitle: 'Average waiting time (lower is better)',
    color: '#3b82f6',
    lowerIsBetter: true,
    format: formatDurationShort,
    pick: (a) => a.avgAwt,
  },
  avgArt: {
    key: 'avgArt',
    title: 'ART by Agent',
    subtitle: 'Average reply time (lower is better)',
    color: '#0ea5e9',
    lowerIsBetter: true,
    format: formatDurationShort,
    pick: (a) => a.avgArt,
  },
  avgAht: {
    key: 'avgAht',
    title: 'AHT by Agent',
    subtitle: 'Average handle time — total (lower is better)',
    color: '#a855f7',
    lowerIsBetter: true,
    format: formatDurationShort,
    pick: (a) => a.avgAht,
  },
  avgAhtOperator: {
    key: 'avgAhtOperator',
    title: 'AHT per Operator Session',
    subtitle: 'Handle time averaged per operator (lower is better)',
    color: '#8b5cf6',
    lowerIsBetter: true,
    format: formatDurationShort,
    pick: (a) => a.avgAhtOperator,
  },
  avgAhtStrike: {
    key: 'avgAhtStrike',
    title: 'AHT per Strike',
    subtitle: 'Handle time averaged per strike (lower is better)',
    color: '#d946ef',
    lowerIsBetter: true,
    format: formatDurationShort,
    pick: (a) => a.avgAhtStrike,
  },
  serviceLevelPct: {
    key: 'serviceLevelPct',
    title: 'Service Level by Agent',
    subtitle: 'Share of cases answered within SL',
    color: '#f97316',
    lowerIsBetter: false,
    format: formatPct,
    pick: (a) => a.serviceLevelPct,
  },
};

interface Props {
  agents: AgentStats[];
  metric: AgentMetricKey;
  activeFilters?: string[];
  /** Show at most this many agents (sorted by the metric's "better" direction). */
  limit?: number;
  onSelectAgent?: (name: string) => void;
  /** Extra controls rendered inside the card, above the bars. */
  toolbar?: ReactNode;
  /** Override the default chart title (for panels with a metric selector). */
  titleOverride?: string;
  /** Override the default chart subtitle. */
  subtitleOverride?: string;
}

export default function AgentComparisonBars({
  agents,
  metric,
  activeFilters,
  limit = 20,
  onSelectAgent,
  toolbar,
  titleOverride,
  subtitleOverride,
}: Props) {
  const spec = SPECS[metric];

  const rows = useMemo(() => {
    const base = agents
      .map((a) => ({ name: a.name, value: spec.pick(a), volume: a.volume }))
      .filter(
        (r): r is { name: string; value: number; volume: number } =>
          r.value != null && Number.isFinite(r.value),
      );
    // Suppress bars for very low volumes on rate-based metrics (noisy).
    const filtered =
      spec.key === 'csatPct' || spec.key === 'dsatPct'
        ? base.filter((r) => r.volume >= 3)
        : base;
    const sorted = filtered.sort((a, b) =>
      spec.lowerIsBetter ? a.value - b.value : b.value - a.value,
    );
    return sorted.slice(0, limit);
  }, [agents, spec, limit]);

  const max = rows.reduce((m, r) => (r.value > m ? r.value : m), 0);
  const min = rows.reduce((m, r) => (r.value < m ? r.value : m), rows[0]?.value ?? 0);

  const insights = useMemo<InsightItem[]>(() => {
    if (rows.length === 0) return [];
    const best = spec.lowerIsBetter ? rows[0] : rows[0];
    const worst = rows[rows.length - 1];
    const avg = rows.reduce((a, b) => a + b.value, 0) / rows.length;
    return [
      {
        label: spec.lowerIsBetter ? 'Fastest / lowest' : 'Top performer',
        value: best.name,
        hint: spec.format(best.value),
        tone: 'positive',
      },
      {
        label: spec.lowerIsBetter ? 'Slowest / highest' : 'Needs attention',
        value: worst.name,
        hint: spec.format(worst.value),
        tone: 'negative',
      },
      {
        label: 'Team average',
        value: spec.format(avg),
        hint: `${rows.length} agents`,
        tone: 'info',
      },
      {
        label: 'Range',
        value: `${spec.format(min)} → ${spec.format(max)}`,
        tone: 'info',
      },
    ];
  }, [rows, spec, min, max]);

  return (
    <ChartWrapper
      title={titleOverride ?? spec.title}
      subtitle={subtitleOverride ?? spec.subtitle}
      activeFilters={activeFilters}
      insights={insights}
    >
      <div className="h-full flex flex-col min-h-0">
        {toolbar && (
          <div
            className="mb-2 shrink-0"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            {toolbar}
          </div>
        )}
        <div className="flex-1 min-h-0">
          <Inner
            rows={rows}
            color={spec.color}
            lowerIsBetter={spec.lowerIsBetter}
            format={spec.format}
            max={max}
            min={min}
            onSelectAgent={onSelectAgent}
          />
        </div>
      </div>
    </ChartWrapper>
  );
}

function Inner({
  rows,
  color,
  lowerIsBetter,
  format,
  max,
  min,
  onSelectAgent,
}: {
  rows: { name: string; value: number; volume: number }[];
  color: string;
  lowerIsBetter: boolean;
  format: (v: number | null | undefined) => string;
  max: number;
  min: number;
  onSelectAgent?: (name: string) => void;
}) {
  const { showLabels } = useChartSettings();

  if (rows.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-themed-muted">
        No agent data available for this metric.
      </div>
    );
  }

  const rowHeight = 22;
  const chartHeight = Math.max(160, rows.length * rowHeight + 40);

  return (
    <div className="h-full min-h-0 overflow-auto">
      <div style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 36, bottom: 4, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
              tickFormatter={(v: number) => format(v)}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 10, fill: 'var(--text-primary)' }}
              width={110}
              interval={0}
            />
            <Tooltip
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              formatter={(value: any, _n: any, ctx: any) => {
                const v = Number(value);
                const vol = ctx?.payload?.volume;
                return [`${format(v)}${vol ? ` · ${vol} cases` : ''}`, 'Value'];
              }}
              contentStyle={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                fontSize: 12,
                color: 'var(--text-primary)',
              }}
              labelFormatter={(_label, payload) => payload?.[0]?.payload?.name ?? ''}
            />
            <Bar
              dataKey="value"
              radius={[0, 6, 6, 0]}
              onClick={(d) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const name = (d as any)?.name as string | undefined;
                if (name && onSelectAgent) onSelectAgent(name);
              }}
            >
              {rows.map((r, i) => {
                // Highlight extremes to draw the eye to outliers
                const isBest = lowerIsBetter ? r.value === min : r.value === max;
                const isWorst = lowerIsBetter ? r.value === max : r.value === min;
                const fill = isBest ? '#22c55e' : isWorst ? '#ef4444' : color;
                return <Cell key={i} fill={fill} cursor={onSelectAgent ? 'pointer' : undefined} />;
              })}
              {showLabels && (
                <LabelList
                  dataKey="value"
                  position="right"
                  fontSize={9}
                  fill="var(--text-muted)"
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  formatter={((v: any) => format(Number(v))) as any}
                />
              )}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
