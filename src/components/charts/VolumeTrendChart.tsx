import { useMemo } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, LabelList,
} from 'recharts';
import type { NormalizedRow, Granularity } from '../../types';
import { volumeTrend, resolveGranularity } from '../../utils/aggregation';
import { numericInsights } from '../../utils/insights';
import { useChartSettings } from '../../contexts/ChartSettings';
import ChartWrapper from './ChartWrapper';

interface Props {
  data: NormalizedRow[];
  granularity: Granularity;
  activeFilters?: string[];
}

export default function VolumeTrendChart({ data, granularity, activeFilters }: Props) {
  const resolved = useMemo(() => resolveGranularity(data, granularity), [data, granularity]);
  const trend = useMemo(() => volumeTrend(data, granularity), [data, granularity]);

  const granLabel: Record<string, string> = { '30min': '30-min', '1hour': 'hourly', daily: 'daily', weekly: 'weekly' };
  const granLabelText = granLabel[resolved] ?? resolved;

  const insights = useMemo(() => numericInsights(trend), [trend]);

  return (
    <ChartWrapper
      title="Volume Trend"
      subtitle={`Case volume over time · ${granLabelText} buckets`}
      activeFilters={activeFilters}
      insights={insights}
    >
      <VolumeTrendInner trend={trend} />
    </ChartWrapper>
  );
}

function VolumeTrendInner({ trend }: { trend: { bucket: string; value: number }[] }) {
  const { showLabels } = useChartSettings();

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={trend}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
        <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} width={40} />
        <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 12, color: 'var(--text-primary)' }} />
        <Line type="monotone" dataKey="value" stroke="#C1F11D" strokeWidth={2} dot={{ r: 2.5, fill: '#C1F11D', strokeWidth: 0 }} activeDot={{ r: 4, fill: '#C1F11D', strokeWidth: 0 }} name="Volume">
          {showLabels && <LabelList position="top" fontSize={9} fill="var(--text-muted)" />}
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}
