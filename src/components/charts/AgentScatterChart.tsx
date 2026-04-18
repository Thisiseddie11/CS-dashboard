import { useMemo } from 'react';
import {
  ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip,
  CartesianGrid, ZAxis, Cell,
} from 'recharts';
import type { AgentStats } from '../../types';
import { formatDurationShort, formatPct } from '../../utils/formatters';
import type { InsightItem } from '../FullscreenPanel';
import ChartWrapper from './ChartWrapper';

interface Props {
  agents: AgentStats[];
  onSelect: (name: string) => void;
  activeFilters?: string[];
}

export default function AgentScatterChart({ agents, onSelect, activeFilters }: Props) {
  const scatterData = useMemo(
    () =>
      agents
        .filter((a) => a.avgAht != null && a.csatPct >= 0)
        .map((a) => ({
          name: a.name,
          x: a.avgAht ?? 0,
          y: a.csatPct,
          z: a.volume,
        })),
    [agents]
  );

  const medianAht = scatterData.length
    ? scatterData.map((d) => d.x).sort((a, b) => a - b)[Math.floor(scatterData.length / 2)]
    : 0;
  const medianCsat = scatterData.length
    ? scatterData.map((d) => d.y).sort((a, b) => a - b)[Math.floor(scatterData.length / 2)]
    : 0;

  const insights = useMemo<InsightItem[]>(() => {
    if (scatterData.length === 0) return [];
    // Star: lowest AHT + highest CSAT (composite score)
    const ranked = [...scatterData].map((d) => ({
      ...d,
      score: d.y - (d.x / 60) * 0.5, // CSAT weight vs AHT penalty
    }));
    const best = ranked.reduce((a, b) => (b.score > a.score ? b : a));
    const worst = ranked.reduce((a, b) => (b.score < a.score ? b : a));
    const topRight = scatterData.filter((d) => d.x <= medianAht && d.y >= medianCsat).length;

    return [
      { label: 'Star performer', value: best.name, hint: `CSAT ${formatPct(best.y)} · AHT ${formatDurationShort(best.x)}`, tone: 'positive' },
      { label: 'Needs coaching', value: worst.name, hint: `CSAT ${formatPct(worst.y)} · AHT ${formatDurationShort(worst.x)}`, tone: 'negative' },
      { label: 'In top-right quadrant', value: `${topRight} / ${scatterData.length}`, hint: 'High CSAT + low AHT', tone: 'positive' },
      { label: 'Median CSAT', value: formatPct(medianCsat), tone: 'info' },
      { label: 'Median AHT', value: formatDurationShort(medianAht), tone: 'info' },
      { label: 'Total agents', value: String(scatterData.length), tone: 'info' },
    ];
  }, [scatterData, medianAht, medianCsat]);

  return (
    <ChartWrapper title="Agent Quadrant" subtitle="AHT vs CSAT — bubble size = volume" activeFilters={activeFilters} insights={insights}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
          <XAxis
            type="number" dataKey="x" name="AHT"
            tickFormatter={(v: number) => formatDurationShort(v)}
            tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
            label={{ value: 'Avg AHT', position: 'bottom', fontSize: 10, fill: 'var(--text-muted)' }}
          />
          <YAxis
            type="number" dataKey="y" name="CSAT%"
            tickFormatter={(v: number) => `${v.toFixed(0)}%`}
            tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
            label={{ value: 'CSAT %', angle: -90, position: 'insideLeft', fontSize: 10, fill: 'var(--text-muted)' }}
            width={45}
          />
          <ZAxis type="number" dataKey="z" range={[40, 400]} />
          <Tooltip
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(value: any, name: any) => {
              const v = Number(value);
              const n = String(name);
              if (n === 'AHT') return [formatDurationShort(v), n];
              if (n === 'CSAT%') return [formatPct(v), n];
              return [v, n];
            }}
            contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 12, color: 'var(--text-primary)' }}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.name ?? ''}
          />
          <Scatter data={scatterData} onClick={(d) => d?.payload?.name && onSelect(d.payload.name)}>
            {scatterData.map((entry, idx) => {
              const isTopRight = entry.x <= medianAht && entry.y >= medianCsat;
              return (
                <Cell key={idx} fill={isTopRight ? '#22c55e' : '#C1F11D'} fillOpacity={0.8} cursor="pointer" />
              );
            })}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </ChartWrapper>
  );
}
