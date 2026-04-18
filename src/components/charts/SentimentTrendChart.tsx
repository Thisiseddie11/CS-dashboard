import { useMemo } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, LabelList,
} from 'recharts';
import type { NormalizedRow, Granularity } from '../../types';
import { sentimentTrend } from '../../utils/aggregation';
import type { InsightItem } from '../FullscreenPanel';
import { useChartSettings } from '../../contexts/ChartSettings';
import ChartWrapper from './ChartWrapper';

interface SentimentBucket { bucket: string; csat: number; neutral: number; dsat: number }

interface Props {
  data: NormalizedRow[];
  granularity: Granularity;
  activeFilters?: string[];
}

export default function SentimentTrendChart({ data, granularity, activeFilters }: Props) {
  const trend = useMemo(() => sentimentTrend(data, granularity) as SentimentBucket[], [data, granularity]);

  const insights = useMemo<InsightItem[]>(() => {
    if (trend.length === 0) return [];
    const sum = trend.reduce(
      (acc, t) => {
        acc.csat += t.csat || 0;
        acc.neutral += t.neutral || 0;
        acc.dsat += t.dsat || 0;
        return acc;
      },
      { csat: 0, neutral: 0, dsat: 0 },
    );
    const total = sum.csat + sum.neutral + sum.dsat;
    const pct = (v: number) => (total > 0 ? ((v / total) * 100).toFixed(1) + '%' : '0%');

    let peakCsatIdx = 0, peakDsatIdx = 0;
    for (let i = 1; i < trend.length; i++) {
      if ((trend[i].csat ?? 0) > (trend[peakCsatIdx].csat ?? 0)) peakCsatIdx = i;
      if ((trend[i].dsat ?? 0) > (trend[peakDsatIdx].dsat ?? 0)) peakDsatIdx = i;
    }

    return [
      { label: 'CSAT share', value: pct(sum.csat), hint: `${sum.csat.toLocaleString()} cases`, tone: 'positive' },
      { label: 'Neutral share', value: pct(sum.neutral), hint: `${sum.neutral.toLocaleString()} cases`, tone: 'neutral' },
      { label: 'DSAT share', value: pct(sum.dsat), hint: `${sum.dsat.toLocaleString()} cases`, tone: 'negative' },
      { label: 'Best CSAT period', value: trend[peakCsatIdx].bucket, hint: `${trend[peakCsatIdx].csat.toLocaleString()} positive`, tone: 'positive' },
      { label: 'Worst DSAT period', value: trend[peakDsatIdx].bucket, hint: `${trend[peakDsatIdx].dsat.toLocaleString()} negative`, tone: 'negative' },
      { label: 'Total responses', value: total.toLocaleString(), tone: 'info' },
    ];
  }, [trend]);

  return (
    <ChartWrapper title="Satisfaction Trend" subtitle="CSAT / DSAT / Neutral over time" activeFilters={activeFilters} insights={insights}>
      <SentimentInner trend={trend} />
    </ChartWrapper>
  );
}

function SentimentInner({ trend }: { trend: SentimentBucket[] }) {
  const { showLabels } = useChartSettings();

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={trend}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
        <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} width={35} />
        <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 12, color: 'var(--text-primary)' }} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Line type="monotone" dataKey="csat" stroke="#22c55e" strokeWidth={2} dot={{ r: 2, fill: '#22c55e', strokeWidth: 0 }} activeDot={{ r: 4, fill: '#22c55e', strokeWidth: 0 }} name="CSAT">
          {showLabels && <LabelList position="top" fontSize={8} fill="#22c55e" />}
        </Line>
        <Line type="monotone" dataKey="neutral" stroke="#f59e0b" strokeWidth={2} dot={{ r: 2, fill: '#f59e0b', strokeWidth: 0 }} activeDot={{ r: 4, fill: '#f59e0b', strokeWidth: 0 }} name="Neutral">
          {showLabels && <LabelList position="top" fontSize={8} fill="#f59e0b" />}
        </Line>
        <Line type="monotone" dataKey="dsat" stroke="#ef4444" strokeWidth={2} dot={{ r: 2, fill: '#ef4444', strokeWidth: 0 }} activeDot={{ r: 4, fill: '#ef4444', strokeWidth: 0 }} name="DSAT">
          {showLabels && <LabelList position="bottom" fontSize={8} fill="#ef4444" />}
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}
