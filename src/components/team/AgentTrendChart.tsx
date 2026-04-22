import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AgentStats, NormalizedRow } from '../../types';
import {
  AGENT_TREND_MAX_LINES,
  agentColor,
  computeAgentTimeSeries,
  computeTeamOverallTimeSeries,
  type AgentTrendMetric,
  type TrendBucket,
} from '../../utils/teamMetrics';
import { formatDurationShort, formatPct } from '../../utils/formatters';
import ChartWrapper from '../charts/ChartWrapper';
import { useChartSettings } from '../../contexts/ChartSettings';
import type { InsightItem } from '../FullscreenPanel';

function isLowerBetter(metric: AgentTrendMetric): boolean {
  return (
    metric === 'dsatPct' ||
    metric === 'avgAht' ||
    metric === 'avgAhtOperator' ||
    metric === 'avgAhtStrike' ||
    metric === 'avgAwt' ||
    metric === 'avgAsa' ||
    metric === 'avgArt'
  );
}

type TooltipSort = 'best' | 'worst' | 'a-z' | 'legend';
type TrendView = 'overall' | 'by_agent';

const TOOLTIP_SORT_OPTIONS: { id: TooltipSort; label: string; title: string }[] = [
  { id: 'best', label: 'Best ↓', title: 'Best performer first (highest for CSAT / lowest for DSAT & times)' },
  { id: 'worst', label: 'Worst ↓', title: 'Worst performer first' },
  { id: 'a-z', label: 'A–Z', title: 'Alphabetical' },
  { id: 'legend', label: 'Order', title: 'Legend order (default)' },
];

interface Props {
  data: NormalizedRow[];
  agents: AgentStats[];
  activeFilters?: string[];
  defaultAgentCount?: number;
  onSelectAgent?: (name: string) => void;
}

const BUCKET_OPTIONS: { id: TrendBucket; label: string }[] = [
  { id: 'hour', label: 'Hour' },
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

const METRIC_OPTIONS: {
  id: AgentTrendMetric;
  label: string;
  format: (v: number | null | undefined) => string;
  domainHint?: [number, number];
}[] = [
  { id: 'volume', label: 'Volume', format: (v) => (v == null ? '—' : Math.round(v).toLocaleString()) },
  { id: 'csatPct', label: 'CSAT %', format: formatPct, domainHint: [0, 100] },
  { id: 'dsatPct', label: 'DSAT %', format: formatPct, domainHint: [0, 100] },
  { id: 'avgAsa', label: 'Avg ASA', format: formatDurationShort },
  { id: 'avgAwt', label: 'Avg AWT', format: formatDurationShort },
  { id: 'avgArt', label: 'Avg ART', format: formatDurationShort },
  { id: 'avgAht', label: 'Avg AHT', format: formatDurationShort },
  { id: 'avgAhtOperator', label: 'AHT · operator', format: formatDurationShort },
  { id: 'avgAhtStrike', label: 'AHT · strike', format: formatDurationShort },
  { id: 'serviceLevelPct', label: 'Service Level', format: formatPct, domainHint: [0, 100] },
];

export default function AgentTrendChart({
  data,
  agents,
  activeFilters,
  defaultAgentCount = 6,
  onSelectAgent,
}: Props) {
  const [view, setView] = useState<TrendView>('overall');
  const [bucket, setBucket] = useState<TrendBucket>('day');
  const [metric, setMetric] = useState<AgentTrendMetric>('volume');
  const [tooltipSort, setTooltipSort] = useState<TooltipSort>('best');

  const ranked = useMemo(
    () => [...agents].sort((a, b) => b.volume - a.volume),
    [agents],
  );

  const agentList = useMemo(() => ranked.map((a) => a.name), [ranked]);
  const rankedKey = useMemo(() => agentList.join('\u0001'), [agentList]);

  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setSelected((prev) => {
      const next = new Set<string>();
      for (const a of agentList) {
        if (prev.has(a)) next.add(a);
      }
      if (next.size === 0 && agentList.length > 0) {
        const n = Math.min(Math.max(defaultAgentCount, 6), 12, AGENT_TREND_MAX_LINES, agentList.length);
        agentList.slice(0, n).forEach((a) => next.add(a));
      }
      return next;
    });
  }, [rankedKey, agentList, defaultAgentCount]);

  const visibleAgents = useMemo(
    () => agentList.filter((n) => selected.has(n)),
    [agentList, selected],
  );

  const overallSeries = useMemo(
    () => computeTeamOverallTimeSeries(data, bucket, metric),
    [data, bucket, metric],
  );

  const agentSeries = useMemo(
    () =>
      view === 'by_agent'
        ? computeAgentTimeSeries(data, visibleAgents, bucket, metric)
        : null,
    [data, visibleAgents, bucket, metric, view],
  );

  const metricSpec = METRIC_OPTIONS.find((m) => m.id === metric) as (typeof METRIC_OPTIONS)[number];

  const insights = useMemo<InsightItem[]>(() => {
    if (view === 'overall') {
      const n = overallSeries.bucketKeys.length;
      if (n === 0) {
        return [
          {
            label: 'View',
            value: 'Overall',
            hint: 'All human-agent cases in filters',
            tone: 'info',
          },
        ];
      }
      return [
        {
          label: 'View',
          value: 'Overall',
          hint: `${n} buckets · all agents combined`,
          tone: 'info',
        },
        {
          label: 'Metric',
          value: metricSpec.label,
          hint: BUCKET_OPTIONS.find((b) => b.id === bucket)?.label ?? bucket,
          tone: 'info',
        },
      ];
    }

    if (!agentSeries || visibleAgents.length === 0 || agentSeries.rows.length === 0) return [];

    const lowerIsBetter = isLowerBetter(metric);
    const entries = Object.entries(agentSeries.totals).sort((a, b) => {
      return lowerIsBetter ? a[1] - b[1] : b[1] - a[1];
    });
    const best = entries[0];
    const worst = entries[entries.length - 1];
    return [
      {
        label: 'Bucket',
        value: BUCKET_OPTIONS.find((b) => b.id === bucket)?.label ?? bucket,
        hint: `${agentSeries.bucketKeys.length} data points · ${visibleAgents.length} agents`,
        tone: 'info',
      },
      {
        label: lowerIsBetter ? 'Best performer (lowest)' : 'Top performer',
        value: best?.[0] ?? '—',
        hint: best ? metricSpec.format(best[1]) : undefined,
        tone: 'positive',
      },
      {
        label: lowerIsBetter ? 'Highest value' : 'Lowest',
        value: worst?.[0] ?? '—',
        hint: worst ? metricSpec.format(worst[1]) : undefined,
        tone: 'negative',
      },
    ];
  }, [view, overallSeries, agentSeries, visibleAgents, bucket, metric, metricSpec]);

  const pickTop = (n: number) => {
    const cap = Math.min(n, AGENT_TREND_MAX_LINES, agentList.length);
    setSelected(new Set(agentList.slice(0, cap)));
  };

  const toggle = (name: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
        return next;
      }
      if (next.size >= AGENT_TREND_MAX_LINES) return prev;
      next.add(name);
      return next;
    });
  };

  const selectAllCapped = () => {
    setSelected(new Set(agentList.slice(0, AGENT_TREND_MAX_LINES)));
  };

  const deselectAll = () => setSelected(new Set());

  const subtitle =
    view === 'overall'
      ? `All agents · ${metricSpec.label} per ${bucket}` +
        (overallSeries.bucketKeys.length === 0 ? ' · no data in selection' : '')
      : `Compare ${visibleAgents.length} agents · ${metricSpec.label} per ${bucket}` +
        (agentSeries && agentSeries.bucketKeys.length === 0 ? ' · no data in selection' : '');

  return (
    <ChartWrapper
      title="Agent Trends"
      subtitle={subtitle}
      activeFilters={activeFilters}
      insights={insights}
    >
      <Inner
        view={view}
        setView={setView}
        bucket={bucket}
        setBucket={setBucket}
        metric={metric}
        setMetric={setMetric}
        tooltipSort={tooltipSort}
        setTooltipSort={setTooltipSort}
        agents={agentList}
        selected={selected}
        toggle={toggle}
        pickTop={pickTop}
        selectAllCapped={selectAllCapped}
        deselectAll={deselectAll}
        visibleAgents={visibleAgents}
        overallRows={overallSeries.rows}
        agentRows={agentSeries?.rows ?? []}
        format={metricSpec.format}
        domainHint={metricSpec.domainHint}
        agentTotalCount={agents.length}
        onSelectAgent={onSelectAgent}
      />
    </ChartWrapper>
  );
}

function Inner({
  view,
  setView,
  bucket,
  setBucket,
  metric,
  setMetric,
  tooltipSort,
  setTooltipSort,
  agents,
  selected,
  toggle,
  pickTop,
  selectAllCapped,
  deselectAll,
  visibleAgents,
  overallRows,
  agentRows,
  format,
  domainHint,
  agentTotalCount,
  onSelectAgent,
}: {
  view: TrendView;
  setView: (v: TrendView) => void;
  bucket: TrendBucket;
  setBucket: (b: TrendBucket) => void;
  metric: AgentTrendMetric;
  setMetric: (m: AgentTrendMetric) => void;
  tooltipSort: TooltipSort;
  setTooltipSort: (v: TooltipSort) => void;
  agents: string[];
  selected: Set<string>;
  toggle: (name: string) => void;
  pickTop: (n: number) => void;
  selectAllCapped: () => void;
  deselectAll: () => void;
  visibleAgents: string[];
  overallRows: Record<string, string | number | null>[];
  agentRows: Record<string, string | number | null>[];
  format: (v: number | null | undefined) => string;
  domainHint?: [number, number];
  agentTotalCount: number;
  onSelectAgent?: (name: string) => void;
}) {
  const { showLabels } = useChartSettings();
  const lowerIsBetter = isLowerBetter(metric);

  const formatPoint = (v: number | null | undefined) => {
    if (v == null || Number.isNaN(Number(v))) return '';
    return format(Number(v));
  };

  const emptyOverall = overallRows.length === 0;
  const emptyByAgent =
    view === 'by_agent' && (agentRows.length === 0 || visibleAgents.length === 0);

  const listCap = Math.min(agents.length, AGENT_TREND_MAX_LINES);
  const allListedSelected =
    listCap > 0 && agents.slice(0, listCap).every((a) => selected.has(a));

  return (
    <div
      className="h-full flex flex-col min-h-0"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <Segmented
          label="View"
          value={view}
          options={[
            { id: 'overall' as const, label: 'Overall', title: 'Single series — all human agents in filters' },
            { id: 'by_agent' as const, label: 'By agent', title: 'One line per selected agent' },
          ]}
          onChange={(v) => setView(v)}
        />
        <Segmented
          label="Bucket"
          value={bucket}
          options={BUCKET_OPTIONS}
          onChange={(v) => setBucket(v)}
        />
        <Segmented
          label="Metric"
          value={metric}
          options={METRIC_OPTIONS.map((o) => ({ id: o.id, label: o.label }))}
          onChange={(v) => setMetric(v)}
        />
        {view === 'by_agent' && (
          <Segmented
            label="Tooltip"
            value={tooltipSort}
            options={TOOLTIP_SORT_OPTIONS.map((o) => ({ id: o.id, label: o.label, title: o.title }))}
            onChange={(v) => setTooltipSort(v)}
          />
        )}
      </div>

      {view === 'by_agent' && agents.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-themed pt-2 mb-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-themed-muted font-medium">Agents</span>
            <div className="flex flex-wrap gap-1">
              {(['6', '12', '24', 'all'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => pickTop(k === 'all' ? AGENT_TREND_MAX_LINES : Number(k))}
                  className="text-[10px] px-2 py-0.5 rounded border border-themed bg-themed-surface text-themed-muted hover:text-themed hover:border-lime/30 transition"
                >
                  Top {k === 'all' ? `all (≤${AGENT_TREND_MAX_LINES})` : k}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={selectAllCapped}
              disabled={agents.length === 0 || allListedSelected}
              className="text-[10px] px-2 py-0.5 rounded-md border border-lime/40 text-themed bg-lime/5 hover:bg-lime/10 transition disabled:opacity-40 disabled:cursor-not-allowed"
              title={`Select up to ${AGENT_TREND_MAX_LINES} agents (by volume)`}
            >
              Select all
            </button>
            <button
              type="button"
              onClick={deselectAll}
              disabled={selected.size === 0}
              className="text-[10px] px-2 py-0.5 rounded-md border border-themed text-themed-muted hover:text-dsat hover:border-dsat/40 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Deselect all
            </button>
            <span className="text-[10px] text-themed-muted">
              {selected.size} selected · {agents.length} listed
            </span>
          </div>
          <div className="max-h-36 overflow-y-auto rounded-lg border border-themed bg-themed-surface/40 p-2">
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {agents.slice(0, AGENT_TREND_MAX_LINES).map((name) => {
                const i = agents.indexOf(name);
                const color = agentColor(i < 0 ? 0 : i);
                const on = selected.has(name);
                return (
                  <label
                    key={name}
                    className={`inline-flex items-center gap-1.5 text-[10px] cursor-pointer select-none ${
                      on ? 'text-themed' : 'text-themed-muted'
                    }`}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggle(name)} className="rounded border-themed" />
                    <span
                      className="flex items-center gap-1 truncate max-w-[200px]"
                      title={`${name} · double-click to drill down`}
                      onDoubleClick={() => onSelectAgent?.(name)}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: on ? color : 'transparent', border: on ? undefined : `1px solid ${color}` }}
                      />
                      {name}
                    </span>
                  </label>
                );
              })}
            </div>
            {agents.length > AGENT_TREND_MAX_LINES && (
              <p className="text-[9px] text-themed-muted mt-2">
                Only the first {AGENT_TREND_MAX_LINES} agents (by volume) are listed. Narrow filters to focus
                others.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0" style={{ minHeight: view === 'by_agent' ? 240 : 220 }}>
        {view === 'overall' && emptyOverall ? (
          <div className="h-full flex items-center justify-center text-xs text-themed-muted">
            No time-series data for the current filters / bucket.
          </div>
        ) : view === 'by_agent' && emptyByAgent ? (
          <div className="h-full flex items-center justify-center text-xs text-themed-muted">
            Select at least one agent, or switch to Overall.
          </div>
        ) : view === 'overall' && metric === 'volume' ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overallRows} margin={{ top: 10, right: 12, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis
                dataKey="bucket"
                tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                interval="preserveStartEnd"
                angle={-28}
                textAnchor="end"
                height={64}
              />
              <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} allowDecimals={false} width={52} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8 }}
                formatter={((v: unknown) => [Number(v).toLocaleString(), 'Volume']) as any}
              />
              <Bar dataKey="overall" fill="#C1F11D" radius={[4, 4, 0, 0]} name="Volume">
                {showLabels && (
                  <LabelList
                    dataKey="overall"
                    position="top"
                    fontSize={9}
                    fill="#C1F11D"
                    formatter={((v: unknown) => (v == null ? '' : String(v))) as any}
                  />
                )}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : view === 'overall' ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={overallRows} margin={{ top: 12, right: 12, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis
                dataKey="bucket"
                tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                interval="preserveStartEnd"
                angle={-28}
                textAnchor="end"
                height={64}
              />
              <YAxis
                tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                tickFormatter={(v: number) => format(v)}
                domain={domainHint ?? ['auto', 'auto']}
                width={58}
              />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8 }}
                formatter={((v: unknown) => [format(Number(v)), metricSpecLabel(metric)]) as any}
              />
              <Line
                type="monotone"
                dataKey="overall"
                name={metricSpecLabel(metric)}
                stroke="#C1F11D"
                strokeWidth={2}
                dot={{ r: 3, fill: '#C1F11D' }}
                connectNulls
                isAnimationActive={false}
              >
                {showLabels && (
                  <LabelList
                    dataKey="overall"
                    position="top"
                    fontSize={9}
                    fill="#C1F11D"
                    formatter={((v: unknown) => formatPoint(v as number | null)) as any}
                  />
                )}
              </Line>
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={agentRows} margin={{ top: 8, right: 12, bottom: 8, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis
                dataKey="bucket"
                tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                interval="preserveStartEnd"
                angle={-28}
                textAnchor="end"
                height={64}
                minTickGap={16}
              />
              <YAxis
                tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                tickFormatter={(v: number) => format(v)}
                domain={domainHint ?? ['auto', 'auto']}
                width={58}
              />
              <Tooltip
                content={(props) => (
                  <SortedTooltip
                    {...props}
                    format={format}
                    sort={tooltipSort}
                    lowerIsBetter={lowerIsBetter}
                  />
                )}
              />
              <Legend
                wrapperStyle={{ fontSize: 10, maxHeight: 72, overflowY: 'auto' }}
                formatter={(value) => (
                  <span className="text-themed-secondary truncate max-w-[140px] inline-block">{String(value)}</span>
                )}
              />
              {visibleAgents.map((name) => {
                const idx = agents.indexOf(name);
                const color = agentColor(idx < 0 ? 0 : idx);
                return (
                  <Line
                    key={name}
                    type="monotone"
                    dataKey={name}
                    name={name}
                    stroke={color}
                    strokeWidth={2}
                    dot={{ r: 2, fill: color }}
                    activeDot={{ r: 4 }}
                    connectNulls
                    isAnimationActive={false}
                  >
                    {showLabels && (
                      <LabelList
                        dataKey={name}
                        position="top"
                        fontSize={8}
                        fill={color}
                        formatter={((v: any) => (v == null || v === '' ? '' : format(Number(v)))) as any}
                      />
                    )}
                  </Line>
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
      {agents.length < agentTotalCount && view === 'by_agent' && (
        <span className="text-[9px] text-themed-muted mt-1">
          {visibleAgents.length} of {agents.length} agents in filters shown in ranking.
        </span>
      )}
    </div>
  );
}

function metricSpecLabel(metric: AgentTrendMetric): string {
  const o = METRIC_OPTIONS.find((m) => m.id === metric);
  return o?.label ?? metric;
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string; title?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[10px] uppercase tracking-wider text-themed-muted font-medium">{label}</span>
      <div className="flex items-center gap-0.5 bg-themed-surface border border-themed rounded-md p-0.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            title={o.title}
            className={`text-[10px] px-2 py-0.5 rounded transition ${
              value === o.id ? 'accent-bg font-semibold' : 'text-themed-muted hover:text-themed'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function SortedTooltip(props: any) {
  const {
    active,
    payload,
    label,
    format,
    sort,
    lowerIsBetter,
  }: {
    active?: boolean;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    payload?: readonly any[];
    label?: string | number;
    format: (v: number | null | undefined) => string;
    sort: TooltipSort;
    lowerIsBetter: boolean;
  } = props;

  if (!active || !payload || payload.length === 0) return null;

  const items = payload
    .filter((p) => p && p.value != null && p.value !== undefined)
    .map((p) => ({
      name: String(p.name ?? p.dataKey ?? ''),
      value: Number(p.value ?? 0),
      color: p.color ?? 'var(--text-primary)',
    }));

  if (items.length === 0) return null;

  switch (sort) {
    case 'best':
      items.sort((a, b) => (lowerIsBetter ? a.value - b.value : b.value - a.value));
      break;
    case 'worst':
      items.sort((a, b) => (lowerIsBetter ? b.value - a.value : a.value - b.value));
      break;
    case 'a-z':
      items.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'legend':
    default:
      break;
  }

  return (
    <div
      className="rounded-lg border border-themed bg-themed-card shadow-2xl shadow-black/40 p-2"
      style={{ fontSize: 12, minWidth: 140 }}
    >
      <div className="text-[10px] uppercase tracking-wider text-themed-muted mb-1">{String(label ?? '')}</div>
      <div className="flex flex-col gap-0.5 max-h-[240px] overflow-auto">
        {items.map((it, i) => (
          <div key={`${it.name}-${i}`} className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: it.color }} aria-hidden />
            <span className="text-themed truncate flex-1" title={it.name}>
              {it.name}
            </span>
            <span className="text-themed font-semibold tabular-nums">{format(it.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
