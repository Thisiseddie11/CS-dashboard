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
import { Tag } from 'lucide-react';
import type { QaRow } from '../../types/qa';
import {
  computeQaAgentTrendMatrix,
  computeQaTrendSeries,
  QA_AGENT_TREND_MAX_LINES,
  rankQaAgentsByVolume,
  type QaTrendGranularity,
  type QaTrendMetricMode,
} from '../../utils/qaMetrics';
import { agentColor } from '../../utils/teamMetrics';
import { useStore } from '../../store/useStore';

interface Props {
  rows: QaRow[];
  passThreshold: number;
}

type TrendView = 'overall' | 'by_agent';

export default function QaTrendChart({ rows, passThreshold }: Props) {
  const showAllLabels = useStore((s) => s.showAllLabels);
  const [granularity, setGranularity] = useState<QaTrendGranularity>('week');
  const [metric, setMetric] = useState<QaTrendMetricMode>('avgScore');
  const [view, setView] = useState<TrendView>('overall');
  const [localShowLabels, setLocalShowLabels] = useState(false);
  const showLabels = localShowLabels || showAllLabels;

  const ranked = useMemo(() => rankQaAgentsByVolume(rows), [rows]);
  const rankedKey = useMemo(() => ranked.join('\u0001'), [ranked]);

  const [selectedAgents, setSelectedAgents] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setSelectedAgents((prev) => {
      const next = new Set<string>();
      for (const a of ranked) {
        if (prev.has(a)) next.add(a);
      }
      if (next.size === 0) {
        ranked.slice(0, 12).forEach((a) => next.add(a));
      }
      return next;
    });
  }, [rankedKey]);

  const series = useMemo(
    () => computeQaTrendSeries(rows, granularity, passThreshold),
    [rows, granularity, passThreshold],
  );

  const chartData = useMemo(
    () =>
      series.map((p) => ({
        label: p.label,
        volume: p.volume,
        avgScore: p.avgScore,
        passRatePct: p.passRatePct,
      })),
    [series],
  );

  const agentTrend = useMemo(
    () =>
      view === 'by_agent'
        ? computeQaAgentTrendMatrix(
            rows,
            granularity,
            passThreshold,
            metric,
            selectedAgents,
            ranked,
          )
        : { chartRows: [] as Array<Record<string, string | number | null>>, agents: [] as string[] },
    [rows, granularity, passThreshold, metric, view, selectedAgents, ranked],
  );

  const emptyOverall = chartData.length === 0;
  const emptyAgent = view === 'by_agent' && (agentTrend.chartRows.length === 0 || agentTrend.agents.length === 0);

  const formatPoint = (v: number | null | undefined) => {
    if (v == null || Number.isNaN(Number(v))) return '';
    if (metric === 'volume') return String(Math.round(Number(v)));
    if (metric === 'passRate') return `${Number(v).toFixed(0)}%`;
    return Number(v).toFixed(1);
  };

  const pickTop = (n: number) => {
    const cap = Math.min(n, QA_AGENT_TREND_MAX_LINES, ranked.length);
    setSelectedAgents(new Set(ranked.slice(0, cap)));
  };

  return (
    <div className="rounded-2xl border border-themed bg-themed-card p-4 flex flex-col gap-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-themed">QA trends</h3>
          <p className="text-[10px] text-themed-muted mt-0.5">
            By <strong>review date</strong> · respects filters · pass rate uses threshold {passThreshold}.
            {view === 'by_agent' && (
              <span className="block mt-1">
                Up to {QA_AGENT_TREND_MAX_LINES} agents as lines; default picks top 12 by review volume.
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-col gap-2 xl:flex-row xl:flex-wrap xl:items-center">
          <Segmented
            label="View"
            value={view}
            options={[
              { id: 'overall' as const, label: 'Overall', title: 'Single series (all filtered reviews)' },
              { id: 'by_agent' as const, label: 'By agent', title: 'One line per agent email' },
            ]}
            onChange={setView}
          />
          <Segmented
            label="Bucket"
            value={granularity}
            options={[
              { id: 'day' as const, label: 'Daily', title: 'One point per calendar day' },
              { id: 'week' as const, label: 'Weekly', title: 'Weeks start Monday' },
              { id: 'month' as const, label: 'Monthly', title: 'Calendar month' },
            ]}
            onChange={setGranularity}
          />
          <Segmented
            label="Series"
            value={metric}
            options={[
              { id: 'avgScore' as const, label: 'Avg score', title: 'Mean QA score 0–100 per period' },
              { id: 'passRate' as const, label: 'Pass %', title: `% scoring ≥ ${passThreshold}` },
              { id: 'volume' as const, label: 'Volume', title: 'Number of reviews per period' },
            ]}
            onChange={setMetric}
          />
          <button
            type="button"
            onClick={() => setLocalShowLabels((s) => !s)}
            title={
              showAllLabels
                ? 'Numbers ON (global). Click to toggle extra labels for this chart.'
                : 'Show / hide numeric labels on points'
            }
            className={`flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-md border transition ${
              showLabels
                ? 'border-lime/50 bg-lime/15 text-lime font-semibold'
                : 'border-themed bg-themed-surface text-themed-muted hover:text-themed'
            }`}
          >
            <Tag size={12} />
            Numbers {showLabels ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {view === 'by_agent' && ranked.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-themed pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-themed-muted font-medium">Agents</span>
            <div className="flex flex-wrap gap-1">
              {(['6', '12', '24', 'all'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => pickTop(k === 'all' ? QA_AGENT_TREND_MAX_LINES : Number(k))}
                  className="text-[10px] px-2 py-0.5 rounded border border-themed bg-themed-surface text-themed-muted hover:text-themed hover:border-lime/30 transition"
                >
                  Top {k === 'all' ? `all (≤${QA_AGENT_TREND_MAX_LINES})` : k}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-themed-muted">
              {selectedAgents.size} selected · {ranked.length} with data
            </span>
          </div>
          <div className="max-h-36 overflow-y-auto rounded-lg border border-themed bg-themed-surface/40 p-2">
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {ranked.slice(0, QA_AGENT_TREND_MAX_LINES).map((email) => {
                const on = selectedAgents.has(email);
                return (
                  <label
                    key={email}
                    className={`inline-flex items-center gap-1.5 text-[10px] cursor-pointer select-none ${
                      on ? 'text-themed' : 'text-themed-muted'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => {
                        setSelectedAgents((prev) => {
                          const n = new Set(prev);
                          if (n.has(email)) {
                            n.delete(email);
                            return n;
                          }
                          if (n.size >= QA_AGENT_TREND_MAX_LINES) return prev;
                          n.add(email);
                          return n;
                        });
                      }}
                      className="rounded border-themed"
                    />
                    <span className="truncate max-w-[200px]" title={email}>
                      {email}
                    </span>
                  </label>
                );
              })}
            </div>
            {ranked.length > QA_AGENT_TREND_MAX_LINES && (
              <p className="text-[9px] text-themed-muted mt-2">
                Only the first {QA_AGENT_TREND_MAX_LINES} agents (by volume) are listed here. Narrow filters to
                focus others.
              </p>
            )}
          </div>
        </div>
      )}

      {view === 'overall' && emptyOverall ? (
        <p className="text-xs text-themed-muted py-12 text-center">
          No reviews with a review date in the current filter selection.
        </p>
      ) : view === 'by_agent' && emptyAgent ? (
        <p className="text-xs text-themed-muted py-12 text-center">
          Select at least one agent with reviews, or widen filters / date range.
        </p>
      ) : view === 'overall' && metric === 'volume' ? (
        <ChartFrame tall={false}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-themed, #333)" opacity={0.35} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                interval="preserveStartEnd"
                angle={-28}
                textAnchor="end"
                height={70}
              />
              <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} allowDecimals={false} width={44} />
              <Tooltip
                contentStyle={{
                  background: 'var(--card-bg, #111)',
                  border: '1px solid var(--border-themed, #333)',
                  borderRadius: 8,
                  fontSize: 11,
                }}
                formatter={((v: unknown) => [Number(v).toLocaleString(), 'Reviews']) as any}
              />
              <Bar dataKey="volume" fill="#C1F11D" radius={[4, 4, 0, 0]} name="Volume">
                {showLabels && (
                  <LabelList
                    dataKey="volume"
                    position="top"
                    fontSize={9}
                    fill="#C1F11D"
                    formatter={((v: unknown) => (v == null ? '' : String(v))) as any}
                  />
                )}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      ) : view === 'overall' ? (
        <ChartFrame tall={false}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-themed, #333)" opacity={0.35} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                interval="preserveStartEnd"
                angle={-28}
                textAnchor="end"
                height={70}
              />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} width={40} />
              <Tooltip
                contentStyle={{
                  background: 'var(--card-bg, #111)',
                  border: '1px solid var(--border-themed, #333)',
                  borderRadius: 8,
                  fontSize: 11,
                }}
                formatter={
                  ((v: unknown) => {
                    const n = Number(v);
                    if (v == null || Number.isNaN(n)) return ['—', metric === 'avgScore' ? 'Avg score' : 'Pass %'];
                    return [
                      `${n.toFixed(1)}${metric === 'passRate' ? '%' : ''}`,
                      metric === 'avgScore' ? 'Avg score' : 'Pass %',
                    ];
                  }) as any
                }
              />
              <Line
                type="monotone"
                dataKey={metric === 'avgScore' ? 'avgScore' : 'passRatePct'}
                name={metric === 'avgScore' ? 'Avg score' : 'Pass %'}
                stroke="#C1F11D"
                strokeWidth={2}
                dot={{ r: 3, fill: '#C1F11D' }}
                connectNulls
              >
                {showLabels && (
                  <LabelList
                    dataKey={metric === 'avgScore' ? 'avgScore' : 'passRatePct'}
                    position="top"
                    fontSize={9}
                    fill="#C1F11D"
                    formatter={((v: unknown) => formatPoint(v as number | null)) as any}
                  />
                )}
              </Line>
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      ) : view === 'by_agent' ? (
        <ChartFrame tall>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={agentTrend.chartRows} margin={{ top: 14, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-themed, #333)" opacity={0.35} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                interval="preserveStartEnd"
                angle={-28}
                textAnchor="end"
                height={70}
              />
              <YAxis
                {...(metric === 'volume'
                  ? { tick: { fontSize: 10, fill: 'var(--text-muted)' }, allowDecimals: false, width: 44 }
                  : { domain: [0, 100] as const, tick: { fontSize: 10, fill: 'var(--text-muted)' }, width: 40 })}
              />
              <Tooltip
                contentStyle={{
                  background: 'var(--card-bg, #111)',
                  border: '1px solid var(--border-themed, #333)',
                  borderRadius: 8,
                  fontSize: 11,
                }}
                formatter={
                  ((v: unknown, name: string) => {
                    const n = Number(v);
                    if (v == null || Number.isNaN(n)) return ['—', name];
                    if (metric === 'volume') return [n.toLocaleString(), name];
                    if (metric === 'passRate') return [`${n.toFixed(1)}%`, name];
                    return [`${n.toFixed(1)}`, name];
                  }) as any
                }
              />
              <Legend
                wrapperStyle={{ fontSize: 10, maxHeight: 80, overflowY: 'auto' }}
                formatter={(value) => <span className="text-themed-secondary truncate max-w-[160px] inline-block">{String(value)}</span>}
              />
              {agentTrend.agents.map((agent, i) => {
                const color = agentColor(i);
                return (
                  <Line
                    key={agent}
                    type="monotone"
                    dataKey={agent}
                    name={shortAgent(agent)}
                    stroke={color}
                    strokeWidth={2}
                    dot={{ r: 2, fill: color }}
                    connectNulls
                  >
                    {showLabels && (
                      <LabelList
                        dataKey={agent}
                        position="top"
                        fontSize={8}
                        fill={color}
                        formatter={((v: unknown) => formatPoint(v as number | null)) as any}
                      />
                    )}
                  </Line>
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      ) : null}
    </div>
  );
}

function shortAgent(email: string) {
  if (email.length <= 28) return email;
  return `${email.slice(0, 14)}…${email.slice(-10)}`;
}

function ChartFrame({ children, tall }: { children: React.ReactNode; tall: boolean }) {
  return <div className={tall ? 'h-[440px] w-full min-h-[320px]' : 'h-[340px] w-full min-h-[280px]'}>{children}</div>;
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
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-[10px] uppercase tracking-wider text-themed-muted font-medium">{label}</span>
      <div className="flex items-center gap-0.5 bg-themed-surface border border-themed rounded-md p-0.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            title={o.title}
            className={`text-[10px] px-2 py-0.5 rounded transition whitespace-nowrap ${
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
