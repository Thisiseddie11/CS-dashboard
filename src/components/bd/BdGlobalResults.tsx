import { ArrowUp, ArrowDown, Minus, Maximize2 } from 'lucide-react';
import type { BdDrillItem, BdKpis, BdKpiSeries } from '../../types';
import { delta } from '../../utils/bdMetrics';
import { formatNumber, formatPct, formatDuration } from '../../utils/formatters';
import Sparkline from './Sparkline';

/**
 * Optional drill-down payload rendered beneath the main chart in the deep-dive
 * modal — e.g. when opening a contact category, we pass its child reasons;
 * when opening a contact reason, we pass its child reason-details.
 */
export interface DeepDiveBreakdown {
  title: string;       // section heading, e.g. "Reasons in this category"
  subtitle?: string;   // e.g. "Top 10 · share of this category's volume"
  items: BdDrillItem[];
  color: string;       // accent color for bars / sparklines
  /** Used only for display in subtitles. */
  levelLabel?: string; // e.g. "reason" / "detail"
}

export interface DeepDiveRequest {
  title: string;
  subtitle?: string;
  values: (number | null)[];
  color: string;
  goodDirection?: 'up' | 'down' | 'neutral';
  format: (v: number) => string;
  /** If present, the deep-dive modal will render a drill-down section below
   *  the chart with these items. */
  breakdown?: DeepDiveBreakdown;
}

interface Props {
  current: BdKpis;
  previous: BdKpis | null;
  series: BdKpiSeries;
  previousLabel: string;
  showTrend?: boolean;
  compact?: boolean;
  title?: string;
  accentColor?: string;
  onDeepDive?: (req: DeepDiveRequest) => void;
  /** Click the expand icon in the section header to open this block in a large modal. */
  onExpand?: () => void;
}

type Fmt = 'number' | 'pct' | 'duration';

interface Row {
  label: string;
  value: number | null;
  prev: number | null;
  fmt: Fmt;
  goodDirection: 'up' | 'down' | 'neutral';
  trend: (number | null)[];
}

function fmtVal(v: number | null, fmt: Fmt): string {
  if (v == null) return '—';
  if (fmt === 'duration') return formatDuration(v);
  if (fmt === 'pct') return formatPct(v);
  return formatNumber(v);
}

function directionColor(row: Row, isUp: boolean): string {
  if (row.goodDirection === 'neutral') return 'var(--text-muted)';
  const isGood = (isUp && row.goodDirection === 'up') || (!isUp && row.goodDirection === 'down');
  return isGood ? 'var(--color-csat)' : 'var(--color-dsat)';
}

function sparkColor(row: Row): string {
  if (row.trend.length < 2) return 'var(--color-lime)';
  const valid = row.trend.filter((v): v is number => v != null);
  if (valid.length < 2) return 'var(--color-lime)';
  const first = valid[0];
  const last = valid[valid.length - 1];
  if (Math.abs(last - first) < 1e-9) return 'var(--text-muted)';
  const isUp = last > first;
  return directionColor(row, isUp);
}

function DeltaBadge({
  row, previousLabel, compact = false,
}: { row: Row; previousLabel: string; compact?: boolean }) {
  const d = delta(row.value, row.prev);
  if (d.abs == null || row.prev == null) {
    return (
      <span className="text-[10px] text-themed-muted shrink-0 whitespace-nowrap">
        {compact ? '—' : `no prev ${previousLabel}`}
      </span>
    );
  }
  if (Math.abs(d.abs) < 1e-9) {
    return (
      <span className="text-[10px] text-themed-muted flex items-center gap-0.5 shrink-0">
        <Minus size={10} /> 0
      </span>
    );
  }
  const isUp = d.abs > 0;
  const color = directionColor(row, isUp);

  const absText =
    row.fmt === 'duration'
      ? formatDuration(Math.abs(d.abs))
      : row.fmt === 'pct'
        ? `${Math.abs(d.abs).toFixed(1)}pp`
        : formatNumber(Math.abs(d.abs));
  const pctText = d.pct != null ? `${d.pct > 0 ? '+' : ''}${d.pct.toFixed(1)}%` : '';

  return (
    <span
      className={`${compact ? 'text-[10px]' : 'text-[11px]'} font-semibold flex items-center gap-0.5 shrink-0 whitespace-nowrap`}
      style={{ color }}
      title={`vs previous ${previousLabel}${pctText ? ` — ${pctText}` : ''}`}
    >
      {isUp ? <ArrowUp size={10} /> : <ArrowDown size={10} />}
      {absText}
      {!compact && pctText && <span className="opacity-70">({pctText})</span>}
    </span>
  );
}

export default function BdGlobalResults({
  current, previous, series, previousLabel,
  showTrend = true, compact = false,
  title = 'Global Results',
  accentColor,
  onDeepDive,
  onExpand,
}: Props) {
  const rows: Row[] = [
    { label: 'Volume Total',     value: current.totalVolume,      prev: previous?.totalVolume ?? null,       fmt: 'number',   goodDirection: 'neutral', trend: series.totalVolume },
    { label: 'Automation Rate',  value: current.automationRatePct,prev: previous?.automationRatePct ?? null, fmt: 'pct',      goodDirection: 'up',      trend: series.automationRatePct },
    { label: 'Service Level',    value: current.serviceLevelPct,  prev: previous?.serviceLevelPct ?? null,   fmt: 'pct',      goodDirection: 'up',      trend: series.serviceLevelPct },
    { label: 'Avg Waiting Time', value: current.avgAwt,           prev: previous?.avgAwt ?? null,            fmt: 'duration', goodDirection: 'down',    trend: series.avgAwt },
    { label: 'Avg Handle Time',  value: current.avgAht,           prev: previous?.avgAht ?? null,            fmt: 'duration', goodDirection: 'down',    trend: series.avgAht },
    { label: 'CSAT',             value: current.csatPct,          prev: previous?.csatPct ?? null,           fmt: 'pct',      goodDirection: 'up',      trend: series.csatPct },
    { label: 'DSAT',             value: current.dsatPct,          prev: previous?.dsatPct ?? null,           fmt: 'pct',      goodDirection: 'down',    trend: series.dsatPct },
    { label: 'CSAT Human In',    value: current.csatHumanInPct,   prev: previous?.csatHumanInPct ?? null,    fmt: 'pct',      goodDirection: 'up',      trend: series.csatHumanInPct },
  ];

  const gridStyle: React.CSSProperties = compact
    ? { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }
    : { gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' };

  return (
    <section
      className={`bg-themed-card border border-themed rounded-2xl ${
        compact ? 'p-3 h-full flex flex-col overflow-hidden min-h-0' : 'p-5'
      }`}
    >
      <SectionHeader title={title} compact={compact} accentColor={accentColor} onExpand={onExpand} />
      <div
        className={`grid gap-2 ${compact ? 'flex-1 min-h-0 overflow-hidden' : ''}`}
        style={gridStyle}
      >
        {rows.map(row => (
          <div
            key={row.label}
            className={`bg-themed-surface border border-themed rounded-xl ${compact ? 'p-2' : 'p-3'} flex flex-col gap-1 min-w-0 relative group`}
          >
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider truncate flex-1">
                {row.label}
              </span>
              {onDeepDive && (
                <button
                  type="button"
                  onClick={() =>
                    onDeepDive({
                      title: row.label,
                      subtitle: 'Global KPI · trend analysis',
                      values: row.trend,
                      color: sparkColor(row),
                      goodDirection: row.goodDirection,
                      format: (v) => fmtVal(v, row.fmt),
                    })
                  }
                  data-html2canvas-ignore="true"
                  title={`Deep dive — ${row.label}`}
                  className="opacity-0 group-hover:opacity-100 transition p-1 rounded hover:bg-themed-card text-themed-muted hover:text-themed shrink-0"
                >
                  <Maximize2 size={10} />
                </button>
              )}
            </div>
            <div className="flex items-baseline justify-between gap-2 min-w-0">
              <span className={`${compact ? 'text-xl' : 'text-2xl'} font-bold text-themed leading-tight truncate`}>
                {fmtVal(row.value, row.fmt)}
              </span>
              <DeltaBadge row={row} previousLabel={previousLabel} compact={compact} />
            </div>
            {showTrend && (
              <div className="w-full">
                <Sparkline
                  values={row.trend}
                  color={sparkColor(row)}
                  width={260}
                  height={compact ? 34 : 40}
                  stretch
                  showLabels
                  maxLabels={compact ? 5 : 7}
                  formatValue={(v) => sparkLabel(v, row.fmt)}
                  title={`${row.label} trend`}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function sparkLabel(v: number, fmt: Fmt): string {
  if (fmt === 'duration') {
    const sec = Math.max(0, Math.round(v));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}m` : `${s}s`;
  }
  if (fmt === 'pct') return `${v.toFixed(1)}%`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return Math.round(v).toString();
}

function SectionHeader({
  title, compact, accentColor, onExpand,
}: {
  title: string; compact: boolean; accentColor?: string; onExpand?: () => void;
}) {
  return (
    <div className={`flex items-center gap-2 ${compact ? 'mb-2' : 'mb-4'}`}>
      <div
        className={`w-1 ${compact ? 'h-4' : 'h-5'} rounded-full`}
        style={{ backgroundColor: accentColor ?? 'var(--color-lime)' }}
      />
      <h3 className="text-sm font-bold text-themed uppercase tracking-wider">{title}</h3>
      {onExpand && (
        <button
          type="button"
          onClick={onExpand}
          title="Open full block"
          aria-label="Open full block"
          data-html2canvas-ignore="true"
          className="ml-auto p-1 rounded-md text-themed-muted hover:text-themed hover:bg-themed-surface transition"
        >
          <Maximize2 size={12} />
        </button>
      )}
    </div>
  );
}
