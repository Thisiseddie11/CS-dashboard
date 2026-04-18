import { useMemo } from 'react';
import { TrendingUp, AlertTriangle, Star, Zap } from 'lucide-react';
import type { NormalizedRow, KpiMetrics, AgentStats } from '../types';
import { formatPct, formatDuration } from '../utils/formatters';

interface Props {
  data: NormalizedRow[];
  kpis: KpiMetrics;
  agents: AgentStats[];
}

interface Insight {
  icon: React.ReactNode;
  title: string;
  description: string;
  type: 'info' | 'warning' | 'success';
}

export default function InsightsSection({ data, kpis, agents }: Props) {
  const insights = useMemo(() => {
    const list: Insight[] = [];

    if (kpis.botVolume > kpis.humanVolume) {
      list.push({
        icon: <Zap size={16} />,
        title: 'Bot-heavy workload',
        description: `Bot handles ${formatPct((kpis.botVolume / kpis.totalVolume) * 100)} of total volume (${kpis.botVolume.toLocaleString()} cases). Review bot resolution quality.`,
        type: 'info',
      });
    }

    if (kpis.dsatPct > 15) {
      list.push({
        icon: <AlertTriangle size={16} />,
        title: 'High DSAT alert',
        description: `DSAT is at ${formatPct(kpis.dsatPct)}, above the 15% threshold. Investigate top DSAT drivers.`,
        type: 'warning',
      });
    }

    if (kpis.serviceLevelPct < 80 && kpis.serviceLevelPct > 0) {
      list.push({
        icon: <AlertTriangle size={16} />,
        title: 'Service Level below target',
        description: `SL at ${formatPct(kpis.serviceLevelPct)} — target is typically 80%. Check staffing and queue management.`,
        type: 'warning',
      });
    }

    const topAgent = agents[0];
    if (topAgent) {
      list.push({
        icon: <Star size={16} />,
        title: 'Top agent by volume',
        description: `${topAgent.name} handled ${topAgent.volume} cases with ${formatPct(topAgent.csatPct)} CSAT and ${formatDuration(topAgent.avgAht)} avg AHT.`,
        type: 'success',
      });
    }

    const peakHours = new Map<number, number>();
    for (const row of data) {
      if (row.hour != null) {
        peakHours.set(row.hour, (peakHours.get(row.hour) ?? 0) + 1);
      }
    }
    if (peakHours.size > 0) {
      const [peakHour, peakCount] = [...peakHours.entries()].sort((a, b) => b[1] - a[1])[0];
      list.push({
        icon: <TrendingUp size={16} />,
        title: 'Peak hour identified',
        description: `${String(peakHour).padStart(2, '0')}:00 is the busiest hour with ${peakCount} cases. Ensure adequate coverage.`,
        type: 'info',
      });
    }

    if (kpis.avgAht != null && kpis.avgAht > 1200) {
      list.push({
        icon: <AlertTriangle size={16} />,
        title: 'High average handle time',
        description: `AHT is ${formatDuration(kpis.avgAht)}. Consider process optimizations or agent training.`,
        type: 'warning',
      });
    }

    return list;
  }, [data, kpis, agents]);

  if (insights.length === 0) return null;

  const colorMap = {
    info: 'border-l-blue-500 bg-blue-500/5',
    warning: 'border-l-amber-500 bg-amber-500/5',
    success: 'border-l-green-500 bg-green-500/5',
  };

  const iconColorMap = {
    info: 'text-blue-400',
    warning: 'text-amber-400',
    success: 'text-green-400',
  };

  return (
    <div className="bg-themed-card rounded-2xl border border-themed p-5">
      <h3 className="text-sm font-semibold text-themed mb-4 flex items-center gap-2">
        <Zap size={16} className="text-lime" />
        Insights & Alerts
      </h3>
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(auto-fill, minmax(280px, 1fr))` }}
      >
        {insights.map((insight, i) => (
          <div
            key={i}
            className={`rounded-xl border-l-4 p-4 ${colorMap[insight.type]}`}
          >
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 ${iconColorMap[insight.type]}`}>
                {insight.icon}
              </span>
              <div>
                <p className="text-xs font-semibold text-themed">{insight.title}</p>
                <p className="text-[11px] text-themed-secondary mt-1 leading-relaxed">
                  {insight.description}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
