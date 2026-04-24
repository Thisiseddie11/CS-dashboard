import type { NormalizedRow } from '../../types';
import type { EnrichedRow } from './types';
import { safePct } from './stats';

const MS_24H = 86_400_000;
const MS_72H = 3 * MS_24H;
const MS_7D = 7 * MS_24H;
const MS_30D = 30 * MS_24H;

export function rowTimestamp(r: NormalizedRow): number | null {
  const d = r.creationTime ?? r.date;
  return d && !Number.isNaN(d.getTime()) ? d.getTime() : null;
}

export function enrichRows(rows: NormalizedRow[]): EnrichedRow[] {
  const byUser = new Map<string, { ts: number; idx: number }[]>();
  const out: EnrichedRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const ts = rowTimestamp(r);
    if (ts == null) continue;
    const userId = (r.userId || '').trim();
    const isBot = (r.operator || '').trim() === '';
    const dow = new Date(ts).getDay();
    const hour = new Date(ts).getHours();
    out.push({
      row: r,
      ts,
      userId,
      isBot,
      dow,
      hour,
      repeat24: false,
      repeat72: false,
      repeat7d: false,
      repeat30d: false,
    });
    if (userId) {
      const list = byUser.get(userId) ?? [];
      list.push({ ts, idx: out.length - 1 });
      byUser.set(userId, list);
    }
  }

  for (const list of byUser.values()) {
    list.sort((a, b) => a.ts - b.ts);
    for (let k = 1; k < list.length; k++) {
      const gap = list[k].ts - list[k - 1].ts;
      if (gap <= 0) continue;
      const idx = list[k].idx;
      const e = out[idx];
      if (gap <= MS_24H) e.repeat24 = true;
      if (gap <= MS_72H) e.repeat72 = true;
      if (gap <= MS_7D) e.repeat7d = true;
      if (gap <= MS_30D) e.repeat30d = true;
    }
  }

  return out;
}

export function repeatRates(enriched: EnrichedRow[]): {
  r24: number;
  r72: number;
  r7: number;
  r30: number;
  teamAvg72: number;
} {
  let n = 0;
  let c24 = 0;
  let c72 = 0;
  let c7 = 0;
  let c30 = 0;
  for (const e of enriched) {
    if (!e.userId) continue;
    n += 1;
    if (e.repeat24) c24 += 1;
    if (e.repeat72) c72 += 1;
    if (e.repeat7d) c7 += 1;
    if (e.repeat30d) c30 += 1;
  }
  const r72 = safePct(c72, n);
  return {
    r24: safePct(c24, n),
    r72,
    r7: safePct(c7, n),
    r30: safePct(c30, n),
    teamAvg72: r72,
  };
}
