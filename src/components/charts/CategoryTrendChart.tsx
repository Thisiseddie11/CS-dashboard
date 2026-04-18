import { useMemo } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, LabelList,
} from 'recharts';
import type { NormalizedRow, Granularity } from '../../types';
import { categoryTrend } from '../../utils/aggregation';
import { categoryInsights } from '../../utils/insights';
import { useChartSettings } from '../../contexts/ChartSettings';
import ChartWrapper from './ChartWrapper';

const PALETTE = [
  '#C1F11D', '#6366f1', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#8b5cf6',
];

interface Props {
  data: NormalizedRow[];
  granularity: Granularity;
  field: keyof NormalizedRow;
  title: string;
  subtitle?: string;
  activeFilters?: string[];
}

export default function CategoryTrendChart({
  data, granularity, field, title, subtitle, activeFilters,
}: Props) {
  const { buckets, series } = useMemo(
    () => categoryTrend(data, field, granularity, 6),
    [data, field, granularity],
  );

  const chartData = useMemo(
    () =>
      buckets.map((bucket, i) => {
        const point: Record<string, string | number> = { bucket };
        for (const s of series) {
          point[s.name] = s.data[i];
        }
        return point;
      }),
    [buckets, series],
  );

  const insights = useMemo(() => categoryInsights(buckets, series), [buckets, series]);

  if (series.length === 0) return null;

  return (
    <ChartWrapper title={title} subtitle={subtitle ?? 'Top values over time'} activeFilters={activeFilters} insights={insights}>
      <CategoryInner chartData={chartData} series={series} />
    </ChartWrapper>
  );
}

function CategoryInner({ chartData, series }: { chartData: Record<string, string | number>[]; series: { name: string; data: number[] }[] }) {
  const { showLabels } = useChartSettings();

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
        <XAxis dataKey="bucket" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} width={35} />
        <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 11, color: 'var(--text-primary)' }} />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        {series.map((s, i) => (
          <Line key={s.name} type="monotone" dataKey={s.name} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} dot={{ r: 1.5, fill: PALETTE[i % PALETTE.length], strokeWidth: 0 }} activeDot={{ r: 3.5, fill: PALETTE[i % PALETTE.length], strokeWidth: 0 }}>
            {showLabels && <LabelList position="top" fontSize={7} fill={PALETTE[i % PALETTE.length]} />}
          </Line>
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
