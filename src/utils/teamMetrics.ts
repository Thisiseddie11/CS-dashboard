import {
  format,
  startOfDay,
  startOfHour,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import type { AgentStats, NormalizedRow } from '../types';

/**
 * Aggregate KPIs scoped to the human / agent population only.
 * Used by the Team Performance page so numbers are not diluted by bot cases.
 */
export interface TeamKpis {
  agentCount: number;
  totalVolume: number;
  csatPct: number;
  dsatPct: number;
  neutralPct: number;
  avgAsa: number | null;
  avgAwt: number | null;
  avgArt: number | null;
  avgAht: number | null;
  avgAhtOperator: number | null;
  avgAhtStrike: number | null;
  serviceLevelPct: number;
  closedRate: number;
  totalDsat: number;
  totalCsat: number;
}

function avg(values: (number | null)[]): number | null {
  const valid = values.filter((v): v is number => v != null);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function pct(count: number, total: number): number {
  if (total === 0) return 0;
  return (count / total) * 100;
}

export function computeTeamKpis(data: NormalizedRow[]): TeamKpis {
  const rows = data.filter((r) => r.isHuman && r.operator !== '');
  const agents = new Set(rows.map((r) => r.operator));

  const sentimentRows = rows.filter(
    (r) => r.sentiment === 'CSAT' || r.sentiment === 'DSAT' || r.sentiment === 'Neutral',
  );
  const csat = sentimentRows.filter((r) => r.sentiment === 'CSAT').length;
  const dsat = sentimentRows.filter((r) => r.sentiment === 'DSAT').length;
  const neutral = sentimentRows.filter((r) => r.sentiment === 'Neutral').length;

  const slRows = rows.filter((r) => r.serviceLevel === 'In SL' || r.serviceLevel === 'Out of SL');
  const inSl = slRows.filter((r) => r.serviceLevel === 'In SL').length;
  const closed = rows.filter((r) => r.status.toLowerCase().includes('closed')).length;

  return {
    agentCount: agents.size,
    totalVolume: rows.length,
    csatPct: pct(csat, sentimentRows.length),
    dsatPct: pct(dsat, sentimentRows.length),
    neutralPct: pct(neutral, sentimentRows.length),
    avgAsa: avg(rows.map((r) => r.speedOfAnswer)),
    avgAwt: avg(rows.map((r) => r.waitingTime)),
    avgArt: avg(rows.map((r) => r.replyTime)),
    avgAht: avg(rows.map((r) => r.handleTime)),
    avgAhtOperator: avg(rows.map((r) => r.handleTimeByOperator)),
    avgAhtStrike: avg(rows.map((r) => r.handleTimeByStrike)),
    serviceLevelPct: pct(inSl, slRows.length),
    closedRate: pct(closed, rows.length),
    totalDsat: dsat,
    totalCsat: csat,
  };
}

export interface TeamBreakdownRow {
  label: string;
  count: number;
  pct: number;
}

/**
 * Compute top N values of a given field among DSAT rows written by human agents.
 * Used for the "team DSAT drivers" chart (categories / reasons / details).
 */
export function computeTeamDsatBreakdown(
  data: NormalizedRow[],
  field: 'contactCategory' | 'contactReason' | 'reasonDetails',
  opts: { category?: string; reason?: string; limit?: number } = {},
): TeamBreakdownRow[] {
  const { category, reason, limit = 10 } = opts;
  let rows = data.filter((r) => r.isHuman && r.operator !== '' && r.sentiment === 'DSAT');
  if (category) rows = rows.filter((r) => r.contactCategory === category);
  if (reason) rows = rows.filter((r) => r.contactReason === reason);

  const total = rows.length;
  const counts = new Map<string, number>();
  for (const r of rows) {
    const val = String(r[field] || '').trim();
    if (!val || val.toLowerCase() === 'unknown') continue;
    counts.set(val, (counts.get(val) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count, pct: pct(count, total) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/**
 * Per-agent DSAT drivers: returns the top N DSAT categories, reasons or details
 * for a given agent.
 */
export function computeAgentDsatBreakdown(
  data: NormalizedRow[],
  agentName: string,
  field: 'contactCategory' | 'contactReason' | 'reasonDetails' = 'contactCategory',
  opts: { category?: string; reason?: string; limit?: number } = {},
): TeamBreakdownRow[] {
  const rows = data.filter((r) => r.operator === agentName);
  return computeTeamDsatBreakdown(rows, field, opts);
}

export interface AgentDsatMatrix {
  agents: string[];
  categories: string[];
  /** matrix[agentIdx][categoryIdx] = count of DSAT rows */
  counts: number[][];
  /** agentTotals[i] = total DSAT count for that agent (sum across all categories, not just top) */
  agentTotals: number[];
  /** categoryTotals[j] = total DSAT count for that category across shown agents */
  categoryTotals: number[];
  /** maxCell = max individual cell count (for heatmap scaling) */
  maxCell: number;
}

/**
 * Build an agents × top-categories matrix of DSAT counts — used by the heatmap
 * to visualize which agents drive which DSAT categories.
 */
export function computeAgentCategoryMatrix(
  data: NormalizedRow[],
  agents: AgentStats[],
  opts: { topAgents?: number; topCategories?: number } = {},
): AgentDsatMatrix {
  const { topAgents = 15, topCategories = 8 } = opts;

  const dsatRows = data.filter(
    (r) => r.isHuman && r.operator !== '' && r.sentiment === 'DSAT',
  );

  // Pick top categories by overall DSAT count
  const catCounts = new Map<string, number>();
  for (const r of dsatRows) {
    const c = String(r.contactCategory || '').trim();
    if (!c || c.toLowerCase() === 'unknown') continue;
    catCounts.set(c, (catCounts.get(c) ?? 0) + 1);
  }
  const categories = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topCategories)
    .map(([label]) => label);

  // Pick top agents by DSAT count (not overall volume — the matrix is about DSATs)
  const agentDsatCounts = new Map<string, number>();
  for (const r of dsatRows) {
    agentDsatCounts.set(r.operator, (agentDsatCounts.get(r.operator) ?? 0) + 1);
  }
  const agentNames = agents
    .map((a) => a.name)
    .filter((n) => (agentDsatCounts.get(n) ?? 0) > 0)
    .sort((a, b) => (agentDsatCounts.get(b) ?? 0) - (agentDsatCounts.get(a) ?? 0))
    .slice(0, topAgents);

  const counts: number[][] = agentNames.map(() => categories.map(() => 0));
  const catIndex = new Map(categories.map((c, i) => [c, i] as const));
  const agentIndex = new Map(agentNames.map((a, i) => [a, i] as const));

  for (const r of dsatRows) {
    const ai = agentIndex.get(r.operator);
    const ci = catIndex.get(String(r.contactCategory || '').trim());
    if (ai == null || ci == null) continue;
    counts[ai][ci] += 1;
  }

  const agentTotals = agentNames.map((name) => agentDsatCounts.get(name) ?? 0);
  const categoryTotals = categories.map((_, j) =>
    counts.reduce((sum, row) => sum + row[j], 0),
  );
  const maxCell = counts.reduce(
    (m, row) => row.reduce((rm, v) => (v > rm ? v : rm), m),
    0,
  );

  return {
    agents: agentNames,
    categories,
    counts,
    agentTotals,
    categoryTotals,
    maxCell,
  };
}

// -----------------------------------------------------------------------------
// Agent time-series (hour / day / week / month)
// -----------------------------------------------------------------------------

export type TrendBucket = 'hour' | 'day' | 'week' | 'month';

export type AgentTrendMetric =
  | 'volume'
  | 'csatPct'
  | 'dsatPct'
  | 'avgAsa'
  | 'avgAwt'
  | 'avgArt'
  | 'avgAht'
  | 'avgAhtOperator'
  | 'avgAhtStrike'
  | 'serviceLevelPct';

/** Max agents listed / drawable in Agent Performance trend (by-agent view). */
export const AGENT_TREND_MAX_LINES = 36;

function bucketStart(d: Date, bucket: TrendBucket): Date {
  switch (bucket) {
    case 'hour':
      return startOfHour(d);
    case 'day':
      return startOfDay(d);
    case 'week':
      return startOfWeek(d, { weekStartsOn: 1 });
    case 'month':
      return startOfMonth(d);
  }
}

function bucketKey(d: Date, bucket: TrendBucket): string {
  switch (bucket) {
    case 'hour':
      return format(d, 'yyyy-MM-dd HH:00');
    case 'day':
      return format(d, 'yyyy-MM-dd');
    case 'week':
      return format(d, "yyyy-'W'II");
    case 'month':
      return format(d, 'yyyy-MM');
  }
}

function bucketLabel(d: Date, bucket: TrendBucket): string {
  switch (bucket) {
    case 'hour':
      return format(d, 'dd MMM HH:00');
    case 'day':
      return format(d, 'dd MMM');
    case 'week':
      return format(d, "'W'II · dd MMM");
    case 'month':
      return format(d, 'MMM yyyy');
  }
}

function bestTimestamp(row: NormalizedRow): Date | null {
  return row.creationTime ?? row.date;
}

interface AccumulatedCell {
  volume: number;
  csat: number;
  dsat: number;
  neutral: number;
  sentimentTotal: number;
  ahtSum: number;
  ahtCount: number;
  ahtOpSum: number;
  ahtOpCount: number;
  ahtStrikeSum: number;
  ahtStrikeCount: number;
  awtSum: number;
  awtCount: number;
  asaSum: number;
  asaCount: number;
  artSum: number;
  artCount: number;
  inSl: number;
  slTotal: number;
}

function emptyCell(): AccumulatedCell {
  return {
    volume: 0,
    csat: 0,
    dsat: 0,
    neutral: 0,
    sentimentTotal: 0,
    ahtSum: 0,
    ahtCount: 0,
    ahtOpSum: 0,
    ahtOpCount: 0,
    ahtStrikeSum: 0,
    ahtStrikeCount: 0,
    awtSum: 0,
    awtCount: 0,
    asaSum: 0,
    asaCount: 0,
    artSum: 0,
    artCount: 0,
    inSl: 0,
    slTotal: 0,
  };
}

function cellMetric(cell: AccumulatedCell, metric: AgentTrendMetric): number | null {
  switch (metric) {
    case 'volume':
      return cell.volume;
    case 'csatPct':
      return cell.sentimentTotal > 0 ? (cell.csat / cell.sentimentTotal) * 100 : null;
    case 'dsatPct':
      return cell.sentimentTotal > 0 ? (cell.dsat / cell.sentimentTotal) * 100 : null;
    case 'avgAsa':
      return cell.asaCount > 0 ? cell.asaSum / cell.asaCount : null;
    case 'avgAwt':
      return cell.awtCount > 0 ? cell.awtSum / cell.awtCount : null;
    case 'avgArt':
      return cell.artCount > 0 ? cell.artSum / cell.artCount : null;
    case 'avgAht':
      return cell.ahtCount > 0 ? cell.ahtSum / cell.ahtCount : null;
    case 'avgAhtOperator':
      return cell.ahtOpCount > 0 ? cell.ahtOpSum / cell.ahtOpCount : null;
    case 'avgAhtStrike':
      return cell.ahtStrikeCount > 0 ? cell.ahtStrikeSum / cell.ahtStrikeCount : null;
    case 'serviceLevelPct':
      return cell.slTotal > 0 ? (cell.inSl / cell.slTotal) * 100 : null;
  }
}

export interface AgentTimeSeriesResult {
  /** Sorted bucket keys (chronological) */
  bucketKeys: string[];
  /** Human-readable labels for each bucket */
  bucketLabels: string[];
  /** Agents included, preserving the input order. */
  agents: string[];
  /**
   * Record-style rows shaped for recharts <LineChart>.
   * Each row has `bucket: <label>` + one numeric (or null) field per agent.
   */
  rows: Record<string, string | number | null>[];
  /** Per-agent totals of the raw metric (useful for sorting / insights). */
  totals: Record<string, number>;
}

/**
 * Bucket human-agent cases by time and compute a per-agent metric per bucket.
 *
 * Returns data shaped for a recharts multi-line comparison:
 *   [{ bucket: 'Mon 12', Alice: 10, Bob: 7, ... }, ...]
 *
 * Missing cells are `null` so recharts breaks the line instead of plotting 0
 * for rate-based metrics (CSAT/DSAT/SL).
 */
export function computeAgentTimeSeries(
  data: NormalizedRow[],
  agents: string[],
  bucket: TrendBucket,
  metric: AgentTrendMetric,
): AgentTimeSeriesResult {
  const agentSet = new Set(agents);
  const rows = data.filter(
    (r) => r.isHuman && r.operator !== '' && agentSet.has(r.operator),
  );

  // Map<bucketKey, Map<agent, cell>>
  const byBucket = new Map<string, Map<string, AccumulatedCell>>();
  const bucketStartByKey = new Map<string, Date>();

  for (const r of rows) {
    const ts = bestTimestamp(r);
    if (!ts) continue;
    const start = bucketStart(ts, bucket);
    const key = bucketKey(start, bucket);
    if (!bucketStartByKey.has(key)) bucketStartByKey.set(key, start);

    let inner = byBucket.get(key);
    if (!inner) {
      inner = new Map();
      byBucket.set(key, inner);
    }
    let cell = inner.get(r.operator);
    if (!cell) {
      cell = emptyCell();
      inner.set(r.operator, cell);
    }
    cell.volume += 1;
    if (r.sentiment === 'CSAT' || r.sentiment === 'DSAT' || r.sentiment === 'Neutral') {
      cell.sentimentTotal += 1;
      if (r.sentiment === 'CSAT') cell.csat += 1;
      else if (r.sentiment === 'DSAT') cell.dsat += 1;
      else cell.neutral += 1;
    }
    if (r.handleTime != null) {
      cell.ahtSum += r.handleTime;
      cell.ahtCount += 1;
    }
    if (r.handleTimeByOperator != null) {
      cell.ahtOpSum += r.handleTimeByOperator;
      cell.ahtOpCount += 1;
    }
    if (r.handleTimeByStrike != null) {
      cell.ahtStrikeSum += r.handleTimeByStrike;
      cell.ahtStrikeCount += 1;
    }
    if (r.waitingTime != null) {
      cell.awtSum += r.waitingTime;
      cell.awtCount += 1;
    }
    if (r.speedOfAnswer != null) {
      cell.asaSum += r.speedOfAnswer;
      cell.asaCount += 1;
    }
    if (r.replyTime != null) {
      cell.artSum += r.replyTime;
      cell.artCount += 1;
    }
    if (r.serviceLevel === 'In SL' || r.serviceLevel === 'Out of SL') {
      cell.slTotal += 1;
      if (r.serviceLevel === 'In SL') cell.inSl += 1;
    }
  }

  const bucketKeys = Array.from(bucketStartByKey.keys()).sort();
  const bucketLabels = bucketKeys.map((k) =>
    bucketLabel(bucketStartByKey.get(k) as Date, bucket),
  );

  const rowsOut: Record<string, string | number | null>[] = bucketKeys.map(
    (k, i) => {
      const inner = byBucket.get(k) ?? new Map<string, AccumulatedCell>();
      const row: Record<string, string | number | null> = {
        bucket: bucketLabels[i],
        bucketKey: k,
      };
      for (const a of agents) {
        const cell = inner.get(a);
        row[a] = cell ? cellMetric(cell, metric) : null;
      }
      return row;
    },
  );

  // Totals in the "native" metric space (sum for volume, mean for rates/times)
  const totals: Record<string, number> = {};
  for (const a of agents) {
    if (metric === 'volume') {
      let t = 0;
      for (const inner of byBucket.values()) {
        const cell = inner.get(a);
        if (cell) t += cell.volume;
      }
      totals[a] = t;
    } else {
      const values: number[] = [];
      for (const inner of byBucket.values()) {
        const cell = inner.get(a);
        if (!cell) continue;
        const v = cellMetric(cell, metric);
        if (v != null) values.push(v);
      }
      totals[a] = values.length > 0 ? values.reduce((x, y) => x + y, 0) / values.length : 0;
    }
  }

  return {
    bucketKeys,
    bucketLabels,
    agents,
    rows: rowsOut,
    totals,
  };
}

export interface TeamOverallTimeSeriesResult {
  bucketKeys: string[];
  rows: Record<string, string | number | null>[];
}

/**
 * Single-series time buckets: all human-agent rows aggregated per period
 * (same bucketing as {@link computeAgentTimeSeries}).
 */
export function computeTeamOverallTimeSeries(
  data: NormalizedRow[],
  bucket: TrendBucket,
  metric: AgentTrendMetric,
): TeamOverallTimeSeriesResult {
  const rowsIn = data.filter((r) => r.isHuman && r.operator !== '');
  const byBucket = new Map<string, AccumulatedCell>();
  const bucketStartByKey = new Map<string, Date>();

  for (const r of rowsIn) {
    const ts = bestTimestamp(r);
    if (!ts) continue;
    const start = bucketStart(ts, bucket);
    const key = bucketKey(start, bucket);
    if (!bucketStartByKey.has(key)) bucketStartByKey.set(key, start);

    let cell = byBucket.get(key);
    if (!cell) {
      cell = emptyCell();
      byBucket.set(key, cell);
    }
    cell.volume += 1;
    if (r.sentiment === 'CSAT' || r.sentiment === 'DSAT' || r.sentiment === 'Neutral') {
      cell.sentimentTotal += 1;
      if (r.sentiment === 'CSAT') cell.csat += 1;
      else if (r.sentiment === 'DSAT') cell.dsat += 1;
      else cell.neutral += 1;
    }
    if (r.handleTime != null) {
      cell.ahtSum += r.handleTime;
      cell.ahtCount += 1;
    }
    if (r.handleTimeByOperator != null) {
      cell.ahtOpSum += r.handleTimeByOperator;
      cell.ahtOpCount += 1;
    }
    if (r.handleTimeByStrike != null) {
      cell.ahtStrikeSum += r.handleTimeByStrike;
      cell.ahtStrikeCount += 1;
    }
    if (r.waitingTime != null) {
      cell.awtSum += r.waitingTime;
      cell.awtCount += 1;
    }
    if (r.speedOfAnswer != null) {
      cell.asaSum += r.speedOfAnswer;
      cell.asaCount += 1;
    }
    if (r.replyTime != null) {
      cell.artSum += r.replyTime;
      cell.artCount += 1;
    }
    if (r.serviceLevel === 'In SL' || r.serviceLevel === 'Out of SL') {
      cell.slTotal += 1;
      if (r.serviceLevel === 'In SL') cell.inSl += 1;
    }
  }

  const bucketKeys = Array.from(bucketStartByKey.keys()).sort();
  const bucketLabels = bucketKeys.map((k) =>
    bucketLabel(bucketStartByKey.get(k) as Date, bucket),
  );

  const rows = bucketKeys.map((k, i) => {
    const cell = byBucket.get(k);
    return {
      bucket: bucketLabels[i],
      bucketKey: k,
      overall: cell ? cellMetric(cell, metric) : null,
    };
  });

  return { bucketKeys, rows };
}

/** A stable, high-contrast palette for agent lines. */
export const AGENT_COLORS = [
  '#C1F11D',
  '#6366f1',
  '#ef4444',
  '#22c55e',
  '#f59e0b',
  '#06b6d4',
  '#a855f7',
  '#3b82f6',
  '#ec4899',
  '#10b981',
  '#f97316',
  '#14b8a6',
];

export function agentColor(index: number): string {
  return AGENT_COLORS[index % AGENT_COLORS.length];
}

