import type { NormalizedRow, KpiMetrics, AgentStats, BreakdownItem } from '../types';

function avg(values: (number | null)[]): number | null {
  const valid = values.filter((v): v is number => v != null);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function pct(count: number, total: number): number {
  if (total === 0) return 0;
  return (count / total) * 100;
}

export function computeKpis(data: NormalizedRow[]): KpiMetrics {
  const total = data.length;
  const human = data.filter(r => r.isHuman);
  const bot = data.filter(r => r.isBot);

  const sentimentRows = data.filter(r =>
    r.sentiment === 'CSAT' || r.sentiment === 'DSAT' || r.sentiment === 'Neutral'
  );
  const sentimentTotal = sentimentRows.length;
  const csatCount = sentimentRows.filter(r => r.sentiment === 'CSAT').length;
  const dsatCount = sentimentRows.filter(r => r.sentiment === 'DSAT').length;
  const neutralCount = sentimentRows.filter(r => r.sentiment === 'Neutral').length;

  const slRows = data.filter(r => r.serviceLevel === 'In SL' || r.serviceLevel === 'Out of SL');
  const inSl = slRows.filter(r => r.serviceLevel === 'In SL').length;

  const closedRows = data.filter(r => r.status.toLowerCase().includes('closed'));
  const openRows = data.filter(r =>
    r.status.toLowerCase().includes('open') || r.status.toLowerCase().includes('pending')
  );

  return {
    totalVolume: total,
    humanVolume: human.length,
    botVolume: bot.length,
    csatPct: pct(csatCount, sentimentTotal),
    dsatPct: pct(dsatCount, sentimentTotal),
    neutralPct: pct(neutralCount, sentimentTotal),
    avgAsa: avg(data.map(r => r.speedOfAnswer)),
    avgAwt: avg(data.map(r => r.waitingTime)),
    avgAht: avg(data.map(r => r.handleTime)),
    closedRate: pct(closedRows.length, total),
    serviceLevelPct: pct(inSl, slRows.length),
    openVolume: openRows.length,
    respondedVolume: human.length,
  };
}

export function computeAgentStats(data: NormalizedRow[]): AgentStats[] {
  const humanRows = data.filter(r => r.isHuman && r.operator !== '');
  const grouped = new Map<string, NormalizedRow[]>();

  for (const row of humanRows) {
    const list = grouped.get(row.operator) ?? [];
    list.push(row);
    grouped.set(row.operator, list);
  }

  return Array.from(grouped.entries()).map(([name, rows]) => {
    const sentimentRows = rows.filter(r =>
      r.sentiment === 'CSAT' || r.sentiment === 'DSAT' || r.sentiment === 'Neutral'
    );
    const csatCount = sentimentRows.filter(r => r.sentiment === 'CSAT').length;
    const dsatCount = sentimentRows.filter(r => r.sentiment === 'DSAT').length;
    const neutralCount = sentimentRows.filter(r => r.sentiment === 'Neutral').length;

    const slRows = rows.filter(r => r.serviceLevel === 'In SL' || r.serviceLevel === 'Out of SL');
    const closedRows = rows.filter(r => r.status.toLowerCase().includes('closed'));

    return {
      name,
      volume: rows.length,
      csatCount,
      dsatCount,
      neutralCount,
      csatPct: pct(csatCount, sentimentRows.length),
      dsatPct: pct(dsatCount, sentimentRows.length),
      avgAsa: avg(rows.map(r => r.speedOfAnswer)),
      avgAwt: avg(rows.map(r => r.waitingTime)),
      avgArt: avg(rows.map(r => r.replyTime)),
      avgAht: avg(rows.map(r => r.handleTime)),
      avgAhtOperator: avg(rows.map(r => r.handleTimeByOperator)),
      avgAhtStrike: avg(rows.map(r => r.handleTimeByStrike)),
      serviceLevelPct: pct(slRows.filter(r => r.serviceLevel === 'In SL').length, slRows.length),
      closedRate: pct(closedRows.length, rows.length),
    };
  }).sort((a, b) => b.volume - a.volume);
}

export function computeBreakdown(
  data: NormalizedRow[],
  field: keyof NormalizedRow
): BreakdownItem[] {
  const grouped = new Map<string, NormalizedRow[]>();
  const total = data.length;

  for (const row of data) {
    const val = String(row[field] || 'Unknown');
    if (val === '' || val === 'Unknown') continue;
    const list = grouped.get(val) ?? [];
    list.push(row);
    grouped.set(val, list);
  }

  return Array.from(grouped.entries())
    .map(([label, rows]) => {
      const sentimentRows = rows.filter(r =>
        r.sentiment === 'CSAT' || r.sentiment === 'DSAT' || r.sentiment === 'Neutral'
      );
      const csatCount = sentimentRows.filter(r => r.sentiment === 'CSAT').length;
      const dsatCount = sentimentRows.filter(r => r.sentiment === 'DSAT').length;

      return {
        label,
        count: rows.length,
        pct: pct(rows.length, total),
        csatPct: pct(csatCount, sentimentRows.length),
        dsatPct: pct(dsatCount, sentimentRows.length),
      };
    })
    .sort((a, b) => b.count - a.count);
}
