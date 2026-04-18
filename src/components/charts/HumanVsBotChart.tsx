import { useMemo } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, LabelList,
} from 'recharts';
import type { NormalizedRow } from '../../types';
import { humanVsBotComparison } from '../../utils/aggregation';
import { formatDurationShort, formatPct } from '../../utils/formatters';
import type { InsightItem } from '../FullscreenPanel';
import { useChartSettings } from '../../contexts/ChartSettings';
import ChartWrapper from './ChartWrapper';

interface Props {
  data: NormalizedRow[];
  activeFilters?: string[];
}

export default function HumanVsBotChart({ data, activeFilters }: Props) {
  const comp = useMemo(() => humanVsBotComparison(data), [data]);

  const volumeData = [
    { name: 'Human', value: comp.humanVolume, fill: '#6366f1' },
    { name: 'Bot', value: comp.botVolume, fill: '#8b5cf6' },
  ];

  const insights = useMemo<InsightItem[]>(() => {
    const total = comp.humanVolume + comp.botVolume;
    const humanPct = total > 0 ? (comp.humanVolume / total) * 100 : 0;
    const botPct = total > 0 ? (comp.botVolume / total) * 100 : 0;
    const csatGap = comp.humanCsat - comp.botCsat;

    return [
      { label: 'Human share', value: `${humanPct.toFixed(1)}%`, hint: `${comp.humanVolume.toLocaleString()} cases`, tone: 'info' },
      { label: 'Bot share', value: `${botPct.toFixed(1)}%`, hint: `${comp.botVolume.toLocaleString()} cases`, tone: 'info' },
      { label: 'Human CSAT', value: formatPct(comp.humanCsat), tone: comp.humanCsat >= comp.botCsat ? 'positive' : 'negative' },
      { label: 'Bot CSAT', value: formatPct(comp.botCsat), tone: comp.botCsat >= comp.humanCsat ? 'positive' : 'negative' },
      {
        label: 'CSAT gap',
        value: `${csatGap >= 0 ? '+' : ''}${csatGap.toFixed(1)} pts`,
        hint: csatGap > 0 ? 'Humans outperform bots' : csatGap < 0 ? 'Bots outperform humans' : 'Even',
        tone: csatGap > 0 ? 'positive' : csatGap < 0 ? 'negative' : 'neutral',
      },
      { label: 'Human avg AHT', value: formatDurationShort(comp.humanAvgAht), tone: 'info' },
      { label: 'Bot avg AHT', value: formatDurationShort(comp.botAvgAht), tone: 'info' },
    ];
  }, [comp]);

  return (
    <ChartWrapper title="Human vs Bot" subtitle="Volume and performance comparison" activeFilters={activeFilters} insights={insights}>
      <HumanBotInner volumeData={volumeData} comp={comp} />
    </ChartWrapper>
  );
}

function HumanBotInner({ volumeData, comp }: {
  volumeData: { name: string; value: number; fill: string }[];
  comp: ReturnType<typeof humanVsBotComparison>;
}) {
  const { showLabels } = useChartSettings();

  return (
    <div className="grid grid-cols-2 gap-4 h-full">
      <div className="flex flex-col">
        <p className="text-[11px] text-themed-muted mb-2 font-medium">Volume split</p>
        <div className="flex-1" style={{ minHeight: 120 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={volumeData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-primary)' }} width={50} />
              <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 12, color: 'var(--text-primary)' }} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]} name="Volume">
                {volumeData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.fill} />
                ))}
                {showLabels && <LabelList position="right" fontSize={9} fill="var(--text-muted)" />}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div>
        <p className="text-[11px] text-themed-muted mb-2 font-medium">Performance</p>
        <div className="space-y-3 mt-4">
          <div className="flex justify-between items-center text-xs">
            <span className="text-themed-secondary">Human CSAT</span>
            <span className="font-semibold text-themed">{formatPct(comp.humanCsat)}</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-themed-secondary">Bot CSAT</span>
            <span className="font-semibold text-themed">{formatPct(comp.botCsat)}</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-themed-secondary">Human Avg AHT</span>
            <span className="font-semibold text-themed">{formatDurationShort(comp.humanAvgAht)}</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-themed-secondary">Bot Avg AHT</span>
            <span className="font-semibold text-themed">{formatDurationShort(comp.botAvgAht)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
