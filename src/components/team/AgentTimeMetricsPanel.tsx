import { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import type { AgentStats } from '../../types';
import AgentComparisonBars, { type AgentMetricKey } from './AgentComparisonBars';

/**
 * Time-metric comparison panel with an inline selector.
 *
 * Shows one `AgentComparisonBars` at a time but lets the user flip between
 * every time-based metric we track — ASA, AWT, ART, total AHT, AHT by
 * operator and AHT by strike. This keeps the Team Performance page compact
 * while still giving deep access to each metric.
 */
export type TimeMetricKey = Extract<
  AgentMetricKey,
  'avgAsa' | 'avgAwt' | 'avgArt' | 'avgAht' | 'avgAhtOperator' | 'avgAhtStrike'
>;

const TIME_METRIC_OPTIONS: { id: TimeMetricKey; label: string; hint: string }[] = [
  { id: 'avgAsa', label: 'ASA', hint: 'Average speed of answer' },
  { id: 'avgAwt', label: 'AWT', hint: 'Average waiting time' },
  { id: 'avgArt', label: 'ART', hint: 'Average reply time' },
  { id: 'avgAht', label: 'AHT total', hint: 'Handle time (total)' },
  { id: 'avgAhtOperator', label: 'AHT · operator', hint: 'Handle time averaged per operator session' },
  { id: 'avgAhtStrike', label: 'AHT · strike', hint: 'Handle time averaged per strike' },
];

interface Props {
  agents: AgentStats[];
  activeFilters?: string[];
  onSelectAgent?: (name: string) => void;
  defaultMetric?: TimeMetricKey;
}

export default function AgentTimeMetricsPanel({
  agents,
  activeFilters,
  onSelectAgent,
  defaultMetric = 'avgAht',
}: Props) {
  const [metric, setMetric] = useState<TimeMetricKey>(defaultMetric);

  const toolbar = useMemo(
    () => (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] uppercase tracking-wider text-themed-muted font-medium flex items-center gap-1">
          <Clock size={11} />
          Time metric
        </span>
        <div className="flex items-center gap-0.5 bg-themed-surface border border-themed rounded-md p-0.5 flex-wrap">
          {TIME_METRIC_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setMetric(o.id)}
              title={o.hint}
              className={`text-[10px] px-2 py-0.5 rounded transition ${
                metric === o.id
                  ? 'accent-bg font-semibold'
                  : 'text-themed-muted hover:text-themed'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
    ),
    [metric],
  );

  const current = TIME_METRIC_OPTIONS.find((o) => o.id === metric);

  return (
    <AgentComparisonBars
      agents={agents}
      metric={metric}
      activeFilters={activeFilters}
      onSelectAgent={onSelectAgent}
      toolbar={toolbar}
      titleOverride="Time metrics per agent"
      subtitleOverride={`Compare agents on ${current?.hint ?? 'handle time'} · lower is better`}
    />
  );
}
