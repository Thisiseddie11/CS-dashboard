import { Maximize2 } from 'lucide-react';
import type { BdCategoryBlock, BdReasonItem } from '../../types';
import { formatPct } from '../../utils/formatters';
import Sparkline from './Sparkline';

interface Props {
  title: string;
  titleExtra?: React.ReactNode;
  blocks: BdCategoryBlock[];
  accent?: 'lime' | 'dsat' | 'csat' | 'neutral';
  accentColor?: string;
  emptyLabel?: string;
  showTrend?: boolean;
  compact?: boolean;
  /** Open the deep-dive modal for a contact category (drills into its reasons). */
  onDeepDiveCategory?: (cat: BdCategoryBlock) => void;
  /** Open the deep-dive modal for a single contact reason (drills into details). */
  onDeepDiveReason?: (cat: BdCategoryBlock, reason: BdReasonItem) => void;
  /** Click the expand icon in the section header to open this block in a large modal. */
  onExpand?: () => void;
}

function accentVar(accent: NonNullable<Props['accent']>): string {
  switch (accent) {
    case 'dsat':    return 'var(--color-dsat)';
    case 'csat':    return 'var(--color-csat)';
    case 'neutral': return 'var(--color-neutral-tag)';
    default:        return 'var(--color-lime)';
  }
}

export default function BdCategoryBlocks({
  title, titleExtra, blocks, accent = 'lime', accentColor: accentOverride,
  emptyLabel = 'No data available',
  showTrend = true, compact = false,
  onDeepDiveCategory, onDeepDiveReason, onExpand,
}: Props) {
  const accentColor = accentOverride ?? accentVar(accent);
  const colCount = Math.max(1, Math.min(6, blocks.length || 3));
  const gridStyle: React.CSSProperties = compact
    ? { gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }
    : { gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' };

  return (
    <section
      className={`bg-themed-card border border-themed rounded-2xl ${
        compact ? 'p-3 h-full flex flex-col overflow-hidden min-h-0' : 'p-5'
      }`}
    >
      <div className={`flex items-center gap-2 ${compact ? 'mb-2' : 'mb-4'}`}>
        <div className={`w-1 ${compact ? 'h-4' : 'h-5'} rounded-full`} style={{ backgroundColor: accentColor }} />
        <h3 className="text-sm font-bold text-themed uppercase tracking-wider">{title}</h3>
        {titleExtra && <div className="ml-auto">{titleExtra}</div>}
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            title="Open full block"
            aria-label="Open full block"
            data-html2canvas-ignore="true"
            className={`${titleExtra ? '' : 'ml-auto'} p-1 rounded-md text-themed-muted hover:text-themed hover:bg-themed-surface transition`}
          >
            <Maximize2 size={12} />
          </button>
        )}
      </div>

      {blocks.length === 0 ? (
        <p className="text-xs text-themed-muted">{emptyLabel}</p>
      ) : (
        <div
          className={`grid gap-2 ${compact ? 'flex-1 min-h-0 overflow-hidden' : ''}`}
          style={gridStyle}
        >
          {blocks.map((b, i) => (
            <div
              key={b.category}
              className={`bg-themed-surface border border-themed rounded-xl ${compact ? 'p-2.5' : 'p-4'} flex flex-col gap-1.5 min-w-0 group relative`}
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0 flex items-center gap-1.5 flex-1">
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                    style={{
                      backgroundColor: `${accentColor}20`,
                      color: accentColor,
                    }}
                  >
                    {i + 1}
                  </span>
                  <h4
                    className="text-xs font-semibold text-themed leading-tight min-w-0 break-words"
                    style={{
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                    title={b.category}
                  >
                    {b.category}
                  </h4>
                </div>
                <div className="flex items-start gap-1 shrink-0">
                  <div className="text-right">
                    <div className={`${compact ? 'text-sm' : 'text-lg'} font-bold text-themed leading-tight`}>
                      {formatPct(b.pct)}
                    </div>
                    <div className="text-[10px] text-themed-muted">
                      {b.count.toLocaleString()}
                    </div>
                  </div>
                  {onDeepDiveCategory && (
                    <button
                      type="button"
                      onClick={() => onDeepDiveCategory(b)}
                      data-html2canvas-ignore="true"
                      title={`Deep dive — ${b.category} (reasons breakdown)`}
                      className="opacity-0 group-hover:opacity-100 transition p-1 rounded hover:bg-themed-card text-themed-muted hover:text-themed"
                    >
                      <Maximize2 size={10} />
                    </button>
                  )}
                </div>
              </div>

              {showTrend && b.trend && b.trend.length > 1 && (
                <div className="w-full">
                  <Sparkline
                    values={b.trend}
                    color={accentColor}
                    width={260}
                    height={compact ? 30 : 36}
                    stretch
                    showLabels
                    maxLabels={compact ? 5 : 7}
                    formatValue={(v) => `${v.toFixed(1)}%`}
                    title={`${b.category} share trend`}
                  />
                </div>
              )}

              <div className="flex flex-col gap-1 pt-0.5 border-t border-themed">
                {b.topReasons.length === 0 && (
                  <span className="text-xs text-themed-muted italic">No reasons</span>
                )}
                {b.topReasons.map((r, ri) => (
                  <div key={r.label} className="flex items-center gap-1.5 min-w-0 group/reason">
                    <span className="text-[10px] text-themed-muted w-3 shrink-0">{ri + 1}.</span>
                    <span className="text-[11px] text-themed flex-1 truncate min-w-0" title={r.label}>
                      {r.label}
                    </span>
                    {showTrend && r.trend && r.trend.length > 1 && (
                      <Sparkline
                        values={r.trend}
                        color={accentColor}
                        width={compact ? 32 : 40}
                        height={12}
                        fill={false}
                        highlightLast={false}
                        title={`${r.label} share trend`}
                      />
                    )}
                    <span
                      className="text-[11px] font-semibold w-11 text-right shrink-0 whitespace-nowrap"
                      style={{ color: accentColor }}
                    >
                      {formatPct(r.pct)}
                    </span>
                    {onDeepDiveReason && (
                      <button
                        type="button"
                        onClick={() => onDeepDiveReason(b, r)}
                        data-html2canvas-ignore="true"
                        title={`Deep dive — ${r.label} (details breakdown)`}
                        className="opacity-0 group-hover/reason:opacity-100 transition p-0.5 rounded hover:bg-themed-card text-themed-muted hover:text-themed shrink-0"
                      >
                        <Maximize2 size={9} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
