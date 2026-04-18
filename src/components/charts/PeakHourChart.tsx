import { useMemo } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, LabelList,
} from 'recharts';
import type { NormalizedRow } from '../../types';
import { peakHourData } from '../../utils/aggregation';
import { numericInsights } from '../../utils/insights';
import { useChartSettings } from '../../contexts/ChartSettings';
import ChartWrapper from './ChartWrapper';

interface Props {
  data: NormalizedRow[];
  activeFilters?: string[];
}

export default function PeakHourChart({ data, activeFilters }: Props) {
  const hourData = useMemo(() => peakHourData(data), [data]);

  const insights = useMemo(() => numericInsights(hourData), [hourData]);

  return (
    <ChartWrapper title="Peak Hours" subtitle="Volume by hour of day" activeFilters={activeFilters} insights={insights}>
      <PeakInner hourData={hourData} />
    </ChartWrapper>
  );
}

function PeakInner({ hourData }: { hourData: { bucket: string; value: number }[] }) {
  const { showLabels } = useChartSettings();

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={hourData}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
        <XAxis dataKey="bucket" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} interval={1} />
        <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} width={35} />
        <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 12, color: 'var(--text-primary)' }} />
        <Line type="monotone" dataKey="value" stroke="#C1F11D" strokeWidth={2} dot={{ r: 3, fill: '#C1F11D', strokeWidth: 0 }} activeDot={{ r: 5, fill: '#C1F11D', strokeWidth: 0 }} name="Cases">
          {showLabels && <LabelList position="top" fontSize={9} fill="var(--text-muted)" />}
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}
