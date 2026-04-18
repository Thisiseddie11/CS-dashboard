import type { InsightItem } from '../components/FullscreenPanel';

export function numericInsights(
  data: { bucket: string; value: number }[],
  opts: { formatValue?: (v: number) => string; label?: string } = {},
): InsightItem[] {
  if (data.length === 0) return [];
  const fmt = opts.formatValue ?? ((v: number) => v.toLocaleString());
  const values = data.map((d) => d.value).filter((v) => !isNaN(v) && v != null);
  if (values.length === 0) return [];

  let min = values[0], max = values[0], sum = 0;
  let minIdx = 0, maxIdx = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (values[i] < min) { min = values[i]; minIdx = i; }
    if (values[i] > max) { max = values[i]; maxIdx = i; }
  }
  const avg = sum / values.length;
  const first = values[0];
  const last = values[values.length - 1];
  const delta = last - first;
  const pctChange = first !== 0 ? (delta / Math.abs(first)) * 100 : 0;

  const items: InsightItem[] = [
    { label: 'Average', value: fmt(avg), tone: 'info' },
    {
      label: 'Peak',
      value: fmt(max),
      hint: data[maxIdx]?.bucket,
      tone: 'positive',
    },
    {
      label: 'Lowest',
      value: fmt(min),
      hint: data[minIdx]?.bucket,
      tone: 'neutral',
    },
  ];

  if (values.length > 1) {
    items.push({
      label: 'Trend',
      value: `${delta >= 0 ? '+' : ''}${fmt(delta)} (${pctChange.toFixed(1)}%)`,
      hint: `${data[0]?.bucket} → ${data[data.length - 1]?.bucket}`,
      tone: delta > 0 ? 'positive' : delta < 0 ? 'negative' : 'neutral',
    });
  }

  items.push({ label: 'Total', value: fmt(sum), tone: 'info' });
  items.push({ label: 'Data points', value: String(values.length), tone: 'info' });

  return items;
}

export function categoryInsights(
  buckets: string[],
  series: { name: string; data: number[] }[],
): InsightItem[] {
  if (series.length === 0 || buckets.length === 0) return [];

  const totals = series.map((s) => ({ name: s.name, total: s.data.reduce((a, b) => a + b, 0) }));
  totals.sort((a, b) => b.total - a.total);
  const grandTotal = totals.reduce((a, b) => a + b.total, 0);

  const items: InsightItem[] = [];
  if (totals[0]) {
    const share = grandTotal > 0 ? (totals[0].total / grandTotal) * 100 : 0;
    items.push({
      label: 'Top category',
      value: totals[0].name,
      hint: `${totals[0].total.toLocaleString()} cases (${share.toFixed(1)}%)`,
      tone: 'info',
    });
  }
  if (totals[1]) {
    items.push({
      label: '2nd',
      value: totals[1].name,
      hint: `${totals[1].total.toLocaleString()} cases`,
      tone: 'neutral',
    });
  }
  if (totals[2]) {
    items.push({
      label: '3rd',
      value: totals[2].name,
      hint: `${totals[2].total.toLocaleString()} cases`,
      tone: 'neutral',
    });
  }

  // Peak bucket: which bucket has the highest total across all series
  const bucketTotals = buckets.map((_, i) =>
    series.reduce((sum, s) => sum + (s.data[i] ?? 0), 0),
  );
  if (bucketTotals.length > 0) {
    let peakIdx = 0;
    for (let i = 1; i < bucketTotals.length; i++) {
      if (bucketTotals[i] > bucketTotals[peakIdx]) peakIdx = i;
    }
    items.push({
      label: 'Peak period',
      value: buckets[peakIdx],
      hint: `${bucketTotals[peakIdx].toLocaleString()} total cases`,
      tone: 'positive',
    });
  }

  items.push({
    label: 'Series tracked',
    value: String(series.length),
    tone: 'info',
  });
  items.push({
    label: 'Grand total',
    value: grandTotal.toLocaleString(),
    tone: 'info',
  });

  return items;
}

export function breakdownInsights(
  items: { label: string; count: number; pct: number; csatPct: number; dsatPct: number }[],
): InsightItem[] {
  if (items.length === 0) return [];
  const sortedByCount = [...items].sort((a, b) => b.count - a.count);
  const sortedByCsat = [...items].filter((i) => i.count > 0).sort((a, b) => b.csatPct - a.csatPct);
  const sortedByDsat = [...items].filter((i) => i.count > 0).sort((a, b) => b.dsatPct - a.dsatPct);

  const total = items.reduce((a, b) => a + b.count, 0);

  const insights: InsightItem[] = [
    {
      label: 'Unique values',
      value: String(items.length),
      tone: 'info',
    },
    {
      label: 'Total volume',
      value: total.toLocaleString(),
      tone: 'info',
    },
  ];

  if (sortedByCount[0]) {
    insights.push({
      label: 'Highest volume',
      value: sortedByCount[0].label,
      hint: `${sortedByCount[0].count.toLocaleString()} (${sortedByCount[0].pct.toFixed(1)}%)`,
      tone: 'info',
    });
  }
  if (sortedByCsat[0]) {
    insights.push({
      label: 'Best CSAT',
      value: sortedByCsat[0].label,
      hint: `${sortedByCsat[0].csatPct.toFixed(1)}% · ${sortedByCsat[0].count.toLocaleString()} cases`,
      tone: 'positive',
    });
  }
  if (sortedByDsat[0] && sortedByDsat[0].dsatPct > 0) {
    insights.push({
      label: 'Highest DSAT',
      value: sortedByDsat[0].label,
      hint: `${sortedByDsat[0].dsatPct.toFixed(1)}% · ${sortedByDsat[0].count.toLocaleString()} cases`,
      tone: 'negative',
    });
  }

  // Concentration: top 3 share
  const top3 = sortedByCount.slice(0, 3).reduce((a, b) => a + b.count, 0);
  const top3Share = total > 0 ? (top3 / total) * 100 : 0;
  insights.push({
    label: 'Top 3 share',
    value: `${top3Share.toFixed(1)}%`,
    hint: `${top3.toLocaleString()} of ${total.toLocaleString()} cases`,
    tone: 'info',
  });

  return insights;
}
