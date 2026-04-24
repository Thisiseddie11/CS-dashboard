import { useMemo, useState, useRef, useCallback } from 'react';
import { ChevronDown, ChevronUp, Camera, GripVertical, Maximize2 } from 'lucide-react';
import type { NormalizedRow, BreakdownItem, MultiFilterKey } from '../types';
import { computeBreakdown } from '../utils/metrics';
import { formatPct } from '../utils/formatters';
import { useStore } from '../store/useStore';
import { exportElementAsPng } from '../utils/exportImage';
import { breakdownInsights } from '../utils/insights';
import FullscreenPanel from './FullscreenPanel';

export const BREAKDOWNS: { field: keyof NormalizedRow; label: string; filterKey: MultiFilterKey }[] = [
  { field: 'country', label: 'By Country', filterKey: 'country' },
  { field: 'language', label: 'By Language', filterKey: 'language' },
  { field: 'contactCategory', label: 'By Category', filterKey: 'contactCategory' },
  { field: 'contactReason', label: 'By Reason', filterKey: 'contactReason' },
  { field: 'reasonDetails', label: 'By Reason Details', filterKey: 'reasonDetails' },
  { field: 'vertical', label: 'By Vertical', filterKey: 'vertical' },
  { field: 'status', label: 'By Status', filterKey: 'status' },
  { field: 'whoContacts', label: 'By Who Contacts', filterKey: 'whoContacts' },
  { field: 'contactChannel', label: 'By Contact Channel', filterKey: 'contactChannel' },
];

type SortKey = 'label' | 'count' | 'csatPct' | 'dsatPct';
type SortDir = 'asc' | 'desc';

function SentimentBadge({ type, value }: { type: 'csat' | 'dsat'; value: number }) {
  const color = type === 'csat' ? 'bg-csat/15 text-csat' : 'bg-dsat/15 text-dsat';
  return (
    <span className={`text-[10px] font-semibold px-1.5 py-px rounded ${color} tabular-nums`}>
      {formatPct(value)}
    </span>
  );
}

function BreakdownTable({
  items,
  onRowClick,
}: {
  items: BreakdownItem[];
  onRowClick: (label: string) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>('count');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const sorted = useMemo(() => {
    return [...items].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (typeof aVal === 'string' && typeof bVal === 'string')
        return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      return sortDir === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
  }, [items, sortKey, sortDir]);

  const toggle = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const Arrow = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return null;
    return sortDir === 'asc' ? <ChevronUp size={10} /> : <ChevronDown size={10} />;
  };

  return (
    <table className="w-full text-[11px]">
      <thead>
        <tr className="border-b border-themed">
          <th className="text-left py-1 px-1 font-medium text-themed-muted cursor-pointer hover:text-themed whitespace-nowrap" onClick={() => toggle('label')}>
            <span className="inline-flex items-center gap-0.5">Name<Arrow col="label" /></span>
          </th>
          <th className="text-right py-1 px-1 font-medium text-themed-muted cursor-pointer hover:text-themed whitespace-nowrap" onClick={() => toggle('count')}>
            <span className="inline-flex items-center justify-end gap-0.5">Vol<Arrow col="count" /></span>
          </th>
          <th className="text-right py-1 px-1 font-medium text-themed-muted whitespace-nowrap">%</th>
          <th className="text-right py-1 px-1 font-medium text-themed-muted cursor-pointer hover:text-themed whitespace-nowrap" onClick={() => toggle('csatPct')}>
            <span className="inline-flex items-center justify-end gap-0.5">CSAT<Arrow col="csatPct" /></span>
          </th>
          <th className="text-right py-1 px-1 font-medium text-themed-muted cursor-pointer hover:text-themed whitespace-nowrap" onClick={() => toggle('dsatPct')}>
            <span className="inline-flex items-center justify-end gap-0.5">DSAT<Arrow col="dsatPct" /></span>
          </th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((item) => (
          <tr
            key={item.label}
            onClick={() => onRowClick(item.label)}
            className="border-b border-themed/30 cursor-pointer hover:bg-lime/5 transition-colors"
          >
            <td className="py-0.5 px-1 text-themed font-medium leading-tight">{item.label}</td>
            <td className="py-0.5 px-1 text-right text-themed tabular-nums whitespace-nowrap">{item.count.toLocaleString()}</td>
            <td className="py-0.5 px-1 text-right text-themed-muted tabular-nums whitespace-nowrap">{formatPct(item.pct)}</td>
            <td className="py-0.5 px-1 text-right whitespace-nowrap"><SentimentBadge type="csat" value={item.csatPct} /></td>
            <td className="py-0.5 px-1 text-right whitespace-nowrap"><SentimentBadge type="dsat" value={item.dsatPct} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BreakdownCard({
  label, items, filterKey,
}: {
  label: string;
  items: BreakdownItem[];
  filterKey: MultiFilterKey;
}) {
  const setFilter = useStore((s) => s.setFilter);
  const cardRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);

  const handleSave = useCallback(() => {
    const target = expanded ? modalRef.current : cardRef.current;
    if (!target) return;
    const slug = label.toLowerCase().replace(/\s+/g, '-');
    exportElementAsPng(target, slug, 3);
  }, [label, expanded]);

  const insights = useMemo(() => breakdownInsights(items), [items]);
  const tableNode = (
    <BreakdownTable items={items} onRowClick={(val) => setFilter(filterKey, [val])} />
  );

  return (
    <div
      ref={cardRef}
      className="bg-themed-card rounded-xl border border-themed p-3 h-full w-full flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between mb-2 drag-handle">
        <h3 className="text-[12px] font-semibold text-themed leading-none flex items-center gap-1">
          <GripVertical size={11} className="text-themed-muted/40" />
          {label}
          <span className="text-[9px] font-normal text-themed-muted ml-0.5">{items.length}</span>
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
        {tableNode}
      </div>

      <FullscreenPanel
        open={expanded}
        onClose={() => setExpanded(false)}
        title={label}
        subtitle={`${items.length} values`}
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
          {tableNode}
        </div>
      </FullscreenPanel>
    </div>
  );
}

interface Props {
  data: NormalizedRow[];
}

export default function BreakdownTables({ data }: Props) {
  const populated = BREAKDOWNS
    .map(b => ({ ...b, items: computeBreakdown(data, b.field) }))
    .filter(b => b.items.length > 0);

  if (populated.length === 0) return null;

  return (
    <div
      style={{
        columnWidth: 280,
        columnGap: '0.75rem',
      }}
    >
      {populated.map(({ field, label, filterKey, items }) => (
        <div key={field} className="mb-3" style={{ breakInside: 'avoid' }}>
          <BreakdownCard label={label} items={items} filterKey={filterKey} />
        </div>
      ))}
    </div>
  );
}
