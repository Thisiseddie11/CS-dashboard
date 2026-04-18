import { useMemo } from 'react';
import { X, User, ThumbsUp, ThumbsDown, Timer, Clock, Hourglass, Shield } from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip,
} from 'recharts';
import type { NormalizedRow } from '../types';
import { computeAgentStats, computeBreakdown } from '../utils/metrics';
import { formatDuration, formatPct, formatNumber } from '../utils/formatters';

interface Props {
  data: NormalizedRow[];
  agentName: string;
  onClose: () => void;
}

const SENTIMENT_COLORS = ['#22c55e', '#f59e0b', '#ef4444'];

export default function AgentDrilldown({ data, agentName, onClose }: Props) {
  const agentData = useMemo(
    () => data.filter(r => r.operator === agentName),
    [data, agentName]
  );

  const stats = useMemo(() => {
    const all = computeAgentStats(agentData.length > 0 ? data : []);
    return all.find(a => a.name === agentName);
  }, [data, agentName, agentData]);

  const categoryBreakdown = useMemo(
    () => computeBreakdown(agentData, 'contactCategory').slice(0, 5),
    [agentData]
  );

  const sentimentPie = useMemo(() => {
    if (!stats) return [];
    return [
      { name: 'CSAT', value: stats.csatCount },
      { name: 'Neutral', value: stats.neutralCount },
      { name: 'DSAT', value: stats.dsatCount },
    ].filter(d => d.value > 0);
  }, [stats]);

  if (!stats) {
    return (
      <div className="bg-themed-card rounded-2xl border border-themed p-6">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-themed-muted">Agent not found</span>
          <button onClick={onClose} className="text-themed-muted hover:text-themed"><X size={18} /></button>
        </div>
      </div>
    );
  }

  const metrics = [
    { label: 'Volume', value: formatNumber(stats.volume), icon: <User size={14} />, color: '#6366f1' },
    { label: 'CSAT', value: formatPct(stats.csatPct), icon: <ThumbsUp size={14} />, color: '#22c55e' },
    { label: 'DSAT', value: formatPct(stats.dsatPct), icon: <ThumbsDown size={14} />, color: '#ef4444' },
    { label: 'ASA', value: formatDuration(stats.avgAsa), icon: <Timer size={14} />, color: '#06b6d4' },
    { label: 'AWT', value: formatDuration(stats.avgAwt), icon: <Clock size={14} />, color: '#3b82f6' },
    { label: 'AHT', value: formatDuration(stats.avgAht), icon: <Hourglass size={14} />, color: '#a855f7' },
    { label: 'SL %', value: formatPct(stats.serviceLevelPct), icon: <Shield size={14} />, color: '#f97316' },
  ];

  return (
    <div className="bg-themed-card rounded-2xl border-2 border-lime/30 p-6">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-human/15 flex items-center justify-center">
            <span className="text-lg font-bold text-human">{agentName.charAt(0)}</span>
          </div>
          <div>
            <h3 className="text-lg font-bold text-themed">{agentName}</h3>
            <p className="text-xs text-themed-muted">Agent Scorecard</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-lg bg-themed-surface flex items-center justify-center text-themed-muted hover:text-themed transition"
        >
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
        {metrics.map(m => (
          <div key={m.label} className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <span style={{ color: m.color }}>{m.icon}</span>
              <span className="text-[10px] font-medium text-themed-muted uppercase">{m.label}</span>
            </div>
            <p className="text-lg font-bold text-themed">{m.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sentimentPie.length > 0 && (
          <div>
            <p className="text-xs font-medium text-themed-muted mb-2">Sentiment split</p>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie
                  data={sentimentPie}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={65}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {sentimentPie.map((_, idx) => (
                    <Cell key={idx} fill={SENTIMENT_COLORS[idx % SENTIMENT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    fontSize: 12,
                    color: 'var(--text-primary)',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex justify-center gap-4 text-[11px]">
              {sentimentPie.map((d, i) => (
                <span key={d.name} className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SENTIMENT_COLORS[i] }} />
                  {d.name} ({d.value})
                </span>
              ))}
            </div>
          </div>
        )}

        {categoryBreakdown.length > 0 && (
          <div>
            <p className="text-xs font-medium text-themed-muted mb-2">Top categories</p>
            <div className="space-y-2">
              {categoryBreakdown.map(c => (
                <div key={c.label} className="flex items-center gap-2">
                  <div className="flex-1">
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-themed break-words">{c.label}</span>
                      <span className="text-themed-muted">{c.count}</span>
                    </div>
                    <div className="h-1.5 bg-themed-surface rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-lime"
                        style={{ width: `${c.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
