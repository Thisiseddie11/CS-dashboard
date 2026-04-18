import { useMemo } from 'react';
import {
  MessageSquare, Users, Bot, ThumbsUp, ThumbsDown, Minus,
  Timer, Clock, Hourglass, CheckCircle2, Shield, AlertCircle,
} from 'lucide-react';
import type { KpiMetrics } from '../types';
import { formatNumber, formatPct, formatDuration } from '../utils/formatters';

interface CardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  color?: string;
}

function KpiCard({ label, value, sub, icon, color }: CardProps) {
  return (
    <div className="bg-themed-card rounded-2xl border border-themed p-4 flex items-start gap-3 hover:border-lime/30 transition-colors">
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: color ? `${color}15` : 'var(--bg-surface)' }}
      >
        <span style={{ color: color || 'var(--text-muted)' }}>{icon}</span>
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-themed-muted uppercase tracking-wider truncate">
          {label}
        </p>
        <p className="text-2xl font-bold text-themed leading-tight mt-0.5">{value}</p>
        {sub && <p className="text-[11px] text-themed-muted mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

interface Props {
  kpis: KpiMetrics;
}

export default function KpiGrid({ kpis }: Props) {
  const cards = useMemo(() => [
    {
      label: 'Total Volume',
      value: formatNumber(kpis.totalVolume),
      icon: <MessageSquare size={18} />,
      color: '#C1F11D',
    },
    {
      label: 'Human Handled',
      value: formatNumber(kpis.humanVolume),
      sub: `${((kpis.humanVolume / (kpis.totalVolume || 1)) * 100).toFixed(1)}% of total`,
      icon: <Users size={18} />,
      color: '#6366f1',
    },
    {
      label: 'Bot Handled',
      value: formatNumber(kpis.botVolume),
      sub: `${((kpis.botVolume / (kpis.totalVolume || 1)) * 100).toFixed(1)}% of total`,
      icon: <Bot size={18} />,
      color: '#8b5cf6',
    },
    {
      label: 'CSAT',
      value: formatPct(kpis.csatPct),
      icon: <ThumbsUp size={18} />,
      color: '#22c55e',
    },
    {
      label: 'DSAT',
      value: formatPct(kpis.dsatPct),
      icon: <ThumbsDown size={18} />,
      color: '#ef4444',
    },
    {
      label: 'Neutral',
      value: formatPct(kpis.neutralPct),
      icon: <Minus size={18} />,
      color: '#f59e0b',
    },
    {
      label: 'Avg ASA',
      value: formatDuration(kpis.avgAsa),
      icon: <Timer size={18} />,
      color: '#06b6d4',
    },
    {
      label: 'Avg AWT',
      value: formatDuration(kpis.avgAwt),
      icon: <Clock size={18} />,
      color: '#3b82f6',
    },
    {
      label: 'Avg AHT',
      value: formatDuration(kpis.avgAht),
      icon: <Hourglass size={18} />,
      color: '#a855f7',
    },
    {
      label: 'Closed Rate',
      value: formatPct(kpis.closedRate),
      icon: <CheckCircle2 size={18} />,
      color: '#10b981',
    },
    {
      label: 'Service Level',
      value: formatPct(kpis.serviceLevelPct),
      icon: <Shield size={18} />,
      color: '#f97316',
    },
    {
      label: 'Open Volume',
      value: formatNumber(kpis.openVolume),
      icon: <AlertCircle size={18} />,
      color: '#ef4444',
    },
  ], [kpis]);

  const visible = cards.filter(c => c.value !== '—' && c.value !== '0');

  return (
    <div
      className="grid gap-3"
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(180px, 1fr))` }}
    >
      {visible.map((c) => (
        <KpiCard key={c.label} {...c} />
      ))}
    </div>
  );
}
