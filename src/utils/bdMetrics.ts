import type {
  NormalizedRow, BdFilters, BdKpis, BdCategoryBlock, BdPeriodBucket,
  BdGranularity, BdKpiSeries, BdReasonItem, BdDrillItem,
} from '../types';

/* ---------- week math ---------- */
function startOfIsoWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = x.getDay();
  const diff = (day === 0 ? -6 : 1 - day);
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfIsoWeek(start: Date): Date {
  const e = new Date(start);
  e.setDate(e.getDate() + 6);
  e.setHours(23, 59, 59, 999);
  return e;
}

function isoWeekNumber(d: Date): { year: number; week: number } {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { year: date.getUTCFullYear(), week };
}

/* ---------- month math ---------- */
function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}
function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtShort(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

/* ---------- period keys & grouping ---------- */
function weekKeyFromDate(d: Date): string {
  const { year, week } = isoWeekNumber(d);
  return `${year}-W${String(week).padStart(2, '0')}`;
}
function monthKeyFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function periodLabel(gran: BdGranularity): string {
  return gran === 'weekly' ? 'week' : 'month';
}

export function groupByPeriod(
  rows: NormalizedRow[],
  gran: BdGranularity,
): BdPeriodBucket[] {
  const map = new Map<string, NormalizedRow[]>();
  for (const r of rows) {
    if (!r.date) continue;
    const key = gran === 'weekly' ? weekKeyFromDate(r.date) : monthKeyFromDate(r.date);
    const list = map.get(key) ?? [];
    list.push(r);
    map.set(key, list);
  }

  const buckets: BdPeriodBucket[] = [];
  for (const [key, list] of map.entries()) {
    const anchor = list.find(r => r.date)?.date ?? new Date();
    if (gran === 'weekly') {
      const start = startOfIsoWeek(anchor);
      const end = endOfIsoWeek(start);
      buckets.push({
        key,
        label: `${key} · ${fmtShort(start)} – ${fmtShort(end)}`,
        shortLabel: key.replace(/^\d{4}-/, ''),
        start,
        end,
        rows: list,
      });
    } else {
      const start = startOfMonth(anchor);
      const end = endOfMonth(anchor);
      buckets.push({
        key,
        label: `${MONTH_SHORT[start.getMonth()]} ${start.getFullYear()}`,
        shortLabel: MONTH_SHORT[start.getMonth()],
        start,
        end,
        rows: list,
      });
    }
  }
  buckets.sort((a, b) => a.start.getTime() - b.start.getTime());
  return buckets;
}

/* ---------- filters ---------- */
export function applyBdFilters(rows: NormalizedRow[], f: BdFilters): NormalizedRow[] {
  const countrySet  = new Set(f.country);
  const verticalSet = new Set(f.vertical);
  const handlerSet  = new Set(f.handlerType);
  const channelSet  = new Set(f.contactChannel);
  const categorySet = new Set(f.contactCategory);
  const reasonSet   = new Set(f.contactReason);
  const detailSet   = new Set(f.reasonDetails);

  return rows.filter(r => {
    if (countrySet.size  > 0 && !countrySet.has(r.country))   return false;
    if (verticalSet.size > 0 && !verticalSet.has(r.vertical)) return false;
    if (handlerSet.size  > 0) {
      const kind = r.isHuman ? 'Human' : r.isBot ? 'Bot' : '';
      if (!handlerSet.has(kind)) return false;
    }
    if (channelSet.size > 0 && !channelSet.has((r.contactChannel || '').trim())) return false;
    if (categorySet.size > 0 && !categorySet.has((r.contactCategory || '').trim())) return false;
    if (reasonSet.size   > 0 && !reasonSet.has((r.contactReason     || '').trim())) return false;
    if (detailSet.size   > 0 && !detailSet.has((r.reasonDetails     || '').trim())) return false;
    return true;
  });
}

/* ---------- math helpers ---------- */
function avg(values: (number | null)[]): number | null {
  const valid = values.filter((v): v is number => v != null);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function pct(n: number, total: number): number {
  return total === 0 ? 0 : (n / total) * 100;
}

/* ---------- KPIs ---------- */
export function computeBdKpis(rows: NormalizedRow[]): BdKpis {
  const total = rows.length;
  const bot = rows.filter(r => r.isBot).length;
  const human = rows.filter(r => r.isHuman);

  const slRows = rows.filter(r => r.serviceLevel === 'In SL' || r.serviceLevel === 'Out of SL');
  const inSl = slRows.filter(r => r.serviceLevel === 'In SL').length;

  const sent = rows.filter(r =>
    r.sentiment === 'CSAT' || r.sentiment === 'DSAT' || r.sentiment === 'Neutral'
  );
  const csat = sent.filter(r => r.sentiment === 'CSAT').length;
  const dsat = sent.filter(r => r.sentiment === 'DSAT').length;

  const humanSent = human.filter(r =>
    r.sentiment === 'CSAT' || r.sentiment === 'DSAT' || r.sentiment === 'Neutral'
  );
  const humanCsat = humanSent.filter(r => r.sentiment === 'CSAT').length;

  return {
    totalVolume: total,
    automationRatePct: pct(bot, total),
    serviceLevelPct: pct(inSl, slRows.length),
    avgAwt: avg(rows.map(r => r.waitingTime)),
    avgAht: avg(rows.map(r => r.handleTime)),
    csatPct: pct(csat, sent.length),
    dsatPct: pct(dsat, sent.length),
    csatHumanInPct: pct(humanCsat, humanSent.length),
  };
}

export function computeKpiSeries(periods: BdPeriodBucket[]): BdKpiSeries {
  const kpis = periods.map(p => computeBdKpis(p.rows));
  return {
    totalVolume:      kpis.map(k => k.totalVolume),
    automationRatePct:kpis.map(k => k.automationRatePct),
    serviceLevelPct:  kpis.map(k => k.serviceLevelPct),
    avgAwt:           kpis.map(k => k.avgAwt),
    avgAht:           kpis.map(k => k.avgAht),
    csatPct:          kpis.map(k => k.csatPct),
    dsatPct:          kpis.map(k => k.dsatPct),
    csatHumanInPct:   kpis.map(k => k.csatHumanInPct),
  };
}

/* ---------- WoW / PoP deltas ---------- */
export function delta(
  current: number | null,
  previous: number | null,
): { abs: number | null; pct: number | null } {
  if (current == null || previous == null) return { abs: null, pct: null };
  const abs = current - previous;
  const pct = previous === 0 ? null : (abs / previous) * 100;
  return { abs, pct };
}

/* ---------- top categories / reasons (single period) ---------- */
function topCategoriesPlain(
  rows: NormalizedRow[],
  topN: number,
  reasonsPerCategory: number,
): BdCategoryBlock[] {
  const total = rows.length;
  const byCat = new Map<string, NormalizedRow[]>();

  for (const r of rows) {
    const cat = (r.contactCategory || '').trim();
    if (!cat || cat.toLowerCase() === 'unknown') continue;
    const list = byCat.get(cat) ?? [];
    list.push(r);
    byCat.set(cat, list);
  }

  const categories: BdCategoryBlock[] = [];
  for (const [category, catRows] of byCat.entries()) {
    const byReason = new Map<string, number>();
    for (const r of catRows) {
      const reason = (r.contactReason || '').trim();
      if (!reason) continue;
      byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
    }
    const topReasons: BdReasonItem[] = Array.from(byReason.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: pct(count, catRows.length),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, reasonsPerCategory);

    categories.push({
      category,
      count: catRows.length,
      pct: pct(catRows.length, total),
      topReasons,
    });
  }

  return categories.sort((a, b) => b.count - a.count).slice(0, topN);
}

/* ---------- top categories / reasons + trend across all periods ---------- */
export function topCategoriesWithTrend(
  periods: BdPeriodBucket[],
  focusIdx: number,
  rowFilter: (r: NormalizedRow) => boolean = () => true,
  topN = 3,
  reasonsPerCategory = 3,
): BdCategoryBlock[] {
  if (periods.length === 0 || focusIdx < 0) return [];

  const focusRows = periods[focusIdx].rows.filter(rowFilter);
  const base = topCategoriesPlain(focusRows, topN, reasonsPerCategory);

  const perPeriodFiltered = periods.map(p => p.rows.filter(rowFilter));

  return base.map(cat => {
    const trend: number[] = perPeriodFiltered.map(rows => {
      const catRows = rows.filter(r => (r.contactCategory || '').trim() === cat.category);
      return pct(catRows.length, rows.length);
    });

    const topReasons: BdReasonItem[] = cat.topReasons.map(reason => {
      const rTrend: number[] = perPeriodFiltered.map(rows => {
        const catRows = rows.filter(r => (r.contactCategory || '').trim() === cat.category);
        const count = catRows.filter(r => (r.contactReason || '').trim() === reason.label).length;
        return pct(count, catRows.length);
      });
      return { ...reason, trend: rTrend };
    });

    return { ...cat, trend, topReasons };
  });
}

export function topCategoriesForDsat(
  periods: BdPeriodBucket[],
  focusIdx: number,
  topN = 3,
  reasonsPerCategory = 3,
): BdCategoryBlock[] {
  return topCategoriesWithTrend(
    periods,
    focusIdx,
    (r) => r.sentiment === 'DSAT',
    topN,
    reasonsPerCategory,
  );
}

/* ---------- drill-downs (for the deep-dive modal) ---------- */

/**
 * Given a specific contact category, return its top child contact reasons
 * with per-period trend of each reason's share (% of that category's volume
 * in every period). The `rowFilter` lets callers restrict the scope (e.g. to
 * DSAT rows for the sentiment block).
 */
export function reasonsInCategory(
  periods: BdPeriodBucket[],
  focusIdx: number,
  category: string,
  rowFilter: (r: NormalizedRow) => boolean = () => true,
  topN = 10,
): BdDrillItem[] {
  if (periods.length === 0 || focusIdx < 0) return [];

  const cat = category.trim();
  const perPeriodCatRows = periods.map(p =>
    p.rows.filter(r => rowFilter(r) && (r.contactCategory || '').trim() === cat)
  );
  const focusRows = perPeriodCatRows[focusIdx];

  const byReason = new Map<string, number>();
  for (const r of focusRows) {
    const reason = (r.contactReason || '').trim();
    if (!reason) continue;
    byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
  }

  const base = Array.from(byReason.entries())
    .map(([label, count]) => ({
      label,
      count,
      pct: pct(count, focusRows.length),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, topN);

  return base.map(item => ({
    ...item,
    trend: perPeriodCatRows.map(rows => {
      const n = rows.filter(r => (r.contactReason || '').trim() === item.label).length;
      return pct(n, rows.length);
    }),
  }));
}

/**
 * Given a specific (category, reason) pair, return its top child reason-detail
 * values with per-period trend (% of that reason's volume in every period).
 */
export function detailsInReason(
  periods: BdPeriodBucket[],
  focusIdx: number,
  category: string,
  reason: string,
  rowFilter: (r: NormalizedRow) => boolean = () => true,
  topN = 10,
): BdDrillItem[] {
  if (periods.length === 0 || focusIdx < 0) return [];

  const cat = category.trim();
  const rsn = reason.trim();
  const perPeriodReasonRows = periods.map(p =>
    p.rows.filter(r =>
      rowFilter(r) &&
      (r.contactCategory || '').trim() === cat &&
      (r.contactReason || '').trim() === rsn,
    ),
  );
  const focusRows = perPeriodReasonRows[focusIdx];

  const byDetail = new Map<string, number>();
  for (const r of focusRows) {
    const d = (r.reasonDetails || '').trim();
    if (!d) continue;
    byDetail.set(d, (byDetail.get(d) ?? 0) + 1);
  }

  const base = Array.from(byDetail.entries())
    .map(([label, count]) => ({
      label,
      count,
      pct: pct(count, focusRows.length),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, topN);

  return base.map(item => ({
    ...item,
    trend: perPeriodReasonRows.map(rows => {
      const n = rows.filter(r => (r.reasonDetails || '').trim() === item.label).length;
      return pct(n, rows.length);
    }),
  }));
}

/* ---------- misc ---------- */
export function uniqueValues(
  rows: NormalizedRow[],
  field: 'country' | 'vertical' | 'contactChannel' | 'contactCategory' | 'contactReason' | 'reasonDetails',
): string[] {
  const set = new Set<string>();
  for (const r of rows) {
    const v = (r[field] || '').trim();
    if (!v) continue;
    // Skip common sentinels that would otherwise clutter dropdowns.
    if (v.toLowerCase() === 'unknown') continue;
    set.add(v);
  }
  return Array.from(set).sort();
}
