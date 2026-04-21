import { useMemo } from 'react';
import {
  ArrowUp, ArrowDown, Minus, TrendingUp, TrendingDown, Activity,
  Maximize2, Minimize2, Info, Layers,
} from 'lucide-react';
import type { BdDrillItem } from '../../types';
import Sparkline from './Sparkline';
import { formatPct } from '../../utils/formatters';

export type TrendDirection = 'up' | 'down' | 'flat' | 'volatile';

export interface DeepDiveProps {
  title: string;
  subtitle?: string;
  /** Same length as labels. Use null for missing points. */
  values: (number | null)[];
  /** Period short labels (e.g. "W14" / "Apr"). Same length as values. */
  labels: string[];
  /** Period long labels (used in the detail table). Same length as values. */
  longLabels?: string[];
  color: string;
  /** What "up" means for this metric. Used to color the delta in stats. */
  goodDirection?: 'up' | 'down' | 'neutral';
  format: (v: number) => string;
  /** Index of the "current" point (the one sparklines highlight). Defaults to last. */
  highlightIdx?: number;
  /** Optional context line shown below the title ("Filters: Algeria · Ride · Bot"). */
  contextLine?: string;
  /** Optional drill-down breakdown section (children of the opened entity). */
  breakdown?: {
    title: string;
    subtitle?: string;
    items: BdDrillItem[];
    color: string;
    levelLabel?: string;
  };
}

function directionColor(
  good: DeepDiveProps['goodDirection'],
  dir: 'up' | 'down' | 'flat',
): string {
  if (dir === 'flat') return 'var(--text-muted)';
  if (good === 'neutral') return 'var(--text-muted)';
  const isGood = (dir === 'up' && good === 'up') || (dir === 'down' && good === 'down');
  return isGood ? 'var(--color-csat)' : 'var(--color-dsat)';
}

function trendDirection(values: number[]): TrendDirection {
  if (values.length < 2) return 'flat';
  const first = values[0];
  const last = values[values.length - 1];
  const spread = Math.max(...values) - Math.min(...values);
  const magnitude = Math.abs(last - first);
  if (spread < 1e-9) return 'flat';
  // Oscillation check: count sign changes in first-differences.
  let signChanges = 0;
  for (let i = 2; i < values.length; i++) {
    const a = Math.sign(values[i] - values[i - 1]);
    const b = Math.sign(values[i - 1] - values[i - 2]);
    if (a !== 0 && b !== 0 && a !== b) signChanges++;
  }
  if (signChanges >= Math.max(2, Math.floor(values.length / 3))) return 'volatile';
  if (magnitude < spread * 0.2) return 'flat';
  return last > first ? 'up' : 'down';
}

export default function BdDeepDive(props: DeepDiveProps) {
  const {
    title, subtitle, values, labels, longLabels, color,
    goodDirection = 'neutral', format,
    highlightIdx, contextLine, breakdown,
  } = props;

  const stats = useMemo(() => {
    const clean: { v: number; i: number }[] = [];
    values.forEach((v, i) => {
      if (v != null && !Number.isNaN(v)) clean.push({ v, i });
    });
    if (clean.length === 0) {
      return null;
    }
    const last = clean[clean.length - 1];
    const prev = clean.length > 1 ? clean[clean.length - 2] : null;
    let maxPt = clean[0];
    let minPt = clean[0];
    let sum = 0;
    for (const p of clean) {
      if (p.v > maxPt.v) maxPt = p;
      if (p.v < minPt.v) minPt = p;
      sum += p.v;
    }
    const avg = sum / clean.length;
    const dir = trendDirection(clean.map((p) => p.v));
    return { clean, last, prev, maxPt, minPt, avg, dir };
  }, [values]);

  const focusIdx = highlightIdx ?? values.length - 1;

  const insights = useMemo(() => {
    if (!stats) return [] as { text: string; tone: 'good' | 'bad' | 'info' }[];
    const out: { text: string; tone: 'good' | 'bad' | 'info' }[] = [];
    const { last, prev, maxPt, minPt, avg, dir, clean } = stats;

    if (prev) {
      const absDelta = last.v - prev.v;
      if (Math.abs(absDelta) > 1e-9) {
        const isUp = absDelta > 0;
        const isGood =
          goodDirection === 'neutral'
            ? null
            : (isUp && goodDirection === 'up') || (!isUp && goodDirection === 'down');
        const pct = prev.v !== 0 ? (absDelta / Math.abs(prev.v)) * 100 : null;
        const pctTxt = pct != null ? ` (${pct > 0 ? '+' : ''}${pct.toFixed(1)}%)` : '';
        out.push({
          text: `${isUp ? 'Up' : 'Down'} ${format(Math.abs(absDelta))}${pctTxt} vs previous period.`,
          tone: isGood === null ? 'info' : isGood ? 'good' : 'bad',
        });
      } else {
        out.push({ text: 'Unchanged vs previous period.', tone: 'info' });
      }
    }

    if (last.i === maxPt.i && clean.length > 1) {
      out.push({
        text: `Highest value in the last ${clean.length} periods.`,
        tone: goodDirection === 'down' ? 'bad' : goodDirection === 'up' ? 'good' : 'info',
      });
    } else if (last.i === minPt.i && clean.length > 1) {
      out.push({
        text: `Lowest value in the last ${clean.length} periods.`,
        tone: goodDirection === 'up' ? 'bad' : goodDirection === 'down' ? 'good' : 'info',
      });
    } else if (clean.length > 1) {
      const vsMax = ((last.v - maxPt.v) / (Math.abs(maxPt.v) || 1)) * 100;
      const vsAvg = ((last.v - avg) / (Math.abs(avg) || 1)) * 100;
      if (Math.abs(vsAvg) > 2) {
        out.push({
          text: `${vsAvg > 0 ? 'Above' : 'Below'} the ${clean.length}-period average by ${Math.abs(vsAvg).toFixed(1)}% (peak ${format(maxPt.v)}, ${vsMax <= 0 ? `${Math.abs(vsMax).toFixed(1)}% below peak` : 'above prior peak'}).`,
          tone: 'info',
        });
      }
    }

    if (dir === 'up') out.push({ text: 'Overall trend: rising across the window.', tone: goodDirection === 'up' ? 'good' : goodDirection === 'down' ? 'bad' : 'info' });
    else if (dir === 'down') out.push({ text: 'Overall trend: falling across the window.', tone: goodDirection === 'down' ? 'good' : goodDirection === 'up' ? 'bad' : 'info' });
    else if (dir === 'volatile') out.push({ text: 'Overall trend: volatile — significant ups and downs.', tone: 'info' });
    else out.push({ text: 'Overall trend: stable — little change across the window.', tone: 'info' });

    return out;
  }, [stats, format, goodDirection]);

  return (
    <div className="p-5 flex flex-col gap-4">
      <header className="pr-10">
        <h2 id="deep-dive-title" className="text-lg font-bold text-themed">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-themed-muted mt-0.5">{subtitle}</p>
        )}
        {contextLine && (
          <p className="text-[11px] text-themed-muted mt-0.5 flex items-center gap-1">
            <Info size={11} /> {contextLine}
          </p>
        )}
      </header>

      {stats ? (
        <>
          <StatRow stats={stats} color={color} goodDirection={goodDirection} format={format} labels={labels} />

          <div className="bg-themed-surface border border-themed rounded-xl p-4">
            <BigLineChart
              values={values}
              labels={labels}
              color={color}
              format={format}
              highlightIdx={focusIdx}
              maxIdx={stats.maxPt.i}
              minIdx={stats.minPt.i}
              avg={stats.avg}
            />
          </div>

          <InsightsList items={insights} />

          {breakdown && <BreakdownSection breakdown={breakdown} />}

          <PeriodTable
            values={values}
            labels={longLabels ?? labels}
            format={format}
            color={color}
            goodDirection={goodDirection}
            highlightIdx={focusIdx}
          />
        </>
      ) : (
        <p className="text-sm text-themed-muted">No values available for this series.</p>
      )}
    </div>
  );
}

/* ---------- subcomponents ---------- */

interface StatShape {
  clean: { v: number; i: number }[];
  last: { v: number; i: number };
  prev: { v: number; i: number } | null;
  maxPt: { v: number; i: number };
  minPt: { v: number; i: number };
  avg: number;
  dir: TrendDirection;
}

function StatRow({
  stats, color, goodDirection, format, labels,
}: {
  stats: StatShape;
  color: string;
  goodDirection: DeepDiveProps['goodDirection'];
  format: DeepDiveProps['format'];
  labels: string[];
}) {
  const { last, prev, maxPt, minPt, avg } = stats;
  const deltaAbs = prev ? last.v - prev.v : null;
  const deltaPct = prev && prev.v !== 0 ? ((last.v - prev.v) / Math.abs(prev.v)) * 100 : null;
  const dir: 'up' | 'down' | 'flat' =
    deltaAbs == null ? 'flat' : Math.abs(deltaAbs) < 1e-9 ? 'flat' : deltaAbs > 0 ? 'up' : 'down';
  const deltaColor = directionColor(goodDirection, dir);

  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
      <StatCard
        label="Current"
        value={format(last.v)}
        hint={labels[last.i]}
        color={color}
      />
      <StatCard
        label="Change vs previous"
        value={
          deltaAbs == null ? '—' :
            dir === 'flat' ? '0' :
              format(Math.abs(deltaAbs))
        }
        sideColor={deltaColor}
        hint={
          deltaPct == null ? undefined :
            `${deltaPct > 0 ? '+' : ''}${deltaPct.toFixed(1)}%`
        }
        icon={
          dir === 'up' ? <ArrowUp size={13} /> :
            dir === 'down' ? <ArrowDown size={13} /> :
              <Minus size={13} />
        }
      />
      <StatCard
        label="Average"
        value={format(avg)}
        hint={`${stats.clean.length} periods`}
        icon={<Activity size={13} />}
      />
      <StatCard
        label="Peak"
        value={format(maxPt.v)}
        hint={labels[maxPt.i]}
        icon={<TrendingUp size={13} />}
      />
      <StatCard
        label="Low"
        value={format(minPt.v)}
        hint={labels[minPt.i]}
        icon={<TrendingDown size={13} />}
      />
    </div>
  );
}

function StatCard({
  label, value, hint, icon, color, sideColor,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
  color?: string;
  sideColor?: string;
}) {
  return (
    <div
      className="bg-themed-surface border border-themed rounded-xl p-3 flex flex-col gap-0.5"
      style={color ? { borderLeftColor: color, borderLeftWidth: 3 } : undefined}
    >
      <span className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider">
        {label}
      </span>
      <span
        className="text-xl font-bold text-themed leading-tight flex items-center gap-1.5"
        style={sideColor ? { color: sideColor } : undefined}
      >
        {icon}
        {value}
      </span>
      {hint && <span className="text-[11px] text-themed-muted truncate">{hint}</span>}
    </div>
  );
}

function InsightsList({
  items,
}: {
  items: { text: string; tone: 'good' | 'bad' | 'info' }[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="bg-themed-surface border border-themed rounded-xl p-4">
      <p className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider mb-2">
        Auto insights
      </p>
      <ul className="flex flex-col gap-1.5">
        {items.map((it, i) => (
          <li
            key={i}
            className="text-xs text-themed flex items-start gap-2"
          >
            <span
              className="mt-1 w-1.5 h-1.5 rounded-full shrink-0"
              style={{
                backgroundColor:
                  it.tone === 'good' ? 'var(--color-csat)' :
                    it.tone === 'bad' ? 'var(--color-dsat)' :
                      'var(--text-muted)',
              }}
            />
            <span>{it.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PeriodTable({
  values, labels, format, color, goodDirection, highlightIdx,
}: {
  values: (number | null)[];
  labels: string[];
  format: DeepDiveProps['format'];
  color: string;
  goodDirection: DeepDiveProps['goodDirection'];
  highlightIdx: number;
}) {
  return (
    <div className="bg-themed-surface border border-themed rounded-xl overflow-hidden">
      <table className="w-full text-xs">
        <thead className="bg-themed-card">
          <tr className="text-[10px] uppercase tracking-wider text-themed-muted">
            <th className="text-left px-3 py-2 font-semibold">Period</th>
            <th className="text-right px-3 py-2 font-semibold">Value</th>
            <th className="text-right px-3 py-2 font-semibold">Δ abs</th>
            <th className="text-right px-3 py-2 font-semibold">Δ %</th>
          </tr>
        </thead>
        <tbody>
          {values.map((v, i) => {
            const prev = i > 0 ? values[i - 1] : null;
            const absD = v != null && prev != null ? v - prev : null;
            const pctD = absD != null && prev !== 0 && prev != null
              ? (absD / Math.abs(prev)) * 100 : null;
            const dir: 'up' | 'down' | 'flat' =
              absD == null ? 'flat'
                : Math.abs(absD) < 1e-9 ? 'flat'
                  : absD > 0 ? 'up' : 'down';
            const deltaColor = directionColor(goodDirection, dir);
            const isFocus = i === highlightIdx;
            return (
              <tr
                key={`${labels[i]}-${i}`}
                className={`border-t border-themed ${isFocus ? 'bg-themed-card' : ''}`}
              >
                <td className="px-3 py-2 text-themed flex items-center gap-2">
                  {isFocus && (
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                  )}
                  <span className={isFocus ? 'font-semibold' : ''}>{labels[i]}</span>
                </td>
                <td className="px-3 py-2 text-right text-themed font-mono">
                  {v == null ? '—' : format(v)}
                </td>
                <td className="px-3 py-2 text-right font-mono" style={{ color: absD == null ? undefined : deltaColor }}>
                  {absD == null ? '—' : dir === 'flat' ? '0' : `${absD > 0 ? '+' : '−'}${format(Math.abs(absD))}`}
                </td>
                <td className="px-3 py-2 text-right font-mono" style={{ color: absD == null ? undefined : deltaColor }}>
                  {pctD == null ? '—' : `${pctD > 0 ? '+' : ''}${pctD.toFixed(1)}%`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- BreakdownSection (drill-down) ---------- */

function BreakdownSection({
  breakdown,
}: {
  breakdown: NonNullable<DeepDiveProps['breakdown']>;
}) {
  const { title, subtitle, items, color, levelLabel } = breakdown;

  if (items.length === 0) {
    return (
      <div className="bg-themed-surface border border-themed rounded-xl p-4">
        <div className="flex items-center gap-2 mb-1">
          <Layers size={13} className="text-themed-muted" />
          <p className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider">
            {title}
          </p>
        </div>
        <p className="text-xs text-themed-muted">
          No {levelLabel ?? 'sub-items'} available in this scope.
        </p>
      </div>
    );
  }

  const maxPct = items.reduce((m, it) => (it.pct > m ? it.pct : m), 0) || 1;
  const totalShown = items.reduce((s, it) => s + it.count, 0);

  return (
    <div className="bg-themed-surface border border-themed rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Layers size={13} className="text-themed-muted" />
        <div className="flex-1">
          <p className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider">
            {title}
          </p>
          {subtitle && (
            <p className="text-[11px] text-themed-muted mt-0.5">{subtitle}</p>
          )}
        </div>
        <span className="text-[11px] text-themed-muted">
          {items.length} {levelLabel ? `${levelLabel}${items.length === 1 ? '' : 's'}` : 'items'} · {totalShown.toLocaleString()} records
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        {items.map((it, i) => {
          const barPct = (it.pct / maxPct) * 100;
          const hasTrend = Array.isArray(it.trend) && it.trend.length > 1;
          return (
            <div key={`${it.label}-${i}`} className="flex items-center gap-2 min-w-0">
              <span
                className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                style={{ backgroundColor: `${color}20`, color }}
              >
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2 min-w-0">
                  <span
                    className="text-xs font-medium text-themed truncate min-w-0"
                    title={it.label}
                  >
                    {it.label}
                  </span>
                  <span className="text-[11px] text-themed-muted whitespace-nowrap shrink-0">
                    {it.count.toLocaleString()}
                  </span>
                </div>
                <div
                  className="relative h-1.5 rounded-full mt-1 overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-card)' }}
                >
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${barPct}%`, backgroundColor: color }}
                  />
                </div>
              </div>
              {hasTrend && (
                <div className="shrink-0">
                  <Sparkline
                    values={it.trend}
                    color={color}
                    width={80}
                    height={22}
                    fill={false}
                    highlightLast
                    title={`${it.label} · trend`}
                  />
                </div>
              )}
              <span
                className="text-xs font-semibold w-14 text-right shrink-0 whitespace-nowrap"
                style={{ color }}
              >
                {formatPct(it.pct)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- BigLineChart ---------- */

function BigLineChart({
  values, labels, color, format, highlightIdx, maxIdx, minIdx, avg,
}: {
  values: (number | null)[];
  labels: string[];
  color: string;
  format: DeepDiveProps['format'];
  highlightIdx: number;
  maxIdx: number;
  minIdx: number;
  avg: number;
}) {
  const clean: { v: number; i: number }[] = [];
  values.forEach((v, i) => {
    if (v != null && !Number.isNaN(v)) clean.push({ v, i });
  });
  if (clean.length < 2) {
    return (
      <p className="text-xs text-themed-muted text-center py-8">
        Not enough data points for a chart (need at least 2).
      </p>
    );
  }

  const W = 880;
  const H = 280;
  const padL = 56;
  const padR = 16;
  const padT = 20;
  const padB = 40;

  const min = Math.min(...clean.map((p) => p.v));
  const max = Math.max(...clean.map((p) => p.v));
  const rangeRaw = max - min;
  // Pad 10% so the line doesn't hug the edges.
  const pad = rangeRaw * 0.1 || Math.abs(max) * 0.1 || 1;
  const yMin = min - pad;
  const yMax = max + pad;
  const yRange = yMax - yMin || 1;

  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const N = values.length;
  const step = N > 1 ? chartW / (N - 1) : chartW;

  const xFor = (i: number) => padL + i * step;
  const yFor = (v: number) => padT + chartH - ((v - yMin) / yRange) * chartH;

  const linePts = clean.map((p) => ({ x: xFor(p.i), y: yFor(p.v), v: p.v, i: p.i }));
  const linePath = linePts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${linePts[linePts.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L${linePts[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`;

  // Y axis gridlines at yMin, (yMin+yMax)/2, yMax and avg
  const gridYs = [yMin, (yMin + yMax) / 2, yMax];

  // X axis: show up to 12 evenly spaced labels
  const xStride = Math.max(1, Math.ceil(N / 12));

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Trend chart"
    >
      {/* gridlines */}
      {gridYs.map((g) => {
        const y = yFor(g);
        return (
          <g key={`g-${g.toFixed(3)}`}>
            <line
              x1={padL} x2={W - padR} y1={y} y2={y}
              stroke="var(--border-color)" strokeDasharray="2 3" strokeWidth={1}
            />
            <text
              x={padL - 6} y={y + 3}
              fontSize={10} textAnchor="end"
              fill="var(--text-muted)"
            >
              {format(g)}
            </text>
          </g>
        );
      })}

      {/* avg line */}
      {(() => {
        const y = yFor(avg);
        return (
          <g>
            <line
              x1={padL} x2={W - padR} y1={y} y2={y}
              stroke="var(--text-muted)" strokeDasharray="4 4" strokeWidth={1} opacity={0.6}
            />
            <text
              x={W - padR} y={y - 3}
              fontSize={10} textAnchor="end"
              fill="var(--text-muted)"
            >
              avg {format(avg)}
            </text>
          </g>
        );
      })()}

      {/* area + line */}
      <path d={areaPath} fill={color} opacity={0.1} />
      <path d={linePath} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />

      {/* points + labels */}
      {linePts.map((p) => {
        const isFocus = p.i === highlightIdx;
        const isMax = p.i === maxIdx;
        const isMin = p.i === minIdx;
        const r = isFocus ? 4.5 : (isMax || isMin) ? 3.5 : 2.5;
        const dotFill = isFocus ? color : isMax || isMin ? color : 'var(--bg-surface)';
        return (
          <g key={`pt-${p.i}`}>
            <circle
              cx={p.x} cy={p.y} r={r}
              fill={dotFill}
              stroke={color} strokeWidth={isFocus ? 2 : 1.2}
            />
            <text
              x={p.x} y={p.y - 9}
              fontSize={10}
              fontWeight={isFocus || isMax || isMin ? 700 : 500}
              textAnchor="middle"
              fill={isFocus ? color : 'var(--text-primary)'}
            >
              {format(p.v)}
            </text>
            {isMax && (
              <g transform={`translate(${p.x - 7} ${p.y - 26})`}>
                <Maximize2 size={9} color={color} />
              </g>
            )}
            {isMin && (
              <g transform={`translate(${p.x - 7} ${p.y + 18})`}>
                <Minimize2 size={9} color={color} />
              </g>
            )}
          </g>
        );
      })}

      {/* X labels */}
      {labels.map((l, i) => {
        if (i % xStride !== 0 && i !== labels.length - 1) return null;
        return (
          <text
            key={`x-${i}`}
            x={xFor(i)} y={H - padB + 16}
            fontSize={10} textAnchor="middle"
            fill="var(--text-muted)"
          >
            {l}
          </text>
        );
      })}

      {/* axis lines */}
      <line
        x1={padL} x2={padL} y1={padT} y2={padT + chartH}
        stroke="var(--border-color)" strokeWidth={1}
      />
      <line
        x1={padL} x2={W - padR} y1={padT + chartH} y2={padT + chartH}
        stroke="var(--border-color)" strokeWidth={1}
      />
    </svg>
  );
}
