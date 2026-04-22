import { format, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import type { QaAutomationKind, QaFilters, QaRow, QaScoreBand } from '../types/qa';
import { DEFAULT_QA_FILTERS } from '../types/qa';

export const DEFAULT_PASS_THRESHOLD = 80;

function inScoreBand(score: number | null, band: QaScoreBand): boolean {
  if (score == null) return false;
  switch (band) {
    case '100': return score === 100;
    case '75-99': return score >= 75 && score <= 99;
    case '50-74': return score >= 50 && score <= 74;
    case '25-49': return score >= 25 && score <= 49;
    case '0-24': return score >= 0 && score <= 24;
    default: return false;
  }
}

function dayStart(d: Date): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

export function applyQaFilters(rows: QaRow[], f: QaFilters): QaRow[] {
  const filters = { ...DEFAULT_QA_FILTERS, ...f };
  const from = filters.dateFrom ? new Date(filters.dateFrom).getTime() : null;
  const to = filters.dateTo ? new Date(filters.dateTo).getTime() : null;
  const toEnd = to != null ? dayStart(new Date(to)) + 86400000 - 1 : null;

  const countrySet = new Set(filters.country);
  const verticalSet = new Set(filters.vertical);
  const categorySet = new Set(filters.category);
  const agentSet = new Set(filters.agentEmail.map((e) => e.toLowerCase()));
  const reviewerSet = new Set(filters.reviewerEmail.map((e) => e.toLowerCase()));
  const bandSet = new Set(filters.scoreBand);
  const whoSet = new Set(filters.whoContacts);
  const repeatSet = new Set(filters.repeat);
  const streamSet = new Set(filters.qaStream);

  return rows.filter((r) => {
    if (r.reviewDate) {
      const t = r.reviewDate.getTime();
      if (from != null && t < from) return false;
      if (toEnd != null && t > toEnd) return false;
    } else if (from != null || to != null) {
      return false;
    }

    if (countrySet.size && (!r.country || !countrySet.has(r.country))) return false;
    if (verticalSet.size && (!r.vertical || !verticalSet.has(r.vertical))) return false;
    if (categorySet.size && (!r.category || !categorySet.has(r.category))) return false;
    if (agentSet.size) {
      const a = r.agentEmail?.toLowerCase() ?? '';
      if (!a || !agentSet.has(a)) return false;
    }
    if (reviewerSet.size) {
      const rev = r.reviewerEmail?.toLowerCase() ?? '';
      if (!rev || !reviewerSet.has(rev)) return false;
    }
    if (bandSet.size) {
      const ok = [...bandSet].some((b) => inScoreBand(r.score, b as QaScoreBand));
      if (!ok) return false;
    }
    if (whoSet.size && (!r.whoContacts || !whoSet.has(r.whoContacts))) return false;
    if (repeatSet.size) {
      const rep = r.repeat === null ? '' : String(r.repeat);
      if (!repeatSet.has(rep)) return false;
    }
    if (streamSet.size && !streamSet.has(r.automationKind)) return false;

    return true;
  });
}

export type QaTrendGranularity = 'day' | 'week' | 'month';

export type QaTrendMetricMode = 'avgScore' | 'passRate' | 'volume';

export interface QaTrendPoint {
  key: string;
  label: string;
  sortAt: number;
  volume: number;
  avgScore: number | null;
  passRatePct: number | null;
}

function bucketMetaFixed(d: Date, g: QaTrendGranularity): { key: string; label: string; sortAt: number } {
  if (g === 'day') {
    const day = startOfDay(d);
    return {
      key: format(day, 'yyyy-MM-dd'),
      label: format(day, 'EEE MMM d'),
      sortAt: day.getTime(),
    };
  }
  if (g === 'week') {
    const wk = startOfWeek(d, { weekStartsOn: 1 });
    return {
      key: `w:${format(wk, 'yyyy-MM-dd')}`,
      label: `Week of ${format(wk, 'MMM d, yyyy')}`,
      sortAt: wk.getTime(),
    };
  }
  const mo = startOfMonth(d);
  return {
    key: format(mo, 'yyyy-MM'),
    label: format(mo, 'MMM yyyy'),
    sortAt: mo.getTime(),
  };
}

export function computeQaTrendSeries(
  rows: QaRow[],
  granularity: QaTrendGranularity,
  passThreshold: number,
): QaTrendPoint[] {
  const map = new Map<string, { rows: QaRow[]; sortAt: number; label: string }>();
  for (const r of rows) {
    if (!r.reviewDate) continue;
    const { key, label, sortAt } = bucketMetaFixed(r.reviewDate, granularity);
    const cur = map.get(key);
    if (cur) {
      cur.rows.push(r);
    } else {
      map.set(key, { rows: [r], sortAt, label });
    }
  }

  const out: QaTrendPoint[] = [];
  for (const [key, { rows: bucketRows, sortAt, label }] of map) {
    const volume = bucketRows.length;
    const scores = bucketRows.map((x) => x.score).filter((s): s is number => s != null);
    const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    const pass = scores.filter((s) => s >= passThreshold).length;
    const passRatePct = scores.length ? (100 * pass) / scores.length : null;
    out.push({ key, label, sortAt, volume, avgScore, passRatePct });
  }
  out.sort((a, b) => a.sortAt - b.sortAt);
  return out;
}

/** Max agents drawn as separate lines (readability / performance). */
export const QA_AGENT_TREND_MAX_LINES = 36;

/** Agents with at least one QA row, ranked by review volume (desc). */
export function rankQaAgentsByVolume(rows: QaRow[]): string[] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const em = r.agentEmail?.trim();
    if (!em) continue;
    m.set(em, (m.get(em) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([e]) => e);
}

export interface QaAgentTrendResult {
  /** One object per time bucket: `label`, `sortAt`, plus one numeric field per agent email. */
  chartRows: Array<Record<string, string | number | null>>;
  /** Agent emails in chart column order (same as line order). */
  agents: string[];
}

function qaAgentCellMetric(
  agentRows: QaRow[],
  metric: QaTrendMetricMode,
  passThreshold: number,
): number | null {
  if (!agentRows.length) return null;
  if (metric === 'volume') return agentRows.length;
  const scores = agentRows.map((r) => r.score).filter((s): s is number => s != null);
  if (!scores.length) return null;
  if (metric === 'avgScore') return scores.reduce((a, b) => a + b, 0) / scores.length;
  const pass = scores.filter((s) => s >= passThreshold).length;
  return (100 * pass) / scores.length;
}

/**
 * Multi-line QA trend: one series per agent (review date buckets).
 * `orderedAgents` should list agents in display priority (e.g. volume rank); only those
 * in `selected` appear as columns.
 */
export function computeQaAgentTrendMatrix(
  rows: QaRow[],
  granularity: QaTrendGranularity,
  passThreshold: number,
  metric: QaTrendMetricMode,
  selected: Set<string>,
  orderedAgents: string[],
): QaAgentTrendResult {
  const agents = orderedAgents.filter((a) => selected.has(a)).slice(0, QA_AGENT_TREND_MAX_LINES);
  if (agents.length === 0) {
    return { chartRows: [], agents: [] };
  }
  const agentSet = new Set(agents);

  const map = new Map<string, { sortAt: number; label: string; byAgent: Map<string, QaRow[]> }>();

  for (const r of rows) {
    if (!r.reviewDate) continue;
    const em = r.agentEmail?.trim();
    if (!em || !agentSet.has(em)) continue;
    const { key, label, sortAt } = bucketMetaFixed(r.reviewDate, granularity);
    let slot = map.get(key);
    if (!slot) {
      slot = { sortAt, label, byAgent: new Map() };
      map.set(key, slot);
    }
    let arr = slot.byAgent.get(em);
    if (!arr) {
      arr = [];
      slot.byAgent.set(em, arr);
    }
    arr.push(r);
  }

  const sorted = [...map.entries()].sort((a, b) => a[1].sortAt - b[1].sortAt);
  const chartRows: Array<Record<string, string | number | null>> = [];

  for (const [key, slot] of sorted) {
    const row: Record<string, string | number | null> = {
      key,
      label: slot.label,
      sortAt: slot.sortAt,
    };
    for (const agent of agents) {
      const bucket = slot.byAgent.get(agent) ?? [];
      row[agent] = qaAgentCellMetric(bucket, metric, passThreshold);
    }
    chartRows.push(row);
  }

  return { chartRows, agents };
}

/** For table / legend: counts per automation stream in the current slice. */
export function qaStreamCounts(rows: QaRow[]): Record<QaAutomationKind, number> {
  const init: Record<QaAutomationKind, number> = {
    human: 0,
    no_tags_chat: 0,
    incorrect_escalation: 0,
    automation_other: 0,
  };
  for (const r of rows) {
    init[r.automationKind] += 1;
  }
  return init;
}

function meanScore(list: QaRow[]): number | null {
  const nums = list.map((r) => r.score).filter((s): s is number => s != null);
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Last 7 days vs previous 7 days (by review date), within `rows`. */
export function scoreDeltaWeekOverWeek(rows: QaRow[]): { current: number | null; previous: number | null; delta: number | null } {
  const dated = rows.filter((r) => r.reviewDate && r.score != null);
  if (!dated.length) return { current: null, previous: null, delta: null };
  const maxT = Math.max(...dated.map((r) => r.reviewDate!.getTime()));
  const MS = 86400000;
  const curStart = maxT - 7 * MS;
  const prevStart = maxT - 14 * MS;
  const prevEnd = curStart;

  const cur = dated.filter((r) => {
    const t = r.reviewDate!.getTime();
    return t >= curStart && t <= maxT;
  });
  const prev = dated.filter((r) => {
    const t = r.reviewDate!.getTime();
    return t >= prevStart && t < prevEnd;
  });

  const c = meanScore(cur);
  const p = meanScore(prev);
  if (c == null || p == null) return { current: c, previous: p, delta: c != null && p != null ? c - p : null };
  return { current: c, previous: p, delta: c - p };
}

export interface QaHeadlineKpis {
  avgScore: number | null;
  avgScoreDelta: number | null;
  passRatePct: number | null;
  perfectRatePct: number | null;
  criticalFailRatePct: number | null;
  totalReviews: number;
  uniqueAgents: number;
  uniqueReviewers: number;
  automationSharePct: number | null;
}

export function computeQaHeadlineKpis(rows: QaRow[], passThreshold = DEFAULT_PASS_THRESHOLD): QaHeadlineKpis {
  const { delta } = scoreDeltaWeekOverWeek(rows);
  const n = rows.length;
  if (!n) {
    return {
      avgScore: null,
      avgScoreDelta: delta,
      passRatePct: null,
      perfectRatePct: null,
      criticalFailRatePct: null,
      totalReviews: 0,
      uniqueAgents: 0,
      uniqueReviewers: 0,
      automationSharePct: null,
    };
  }

  const scores = rows.map((r) => r.score).filter((s): s is number => s != null);
  const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;

  const pass = scores.filter((s) => s >= passThreshold).length;
  const perfect = scores.filter((s) => s === 100).length;
  const critical = scores.filter((s) => s === 0).length;

  const agents = new Set(rows.map((r) => r.agentEmail).filter(Boolean));
  const reviewers = new Set(rows.map((r) => r.reviewerEmail).filter(Boolean));
  const auto = rows.filter((r) => r.reviewerSource === 'automation').length;

  return {
    avgScore,
    avgScoreDelta: delta,
    passRatePct: scores.length ? (100 * pass) / scores.length : null,
    perfectRatePct: scores.length ? (100 * perfect) / scores.length : null,
    criticalFailRatePct: scores.length ? (100 * critical) / scores.length : null,
    totalReviews: n,
    uniqueAgents: agents.size,
    uniqueReviewers: reviewers.size,
    automationSharePct: n ? (100 * auto) / n : null,
  };
}

export interface AgentLeaderRow {
  agentEmail: string;
  avgScore: number;
  count: number;
}

/** Agents with at least `minReviews` reviews, sorted by avg score desc. */
export function agentLeaderboard(rows: QaRow[], minReviews = 3): AgentLeaderRow[] {
  const byAgent = new Map<string, number[]>();
  for (const r of rows) {
    const em = r.agentEmail?.trim();
    if (!em || r.score == null) continue;
    const arr = byAgent.get(em) ?? [];
    arr.push(r.score);
    byAgent.set(em, arr);
  }
  const out: AgentLeaderRow[] = [];
  for (const [agentEmail, sc] of byAgent) {
    if (sc.length < minReviews) continue;
    out.push({
      agentEmail,
      count: sc.length,
      avgScore: sc.reduce((a, b) => a + b, 0) / sc.length,
    });
  }
  out.sort((a, b) => b.avgScore - a.avgScore);
  return out;
}

export function uniqueValues(rows: QaRow[], key: keyof QaRow): string[] {
  const s = new Set<string>();
  for (const r of rows) {
    const v = r[key];
    if (typeof v === 'string' && v.trim()) s.add(v.trim());
  }
  return [...s].sort((a, b) => a.localeCompare(b));
}
