import { useMemo } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, LabelList,
} from 'recharts';
import type { NormalizedRow, Granularity } from '../../types';
import { timeTrend } from '../../utils/aggregation';
import { formatDurationShort } from '../../utils/formatters';
import { numericInsights } from '../../utils/insights';
import { useChartSettings } from '../../contexts/ChartSettings';
import ChartWrapper from './ChartWrapper';

interface Props {
  data: NormalizedRow[];
  granularity: Granularity;
  field: 'speedOfAnswer' | 'waitingTime' | 'handleTime' | 'replyTime';
  title: string;
  color: string;
  activeFilters?: string[];
}

export default function TimeTrendChart({ data, granularity, field, title, color, activeFilters }: Props) {
  const trend = useMemo(() => timeTrend(data, field, granularity), [data, field, granularity]);

  const insights = useMemo(
    () => numericInsights(trend, { formatValue: (v) => formatDurationShort(v) }),
    [trend],
  );

  return (
    <ChartWrapper title={title} subtitle="Average per period" activeFilters={activeFilters} insights={insights}>
      <TimeTrendInner trend={trend} title={title} color={color} />
    </ChartWrapper>
  );
}

function TimeTrendInner({ trend, title, color }: { trend: { bucket: string; value: number }[]; title: string; color: string }) {
  const { showLabels } = useChartSettings();

  const labelFormatter = (v: unknown) => formatDurationShort(Number(v));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={trend}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
        <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
        <YAxis tickFormatter={(v: number) => formatDurationShort(v)} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} width={45} />
        <Tooltip formatter={(v: unknown) => [formatDurationShort(Number(v)), title]} contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 12, color: 'var(--text-primary)' }} />
        <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} name={title}>
          {showLabels && <LabelList position="top" fontSize={8} fill={color} formatter={labelFormatter} />}
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}
