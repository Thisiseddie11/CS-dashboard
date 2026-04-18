import { useMemo, useState, useRef, useCallback } from 'react';
import { ChevronDown, ChevronUp, User, Camera, GripVertical, Maximize2 } from 'lucide-react';
import type { AgentStats } from '../types';
import { formatPct, formatDuration } from '../utils/formatters';
import { exportElementAsPng } from '../utils/exportImage';
import FullscreenPanel, { type InsightItem } from './FullscreenPanel';

type SortKey = keyof AgentStats;
type SortDir = 'asc' | 'desc';

function Tag({ label, color }: { label: string; color: string }) {
  return (
    <span
      className="text-[10px] font-semibold px-1.5 py-px rounded tabular-nums"
      style={{ backgroundColor: `${color}20`, color }}
    >
      {label}
    </span>
  );
}

interface Props {
  agents: AgentStats[];
  onSelect: (name: string) => void;
}

export default function AgentsTable({ agents, onSelect }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('volume');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [expanded, setExpanded] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const sorted = useMemo(() => {
    return [...agents].sort((a, b) => {
      const aVal = a[sortKey] ?? 0;
      const bVal = b[sortKey] ?? 0;
      if (typeof aVal === 'string' && typeof bVal === 'string')
        return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      return sortDir === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
  }, [agents, sortKey, sortDir]);

  const toggle = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const Arrow = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return null;
    return sortDir === 'asc' ? <ChevronUp size={10} /> : <ChevronDown size={10} />;
  };

  const TH = ({ col, label, align = 'right' }: { col: SortKey; label: string; align?: string }) => (
    <th
      className={`py-1 px-1.5 font-medium text-themed-muted cursor-pointer hover:text-themed text-${align} whitespace-nowrap`}
      onClick={() => toggle(col)}
    >
      <span className={`inline-flex items-center gap-0.5 ${align === 'right' ? 'justify-end' : ''}`}>
        {label} <Arrow col={col} />
      </span>
    </th>
  );

  const handleSave = useCallback(() => {
    const target = expanded ? modalRef.current : cardRef.current;
    if (!target) return;
    exportElementAsPng(target, 'agent-performance', 3);
  }, [expanded]);

  const insights = useMemo<InsightItem[]>(() => {
    if (agents.length === 0) return [];
    const totalVol = agents.reduce((a, b) => a + b.volume, 0);
    const byVol = [...agents].sort((a, b) => b.volume - a.volume);
    const byCsat = [...agents].filter((a) => a.volume > 5).sort((a, b) => b.csatPct - a.csatPct);
    const byDsat = [...agents].filter((a) => a.volume > 5).sort((a, b) => b.dsatPct - a.dsatPct);
    const byAht = [...agents].filter((a) => a.avgAht != null).sort((a, b) => (a.avgAht ?? 0) - (b.avgAht ?? 0));
    const list: InsightItem[] = [
      { label: 'Total agents', value: String(agents.length), tone: 'info' },
      { label: 'Total volume', value: totalVol.toLocaleString(), tone: 'info' },
    ];
    if (byVol[0]) list.push({ label: 'Top by volume', value: byVol[0].name, hint: `${byVol[0].volume} cases · CSAT ${formatPct(byVol[0].csatPct)}`, tone: 'info' });
    if (byCsat[0]) list.push({ label: 'Best CSAT', value: byCsat[0].name, hint: `${formatPct(byCsat[0].csatPct)} · ${byCsat[0].volume} cases`, tone: 'positive' });
    if (byDsat[0] && byDsat[0].dsatPct > 0) list.push({ label: 'Highest DSAT', value: byDsat[0].name, hint: `${formatPct(byDsat[0].dsatPct)} · ${byDsat[0].volume} cases`, tone: 'negative' });
    if (byAht[0] && byAht[0].avgAht != null) list.push({ label: 'Fastest AHT', value: byAht[0].name, hint: formatDuration(byAht[0].avgAht), tone: 'positive' });
    return list;
  }, [agents]);

  if (agents.length === 0) return null;

  const tableContent = (
    <table className="w-full text-[11px]">
      <thead>
        <tr className="border-b border-themed">
          <TH col="name" label="Agent" align="left" />
          <TH col="volume" label="Vol" />
          <TH col="csatPct" label="CSAT" />
          <TH col="dsatPct" label="DSAT" />
          <TH col="avgAsa" label="ASA" />
          <TH col="avgAwt" label="AWT" />
          <TH col="avgAht" label="AHT" />
          <TH col="serviceLevelPct" label="SL%" />
          <TH col="closedRate" label="Close%" />
        </tr>
      </thead>
      <tbody>
        {sorted.map((agent) => (
          <tr
            key={agent.name}
            onClick={() => onSelect(agent.name)}
            className="border-b border-themed/30 cursor-pointer hover:bg-lime/5 transition-colors"
          >
            <td className="py-0.5 px-1.5 font-medium text-themed">
              <div className="flex items-center gap-1.5">
                <div className="w-5 h-5 rounded-full bg-human/15 flex items-center justify-center shrink-0">
                  <span className="text-[9px] font-bold text-human">{agent.name.charAt(0)}</span>
                </div>
                <span className="leading-tight">{agent.name}</span>
              </div>
            </td>
            <td className="py-0.5 px-1.5 text-right tabular-nums text-themed">{agent.volume}</td>
            <td className="py-0.5 px-1.5 text-right"><Tag label={formatPct(agent.csatPct)} color="#22c55e" /></td>
            <td className="py-0.5 px-1.5 text-right"><Tag label={formatPct(agent.dsatPct)} color="#ef4444" /></td>
            <td className="py-0.5 px-1.5 text-right tabular-nums text-themed-secondary whitespace-nowrap">{formatDuration(agent.avgAsa)}</td>
            <td className="py-0.5 px-1.5 text-right tabular-nums text-themed-secondary whitespace-nowrap">{formatDuration(agent.avgAwt)}</td>
            <td className="py-0.5 px-1.5 text-right tabular-nums text-themed-secondary whitespace-nowrap">{formatDuration(agent.avgAht)}</td>
            <td className="py-0.5 px-1.5 text-right tabular-nums text-themed-secondary whitespace-nowrap">{formatPct(agent.serviceLevelPct)}</td>
            <td className="py-0.5 px-1.5 text-right tabular-nums text-themed-secondary whitespace-nowrap">{formatPct(agent.closedRate)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div
      ref={cardRef}
      className="bg-themed-card rounded-2xl border border-themed p-4 h-full w-full flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between mb-3 drag-handle">
        <h3 className="text-[13px] font-semibold text-themed flex items-center gap-1.5">
          <GripVertical size={12} className="text-themed-muted/40" />
          <User size={13} className="text-lime" />
          Agent Performance
          <span className="text-[9px] font-normal text-themed-muted">{agents.length}</span>
        </h3>
        <div
          className="flex items-center gap-1"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <button onClick={handleSave} title="Save as PNG" className="w-5 h-5 rounded flex items-center justify-center text-themed-muted/50 hover:text-lime transition">
            <Camera size={10} />
          </button>
          <button onClick={() => setExpanded(true)} title="Expand to fullscreen" className="w-5 h-5 rounded flex items-center justify-center text-themed-muted/50 hover:text-lime transition">
            <Maximize2 size={10} />
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto">
        {tableContent}
      </div>

      <FullscreenPanel
        open={expanded}
        onClose={() => setExpanded(false)}
        title="Agent Performance"
        subtitle={`${agents.length} agents`}
        insights={insights}
        actions={
          <button
            onClick={handleSave}
            title="Save as PNG"
            className="w-8 h-8 rounded-lg bg-themed-surface flex items-center justify-center text-themed-muted hover:text-lime transition"
          >
            <Camera size={14} />
          </button>
        }
      >
        <div ref={modalRef} className="w-full h-full text-sm">
          {tableContent}
        </div>
      </FullscreenPanel>
    </div>
  );
}
