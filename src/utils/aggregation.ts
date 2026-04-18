import type { NormalizedRow, TrendPoint, Granularity } from '../types';
import { format, startOfWeek, startOfDay, startOfHour, addMinutes } from 'date-fns';

function getBucketKey(d: Date, granularity: Granularity): string {
  switch (granularity) {
    case 'weekly':
      return format(startOfWeek(d, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    case 'daily':
      return format(startOfDay(d), 'yyyy-MM-dd');
    case '1hour':
      return format(startOfHour(d), 'yyyy-MM-dd HH:00');
    case '30min': {
      const base = startOfHour(d);
      const mins = d.getMinutes() >= 30 ? 30 : 0;
      return format(addMinutes(base, mins), 'yyyy-MM-dd HH:mm');
    }
    default:
      return format(startOfDay(d), 'yyyy-MM-dd');
  }
}

/**
 * Returns the best available timestamp for a row:
 * creationTime has hours/minutes, date is midnight-only.
 */
function bestTimestamp(row: NormalizedRow): Date | null {
  return row.creationTime ?? row.date;
}

export function pickGranularity(data: NormalizedRow[]): Granularity {
  let min = Infinity;
  let max = -Infinity;
  let count = 0;
  for (const row of data) {
    const ts = bestTimestamp(row);
    if (!ts) continue;
    const t = ts.getTime();
    if (t < min) min = t;
    if (t > max) max = t;
    count++;
  }
  if (count < 2) return 'daily';
  const rangeDays = (max - min) / (1000 * 60 * 60 * 24);

  if (rangeDays <= 1) return '30min';
  if (rangeDays <= 3) return '1hour';
  if (rangeDays <= 30) return 'daily';
  return 'weekly';
}

export function resolveGranularity(data: NormalizedRow[], selected: Granularity): Granularity {
  return selected === 'auto' ? pickGranularity(data) : selected;
}

export function volumeTrend(data: NormalizedRow[], granularity: Granularity): TrendPoint[] {
  const g = granularity === 'auto' ? pickGranularity(data) : granularity;
  const buckets = new Map<string, number>();
  for (const row of data) {
    const ts = bestTimestamp(row);
    if (!ts) continue;
    const key = getBucketKey(ts, g);
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, value]) => ({ bucket, value }));
}

export function sentimentTrend(
  data: NormalizedRow[],
  granularity: Granularity
): { bucket: string; csat: number; dsat: number; neutral: number }[] {
  const g = granularity === 'auto' ? pickGranularity(data) : granularity;
  const buckets = new Map<string, { csat: number; dsat: number; neutral: number }>();

  for (const row of data) {
    const ts = bestTimestamp(row);
    if (!ts) continue;
    const key = getBucketKey(ts, g);
    const entry = buckets.get(key) ?? { csat: 0, dsat: 0, neutral: 0 };
    if (row.sentiment === 'CSAT') entry.csat++;
    else if (row.sentiment === 'DSAT') entry.dsat++;
    else if (row.sentiment === 'Neutral') entry.neutral++;
    buckets.set(key, entry);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, v]) => ({ bucket, ...v }));
}

export function timeTrend(
  data: NormalizedRow[],
  field: 'speedOfAnswer' | 'waitingTime' | 'handleTime' | 'replyTime',
  granularity: Granularity
): TrendPoint[] {
  const g = granularity === 'auto' ? pickGranularity(data) : granularity;
  const buckets = new Map<string, number[]>();

  for (const row of data) {
    const ts = bestTimestamp(row);
    if (!ts || row[field] == null) continue;
    const key = getBucketKey(ts, g);
    const list = buckets.get(key) ?? [];
    list.push(row[field]!);
    buckets.set(key, list);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, vals]) => ({
      bucket,
      value: vals.reduce((a, b) => a + b, 0) / vals.length,
    }));
}

/**
 * Generic categorical trend: counts top-N values of a field per time bucket.
 * Returns data shaped for a stacked bar/area chart.
 */
export function categoryTrend(
  data: NormalizedRow[],
  field: keyof NormalizedRow,
  granularity: Granularity,
  topN = 6
): { buckets: string[]; series: { name: string; data: number[] }[] } {
  const g = granularity === 'auto' ? pickGranularity(data) : granularity;

  // Count global totals per value to find top-N
  const globalCounts = new Map<string, number>();
  for (const row of data) {
    const val = row[field];
    if (!val || typeof val !== 'string' || val === '') continue;
    globalCounts.set(val, (globalCounts.get(val) ?? 0) + 1);
  }
  const topValues = Array.from(globalCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([name]) => name);

  const topSet = new Set(topValues);

  // Bucket data
  const bucketMap = new Map<string, Map<string, number>>();
  for (const row of data) {
    const ts = bestTimestamp(row);
    if (!ts) continue;
    const val = row[field];
    if (!val || typeof val !== 'string' || val === '') continue;
    const label = topSet.has(val) ? val : 'Other';
    const key = getBucketKey(ts, g);
    if (!bucketMap.has(key)) bucketMap.set(key, new Map());
    const inner = bucketMap.get(key)!;
    inner.set(label, (inner.get(label) ?? 0) + 1);
  }

  const sortedBuckets = Array.from(bucketMap.keys()).sort();
  const allLabels = [...topValues];
  if ([...bucketMap.values()].some(m => m.has('Other'))) allLabels.push('Other');

  const series = allLabels.map(name => ({
    name,
    data: sortedBuckets.map(b => bucketMap.get(b)?.get(name) ?? 0),
  }));

  return { buckets: sortedBuckets, series };
}

export function peakHourData(data: NormalizedRow[]): TrendPoint[] {
  const hours = new Array(24).fill(0);
  for (const row of data) {
    if (row.hour != null) hours[row.hour]++;
  }
  return hours.map((value, i) => ({
    bucket: `${String(i).padStart(2, '0')}:00`,
    value,
  }));
}

export function humanVsBotComparison(data: NormalizedRow[]): {
  humanVolume: number;
  botVolume: number;
  humanCsat: number;
  botCsat: number;
  humanAvgAht: number | null;
  botAvgAht: number | null;
} {
  const human = data.filter(r => r.isHuman);
  const bot = data.filter(r => r.isBot);

  const humanSentiment = human.filter(r => ['CSAT', 'DSAT', 'Neutral'].includes(r.sentiment));
  const botSentiment = bot.filter(r => ['CSAT', 'DSAT', 'Neutral'].includes(r.sentiment));

  const hAht = human.filter(r => r.handleTime != null).map(r => r.handleTime!);
  const bAht = bot.filter(r => r.handleTime != null).map(r => r.handleTime!);

  return {
    humanVolume: human.length,
    botVolume: bot.length,
    humanCsat: humanSentiment.length > 0
      ? (humanSentiment.filter(r => r.sentiment === 'CSAT').length / humanSentiment.length) * 100
      : 0,
    botCsat: botSentiment.length > 0
      ? (botSentiment.filter(r => r.sentiment === 'CSAT').length / botSentiment.length) * 100
      : 0,
    humanAvgAht: hAht.length > 0 ? hAht.reduce((a, b) => a + b, 0) / hAht.length : null,
    botAvgAht: bAht.length > 0 ? bAht.reduce((a, b) => a + b, 0) / bAht.length : null,
  };
}
