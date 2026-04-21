import {
  Users,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Minus,
  Timer,
  Clock,
  Hourglass,
  Shield,
  CheckCircle2,
  MessageCircleReply,
  Users2,
  Zap,
} from 'lucide-react';
import type { TeamKpis } from '../../utils/teamMetrics';
import { formatDuration, formatNumber, formatPct } from '../../utils/formatters';

interface CardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  color: string;
}

function KpiCard({ label, value, sub, icon, color }: CardProps) {
  return (
    <div className="bg-themed-card rounded-2xl border border-themed p-4 flex items-start gap-3 hover:border-lime/30 transition-colors">
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: `${color}15` }}
      >
        <span style={{ color }}>{icon}</span>
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-themed-muted uppercase tracking-wider truncate">
          {label}
        </p>
        <p className="text-2xl font-bold text-themed leading-tight mt-0.5">{value}</p>
        {sub && <p className="text-[11px] text-themed-muted mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  );
}

interface Props {
  kpis: TeamKpis;
}

export default function TeamKpiStrip({ kpis }: Props) {
  const cards: CardProps[] = [
    {
      label: 'Agents',
      value: formatNumber(kpis.agentCount),
      sub: 'active in period',
      icon: <Users size={18} />,
      color: '#6366f1',
    },
    {
      label: 'Agent Volume',
      value: formatNumber(kpis.totalVolume),
      sub: 'human-handled cases',
      icon: <MessageSquare size={18} />,
      color: '#C1F11D',
    },
    {
      label: 'Team CSAT',
      value: formatPct(kpis.csatPct),
      sub: `${formatNumber(kpis.totalCsat)} cases`,
      icon: <ThumbsUp size={18} />,
      color: '#22c55e',
    },
    {
      label: 'Team DSAT',
      value: formatPct(kpis.dsatPct),
      sub: `${formatNumber(kpis.totalDsat)} cases`,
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
      sub: 'waiting time',
      icon: <Clock size={18} />,
      color: '#3b82f6',
    },
    {
      label: 'Avg ART',
      value: formatDuration(kpis.avgArt),
      sub: 'reply time',
      icon: <MessageCircleReply size={18} />,
      color: '#0ea5e9',
    },
    {
      label: 'Avg AHT',
      value: formatDuration(kpis.avgAht),
      sub: 'total handle',
      icon: <Hourglass size={18} />,
      color: '#a855f7',
    },
    {
      label: 'AHT · operator',
      value: formatDuration(kpis.avgAhtOperator),
      sub: 'per operator session',
      icon: <Users2 size={18} />,
      color: '#8b5cf6',
    },
    {
      label: 'AHT · strike',
      value: formatDuration(kpis.avgAhtStrike),
      sub: 'per strike',
      icon: <Zap size={18} />,
      color: '#d946ef',
    },
    {
      label: 'Service Level',
      value: formatPct(kpis.serviceLevelPct),
      icon: <Shield size={18} />,
      color: '#f97316',
    },
    {
      label: 'Closed Rate',
      value: formatPct(kpis.closedRate),
      icon: <CheckCircle2 size={18} />,
      color: '#10b981',
    },
  ];

  const visible = cards.filter((c) => c.value !== '—' && c.value !== '0');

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
