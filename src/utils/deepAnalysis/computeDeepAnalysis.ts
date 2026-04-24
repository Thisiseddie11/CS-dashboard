import type { NormalizedRow } from '../../types';
import type {
  DeepAnalysisResult,
  EnrichedRow,
  Section1RepeatFcr,
  Section2Bot,
  Section3Correlation,
  Section4Dsat,
  Section5Percentiles,
  Section6Heatmaps,
  Section7Agents,
  Section8Geo,
} from './types';
import { enrichRows, repeatRates } from './repeatLogic';
import { mean, pearson, percentile, safePct, stdSample, zscore } from './stats';

const MS_2H = 2 * 60 * 60 * 1000;
const METRICS = ['Handle Time', 'Reply Time', 'Speed of Answer', 'Waiting Time'] as const;

function sortedNums(vals: (number | null)[]): number[] {
  const a = vals.filter((x): x is number => x != null && Number.isFinite(x));
  a.sort((x, y) => x - y);
  return a;
}

function pctRow(vals: (number | null)[]): {
  p50: number | null;
  p90: number | null;
  p95: number | null;
  avg: number | null;
} {
  const s = sortedNums(vals);
  return {
    p50: percentile(s, 0.5),
    p90: percentile(s, 0.9),
    p95: percentile(s, 0.95),
    avg: mean(s),
  };
}

/** Single orchestrated build: one pass over enriched + targeted passes on indices. */
export function computeDeepAnalysis(rows: NormalizedRow[]): DeepAnalysisResult {
  const enriched = enrichRows(rows);
  const human = enriched.filter((e) => !e.isBot);
  const bot = enriched.filter((e) => e.isBot);
  const rr = repeatRates(enriched);

  const section1 = buildSection1(enriched, rr);
  const section2 = buildSection2(enriched, human);
  const section3 = buildSection3(enriched, human);
  const section4 = buildSection4(enriched);
  const section5 = buildSection5(human);
  const section6 = buildSection6(enriched);
  const section7 = buildSection7(enriched, human);
  const section8 = buildSection8(enriched, rr.teamAvg72);

  return {
    meta: {
      rowCount: rows.length,
      humanRows: human.length,
      botRows: bot.length,
    },
    section1,
    section2,
    section3,
    section4,
    section5,
    section6,
    section7,
    section8,
  };
}

function buildSection1(
  enriched: EnrichedRow[],
  rr: { r24: number; r72: number; r7: number; r30: number; teamAvg72: number },
): Section1RepeatFcr {
  const fcrProxy = Math.max(0, Math.min(100, 100 - rr.r72));

  const byReason = new Map<
    string,
    { vol: number; rep72: number; dsat: number; sent: number }
  >();
  for (const e of enriched) {
    const reason = (e.row.contactReason || 'Unknown').trim() || 'Unknown';
    const cur = byReason.get(reason) ?? { vol: 0, rep72: 0, dsat: 0, sent: 0 };
    cur.vol += 1;
    if (e.repeat72) cur.rep72 += 1;
    if (e.row.sentiment === 'DSAT') cur.dsat += 1;
    if (['CSAT', 'DSAT', 'Neutral'].includes(e.row.sentiment)) cur.sent += 1;
    byReason.set(reason, cur);
  }
  const stickyIssues = [...byReason.entries()]
    .map(([reason, v]) => ({
      reason,
      repeatRate72h: safePct(v.rep72, v.vol),
      volume: v.vol,
      dsatPct: safePct(v.dsat, v.sent),
    }))
    .sort((a, b) => b.repeatRate72h - a.repeatRate72h)
    .slice(0, 15);

  const userCounts = new Map<string, number>();
  for (const e of enriched) {
    if (!e.userId) continue;
    userCounts.set(e.userId, (userCounts.get(e.userId) ?? 0) + 1);
  }
  const counts = [...userCounts.values()].sort((a, b) => b - a);
  const totalVol = enriched.length;
  let cum = 0;
  const paretoUsers: { pctUsers: number; cumVolPct: number }[] = [];
  for (let i = 0; i < counts.length; i++) {
    cum += counts[i];
    paretoUsers.push({
      pctUsers: safePct(i + 1, counts.length),
      cumVolPct: safePct(cum, totalVol),
    });
  }

  const bucketLabels = ['1', '2', '3', '4', '5', '6–10', '11+'] as const;
  const bucketCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const c of counts) {
    if (c === 1) bucketCounts[0] += 1;
    else if (c === 2) bucketCounts[1] += 1;
    else if (c === 3) bucketCounts[2] += 1;
    else if (c === 4) bucketCounts[3] += 1;
    else if (c === 5) bucketCounts[4] += 1;
    else if (c <= 10) bucketCounts[5] += 1;
    else bucketCounts[6] += 1;
  }
  const contactBuckets = bucketLabels.map((label, i) => ({ label, count: bucketCounts[i] }));

  const userAgg = new Map<
    string,
    { cats: Set<string>; csat: number; dsat: number; lastTs: number }
  >();
  for (const e of enriched) {
    if (!e.userId) continue;
    const u = userAgg.get(e.userId) ?? { cats: new Set(), csat: 0, dsat: 0, lastTs: 0 };
    u.cats.add((e.row.contactCategory || 'Unknown').trim() || 'Unknown');
    if (e.row.sentiment === 'CSAT') u.csat += 1;
    if (e.row.sentiment === 'DSAT') u.dsat += 1;
    if (e.ts > u.lastTs) u.lastTs = e.ts;
    userAgg.set(e.userId, u);
  }
  const highEffortUsers = [...userAgg.entries()]
    .map(([userId, v]) => ({
      userId,
      contactCount: userCounts.get(userId) ?? 0,
      categoriesTouched: v.cats.size,
      csatCount: v.csat,
      dsatCount: v.dsat,
      lastContact: new Date(v.lastTs).toISOString().slice(0, 10),
    }))
    .sort((a, b) => b.contactCount - a.contactCount)
    .slice(0, 50);

  return {
    repeatRate24h: rr.r24,
    repeatRate72h: rr.r72,
    repeatRate7d: rr.r7,
    repeatRate30d: rr.r30,
    fcrProxy,
    teamAvgRepeat72h: rr.teamAvg72,
    stickyIssues,
    paretoUsers,
    contactBuckets,
    highEffortUsers,
  };
}

function buildSection2(enriched: EnrichedRow[], human: EnrichedRow[]): Section2Bot {
  const botRows = enriched.filter((e) => e.isBot);
  const botVolume = botRows.length;
  const humanAhts = human.map((e) => e.row.handleTime).filter((x): x is number => x != null);
  const humanAvgAhtSec = mean(humanAhts) ?? 0;
  const fteHoursSaved = (botVolume * humanAvgAhtSec) / 3600;

  const byUserTs = new Map<string, { ts: number; isBot: boolean }[]>();
  for (const e of enriched) {
    if (!e.userId) continue;
    const list = byUserTs.get(e.userId) ?? [];
    list.push({ ts: e.ts, isBot: e.isBot });
    byUserTs.set(e.userId, list);
  }
  let escalations = 0;
  for (const e of botRows) {
    if (!e.userId) continue;
    const list = byUserTs.get(e.userId) ?? [];
    for (const o of list) {
      if (!o.isBot && o.ts > e.ts && o.ts <= e.ts + MS_2H) {
        escalations += 1;
        break;
      }
    }
  }
  const escalationRate = safePct(escalations, botVolume);
  const containmentRate = botVolume ? Math.max(0, 100 - escalationRate) : 0;

  const catEsc = new Map<string, { bot: number; esc: number }>();
  for (const e of botRows) {
    const cat = (e.row.contactCategory || 'Unknown').trim() || 'Unknown';
    const cur = catEsc.get(cat) ?? { bot: 0, esc: 0 };
    cur.bot += 1;
    if (e.userId) {
      const list = byUserTs.get(e.userId) ?? [];
      let hit = false;
      for (const o of list) {
        if (!o.isBot && o.ts > e.ts && o.ts <= e.ts + MS_2H) {
          hit = true;
          break;
        }
      }
      if (hit) cur.esc += 1;
    }
    catEsc.set(cat, cur);
  }
  const topEscalationCategories = [...catEsc.entries()]
    .map(([category, v]) => ({
      category,
      rate: safePct(v.esc, v.bot),
      volume: v.bot,
    }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 10);

  const byLang = new Map<string, { bot: number; esc: number }>();
  for (const e of botRows) {
    const lang = (e.row.language || 'Unknown').trim() || 'Unknown';
    const cur = byLang.get(lang) ?? { bot: 0, esc: 0 };
    cur.bot += 1;
    if (e.userId) {
      const list = byUserTs.get(e.userId) ?? [];
      for (const o of list) {
        if (!o.isBot && o.ts > e.ts && o.ts <= e.ts + MS_2H) {
          cur.esc += 1;
          break;
        }
      }
    }
    byLang.set(lang, cur);
  }
  const containmentByLanguage = [...byLang.entries()]
    .map(([language, v]) => ({
      language,
      rate: v.bot ? 100 - safePct(v.esc, v.bot) : 0,
      volume: v.bot,
    }))
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 15);

  const languageTable = containmentByLanguage.slice(0, 12).map((row) => {
    const topCat = topEscalationCategories[0]?.category ?? '—';
    return {
      language: row.language,
      botVolume: row.volume,
      containmentPct: row.rate,
      topFailureReason: topCat,
    };
  });

  return {
    containmentRate,
    escalationRate,
    botVolume,
    fteHoursSaved,
    topEscalationCategories,
    containmentByLanguage,
    languageTable,
  };
}

function buildSection3(_enriched: EnrichedRow[], human: EnrichedRow[]): Section3Correlation {
  const labels = [
    'Handle Time',
    'Reply Time',
    'Speed of Answer',
    'Waiting Time',
    'Service Level',
    'CSAT',
    'DSAT',
    'Repeat 72h',
  ];
  const vecs: number[][] = [[], [], [], [], [], [], [], []];
  for (const e of human) {
    const r = e.row;
    if (r.handleTime == null || r.replyTime == null || r.speedOfAnswer == null || r.waitingTime == null) continue;
    vecs[0].push(r.handleTime);
    vecs[1].push(r.replyTime);
    vecs[2].push(r.speedOfAnswer);
    vecs[3].push(r.waitingTime);
    vecs[4].push(r.serviceLevel === 'In SL' ? 1 : 0);
    vecs[5].push(r.sentiment === 'CSAT' ? 1 : 0);
    vecs[6].push(r.sentiment === 'DSAT' ? 1 : 0);
    vecs[7].push(e.repeat72 ? 1 : 0);
  }
  const n = labels.length;
  const matrix: (number | null)[][] = [];
  for (let i = 0; i < n; i++) {
    const row: (number | null)[] = [];
    for (let j = 0; j < n; j++) {
      row.push(i === j ? 1 : pearson(vecs[i], vecs[j]));
    }
    matrix.push(row);
  }

  const decile = (xs: number[], ys: number[], yPct: (y: number) => number) => {
    if (xs.length < 10) return [];
    const pairs = xs.map((x, i) => ({ x, y: ys[i] }));
    pairs.sort((a, b) => a.x - b.x);
    const out: { x: number; y: number; n: number }[] = [];
    const bin = Math.max(1, Math.floor(pairs.length / 10));
    for (let b = 0; b < 10; b++) {
      const slice = pairs.slice(b * bin, b === 9 ? undefined : (b + 1) * bin);
      if (!slice.length) continue;
      const mx = mean(slice.map((p) => p.x)) ?? 0;
      const my = mean(slice.map((p) => p.y)) ?? 0;
      const yRate = yPct(my);
      out.push({ x: mx, y: yRate, n: slice.length });
    }
    return out;
  };

  const hSubset = human.filter(
    (e) =>
      e.row.handleTime != null &&
      ['CSAT', 'DSAT', 'Neutral'].includes(e.row.sentiment),
  );
  const ahtVsCsat = decile(
    hSubset.map((e) => e.row.handleTime!),
    hSubset.map((e) => (e.row.sentiment === 'CSAT' ? 1 : 0)),
    (m) => 100 * m,
  );

  const rSubset = human.filter(
    (e) => e.row.replyTime != null && ['CSAT', 'DSAT', 'Neutral'].includes(e.row.sentiment),
  );
  const replyVsCsat = decile(
    rSubset.map((e) => e.row.replyTime!),
    rSubset.map((e) => (e.row.sentiment === 'CSAT' ? 1 : 0)),
    (m) => 100 * m,
  );

  const wSubset = human.filter(
    (e) => e.row.waitingTime != null && ['CSAT', 'DSAT', 'Neutral'].includes(e.row.sentiment),
  );
  const waitVsDsat = decile(
    wSubset.map((e) => e.row.waitingTime!),
    wSubset.map((e) => (e.row.sentiment === 'DSAT' ? 1 : 0)),
    (m) => 100 * m,
  );

  return {
    labels,
    matrix,
    decileScatter: {
      ahtVsCsat,
      replyVsCsat,
      waitVsDsat,
    },
  };
}

function buildSection4(enriched: EnrichedRow[]): Section4Dsat {
  const dsatRows = enriched.filter((e) => e.row.sentiment === 'DSAT');
  const sunburstNodes: { name: string; value: number; fill?: string }[] = [];
  const tree = new Map<string, number>();
  for (const e of dsatRows) {
    const cat = (e.row.contactCategory || 'Root').trim() || 'Root';
    const reason = (e.row.contactReason || 'Reason').trim() || 'Reason';
    const det = (e.row.reasonDetails || 'Details').trim() || 'Details';
    const k1 = cat;
    const k2 = `${cat}||${reason}`;
    const k3 = `${cat}||${reason}||${det}`;
    tree.set(k1, (tree.get(k1) ?? 0) + 1);
    tree.set(k2, (tree.get(k2) ?? 0) + 1);
    tree.set(k3, (tree.get(k3) ?? 0) + 1);
  }
  for (const [k, v] of tree) {
    sunburstNodes.push({ name: k, value: v });
  }

  const reasonCounts = new Map<string, number>();
  for (const e of dsatRows) {
    const r = (e.row.contactReason || 'Unknown').trim() || 'Unknown';
    reasonCounts.set(r, (reasonCounts.get(r) ?? 0) + 1);
  }
  const totalDsat = dsatRows.length || 1;
  const sortedReasons = [...reasonCounts.entries()].sort((a, b) => b[1] - a[1]);
  let cum = 0;
  const paretoReasons = sortedReasons.slice(0, 10).map(([reason, count]) => {
    cum += count;
    return { reason, count, cumPct: safePct(cum, totalDsat) };
  });

  const hourDowDsat: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  const hourDowTot: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const e of enriched) {
    hourDowTot[e.dow][e.hour] += 1;
    if (e.row.sentiment === 'DSAT') hourDowDsat[e.dow][e.hour] += 1;
  }
  const hourDowRate = hourDowTot.map((row, dow) =>
    row.map((t, h) => (t ? safePct(hourDowDsat[dow][h], t) : 0)),
  );

  const tsList = enriched.map((e) => e.ts);
  const maxTs = tsList.length ? Math.max(...tsList) : 0;
  const week = 7 * 86_400_000;
  const thisStart = maxTs - week;
  const prevStart = maxTs - 2 * week;
  const catVol = new Map<string, { cur: number; prev: number; curCsat: number; prevCsat: number }>();
  for (const e of enriched) {
    const cat = (e.row.contactCategory || 'Unknown').trim() || 'Unknown';
    const c = catVol.get(cat) ?? { cur: 0, prev: 0, curCsat: 0, prevCsat: 0 };
    if (e.ts >= thisStart) {
      c.cur += 1;
      if (e.row.sentiment === 'CSAT') c.curCsat += 1;
    } else if (e.ts >= prevStart && e.ts < thisStart) {
      c.prev += 1;
      if (e.row.sentiment === 'CSAT') c.prevCsat += 1;
    }
    catVol.set(cat, c);
  }
  const hasWow = maxTs > 0 && tsList.some((t) => t < thisStart);
  const points = [...catVol.entries()]
    .filter(([, v]) => v.cur + v.prev > 0)
    .map(([category, v]) => {
      const volWowPct = v.prev ? safePct(v.cur - v.prev, v.prev) : v.cur ? 100 : 0;
      const csatCur = safePct(v.curCsat, v.cur);
      const csatPrev = safePct(v.prevCsat, v.prev);
      const csatWowPct = csatPrev ? csatCur - csatPrev : 0;
      const flag = volWowPct > 0 && csatWowPct < 0;
      return { category, volWowPct, csatWowPct, volume: v.cur, flag };
    })
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 40);

  return {
    sunburstNodes,
    paretoReasons,
    hourDowDsat: hourDowRate,
    quadrant: { points, hasWow },
  };
}

function buildSection5(human: EnrichedRow[]): Section5Percentiles {
  const pick = (fn: (e: EnrichedRow) => number | null) => human.map(fn);
  const overall = [
    { metric: 'Reply Time', ...pctRow(pick((e) => e.row.replyTime)) },
    { metric: 'Handle Time', ...pctRow(pick((e) => e.row.handleTime)) },
    { metric: 'Speed of Answer', ...pctRow(pick((e) => e.row.speedOfAnswer)) },
    { metric: 'Waiting Time', ...pctRow(pick((e) => e.row.waitingTime)) },
  ];
  const rt = sortedNums(pick((e) => e.row.replyTime));
  const replyLines = {
    p50: percentile(rt, 0.5),
    p90: percentile(rt, 0.9),
    p95: percentile(rt, 0.95),
  };
  const binW = 30;
  const replyHistogram: { bucketStart: number; bucketEnd: number; count: number }[] = [];
  if (rt.length) {
    const max = rt[rt.length - 1];
    for (let s = 0; s <= max; s += binW) {
      const c = rt.filter((x) => x >= s && x < s + binW).length;
      replyHistogram.push({ bucketStart: s, bucketEnd: s + binW, count: c });
    }
  }

  const langCounts = new Map<string, number>();
  for (const e of human) {
    const l = (e.row.language || '').trim() || 'Unknown';
    langCounts.set(l, (langCounts.get(l) ?? 0) + 1);
  }
  const topLangs = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([l]) => l);
  const catCounts = new Map<string, number>();
  for (const e of human) {
    const c = (e.row.contactCategory || '').trim() || 'Unknown';
    catCounts.set(c, (catCounts.get(c) ?? 0) + 1);
  }
  const topCats = [...catCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([c]) => c);

  const byLanguage = topLangs.map((language) => ({
    language,
    rows: METRICS.map((metric) => {
      const subset = human.filter((e) => (e.row.language || '').trim() === language);
      const fn =
        metric === 'Handle Time'
          ? (e: EnrichedRow) => e.row.handleTime
          : metric === 'Reply Time'
            ? (e: EnrichedRow) => e.row.replyTime
            : metric === 'Speed of Answer'
              ? (e: EnrichedRow) => e.row.speedOfAnswer
              : (e: EnrichedRow) => e.row.waitingTime;
      return { metric, ...pctRow(subset.map(fn)) };
    }),
  }));

  const byCategory = topCats.map((category) => ({
    category,
    rows: METRICS.map((metric) => {
      const subset = human.filter((e) => (e.row.contactCategory || '').trim() === category);
      const fn =
        metric === 'Handle Time'
          ? (e: EnrichedRow) => e.row.handleTime
          : metric === 'Reply Time'
            ? (e: EnrichedRow) => e.row.replyTime
            : metric === 'Speed of Answer'
              ? (e: EnrichedRow) => e.row.speedOfAnswer
              : (e: EnrichedRow) => e.row.waitingTime;
      return { metric, ...pctRow(subset.map(fn)) };
    }),
  }));

  return { overall, byLanguage, byCategory, replyHistogram, replyLines };
}

function buildSection6(enriched: EnrichedRow[]): Section6Heatmaps {
  const W = 7;
  const H = 24;
  const vol: number[][] = Array.from({ length: W }, () => Array(H).fill(0));
  const slNum: number[][] = Array.from({ length: W }, () => Array(H).fill(0));
  const slDen: number[][] = Array.from({ length: W }, () => Array(H).fill(0));
  const csatNum: number[][] = Array.from({ length: W }, () => Array(H).fill(0));
  const csatDen: number[][] = Array.from({ length: W }, () => Array(H).fill(0));
  const botNum: number[][] = Array.from({ length: W }, () => Array(H).fill(0));
  const botDen: number[][] = Array.from({ length: W }, () => Array(H).fill(0));
  const botEsc: number[][] = Array.from({ length: W }, () => Array(H).fill(0));

  const byUserTs = new Map<string, { ts: number; isBot: boolean }[]>();
  for (const e of enriched) {
    if (!e.userId) continue;
    const list = byUserTs.get(e.userId) ?? [];
    list.push({ ts: e.ts, isBot: e.isBot });
    byUserTs.set(e.userId, list);
  }

  for (const e of enriched) {
    const { dow, hour } = e;
    vol[dow][hour] += 1;
    if (e.row.serviceLevel === 'In SL' || e.row.serviceLevel === 'Out of SL') {
      slDen[dow][hour] += 1;
      if (e.row.serviceLevel === 'In SL') slNum[dow][hour] += 1;
    }
    if (['CSAT', 'DSAT', 'Neutral'].includes(e.row.sentiment)) {
      csatDen[dow][hour] += 1;
      if (e.row.sentiment === 'CSAT') csatNum[dow][hour] += 1;
    }
    botDen[dow][hour] += 1;
    if (e.isBot) {
      botNum[dow][hour] += 1;
      let esc = false;
      const list = byUserTs.get(e.userId) ?? [];
      for (const o of list) {
        if (!o.isBot && o.ts > e.ts && o.ts <= e.ts + MS_2H) {
          esc = true;
          break;
        }
      }
      if (esc) botEsc[dow][hour] += 1;
    }
  }

  const serviceLevelPct = vol.map((_, d) =>
    vol[0].map((_, h) => (slDen[d][h] ? safePct(slNum[d][h], slDen[d][h]) : 0)),
  );
  const csatPct = vol.map((_, d) =>
    vol[0].map((_, h) => (csatDen[d][h] ? safePct(csatNum[d][h], csatDen[d][h]) : 0)),
  );
  const botContainmentPct = vol.map((_, d) =>
    vol[0].map((_, h) => {
      const b = botNum[d][h];
      if (!b) return 100;
      return 100 - safePct(botEsc[d][h], b);
    }),
  );

  const cellBotShare: number[] = [];
  for (let d = 0; d < W; d++) {
    for (let h = 0; h < H; h++) {
      cellBotShare.push(botDen[d][h] ? botNum[d][h] / botDen[d][h] : 0);
    }
  }
  const teamAvgBotShare = mean(cellBotShare) ?? 0;
  const botShareStd = stdSample(cellBotShare) ?? 0;
  const threshold = teamAvgBotShare + botShareStd;
  const staffingGaps: { dow: number; hour: number; botShare: number; threshold: number }[] = [];
  for (let d = 0; d < W; d++) {
    for (let h = 0; h < H; h++) {
      const share = botDen[d][h] ? botNum[d][h] / botDen[d][h] : 0;
      if (share > threshold && botDen[d][h] >= 5) {
        staffingGaps.push({ dow: d, hour: h, botShare: share, threshold });
      }
    }
  }
  staffingGaps.sort((a, b) => b.botShare - a.botShare);

  return {
    volume: vol,
    serviceLevelPct,
    csatPct,
    botContainmentPct,
    staffingGaps,
    teamAvgBotShare,
    botShareStd: botShareStd,
  };
}

function buildSection7(_enriched: EnrichedRow[], human: EnrichedRow[]): Section7Agents {
  const MS_24H = 86_400_000;
  const byUser = new Map<string, { ts: number; op: string }[]>();
  for (const e of human) {
    const op = (e.row.operator || '').trim();
    if (!e.userId || !op) continue;
    const list = byUser.get(e.userId) ?? [];
    list.push({ ts: e.ts, op });
    byUser.set(e.userId, list);
  }
  let handoffUsers = 0;
  let handoffEligible = 0;
  for (const list of byUser.values()) {
    list.sort((a, b) => a.ts - b.ts);
    handoffEligible += 1;
    let multi = false;
    for (let i = 0; i < list.length; i++) {
      const ops = new Set<string>();
      for (let j = i; j < list.length && list[j].ts - list[i].ts <= MS_24H; j++) {
        ops.add(list[j].op);
      }
      if (ops.size >= 2) {
        multi = true;
        break;
      }
    }
    if (multi) handoffUsers += 1;
  }
  const handoffRate = safePct(handoffUsers, Math.max(1, handoffEligible));

  const strata = new Map<string, { csat: number; n: number }>();
  for (const e of human) {
    const k = `${(e.row.contactCategory || '').trim()}|${(e.row.language || '').trim()}`;
    const c = strata.get(k) ?? { csat: 0, n: 0 };
    c.n += 1;
    if (e.row.sentiment === 'CSAT') c.csat += 1;
    strata.set(k, c);
  }
  const stratumRate = new Map<string, number>();
  for (const [k, v] of strata) {
    stratumRate.set(k, safePct(v.csat, v.n));
  }
  const globalCsat = safePct(
    human.filter((e) => e.row.sentiment === 'CSAT').length,
    human.filter((e) => ['CSAT', 'DSAT', 'Neutral'].includes(e.row.sentiment)).length,
  );

  const byAgent = new Map<
    string,
    { vol: number; csat: number; sent: number; exp: number }
  >();
  for (const e of human) {
    const op = (e.row.operator || '').trim();
    if (!op) continue;
    const k = `${(e.row.contactCategory || '').trim()}|${(e.row.language || '').trim()}`;
    const r = stratumRate.get(k) ?? globalCsat;
    const cur = byAgent.get(op) ?? { vol: 0, csat: 0, sent: 0, exp: 0 };
    cur.vol += 1;
    if (['CSAT', 'DSAT', 'Neutral'].includes(e.row.sentiment)) cur.sent += 1;
    if (e.row.sentiment === 'CSAT') cur.csat += 1;
    cur.exp += r / 100;
    byAgent.set(op, cur);
  }

  const normalizedCsat = [...byAgent.entries()]
    .map(([agent, v]) => {
      const rawCsat = safePct(v.csat, v.sent);
      const expected = v.vol ? (v.exp / v.vol) * 100 : rawCsat;
      const normalized = expected > 0 ? (rawCsat / expected) * globalCsat : rawCsat;
      return {
        agent,
        rawCsat,
        normalizedCsat: normalized,
        delta: normalized - rawCsat,
        volume: v.vol,
      };
    })
    .filter((x) => x.volume >= 3)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 80);

  const rawCsats = normalizedCsat.map((x) => x.rawCsat);
  const ahts = normalizedCsat.map((x) => {
    const subset = human.filter((e) => (e.row.operator || '').trim() === x.agent);
    const ht = subset.map((e) => e.row.handleTime).filter((t): t is number => t != null);
    return mean(ht) ?? 0;
  });
  const mC = mean(rawCsats) ?? 0;
  const sC = stdSample(rawCsats) ?? 1;
  const mA = mean(ahts) ?? 0;
  const sA = stdSample(ahts) ?? 1;
  const zScatter = normalizedCsat.map((x, i) => ({
    agent: x.agent,
    zCsat: zscore(x.rawCsat, mC, sC),
    zAht: zscore(ahts[i], mA, sA),
    volume: x.volume,
  }));

  return { handoffRate, normalizedCsat, zScatter };
}

function buildSection8(enriched: EnrichedRow[], teamRepeat72: number): Section8Geo {
  const byCity = new Map<string, { vol: number; r72: number; nUser: number }>();
  for (const e of enriched) {
    const city = (e.row.city || 'Unknown').trim() || 'Unknown';
    const cur = byCity.get(city) ?? { vol: 0, r72: 0, nUser: 0 };
    cur.vol += 1;
    if (e.repeat72) cur.r72 += 1;
    byCity.set(city, cur);
  }
  const cityTable = [...byCity.entries()]
    .map(([city, v]) => {
      const repeat72 = safePct(v.r72, v.vol);
      const delta = repeat72 - teamRepeat72;
      return {
        city,
        volume: v.vol,
        repeat72,
        teamRepeat72: teamRepeat72,
        delta,
        highlight: repeat72 > 2 * teamRepeat72 && v.vol >= 10,
      };
    })
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 60);

  const reasonDriverPassenger: { reason: string; driverRate: number; passengerRate: number }[] = [];
  const byReasonDp = new Map<string, { dVol: number; dRep: number; pVol: number; pRep: number }>();
  for (const e of enriched) {
    const reason = (e.row.contactReason || 'Unknown').trim() || 'Unknown';
    const w = (e.row.whoContacts || '').toLowerCase();
    const isDriver = w.includes('driver');
    const isPassenger = w.includes('passenger');
    if (!isDriver && !isPassenger) continue;
    const cur = byReasonDp.get(reason) ?? { dVol: 0, dRep: 0, pVol: 0, pRep: 0 };
    if (isDriver) {
      cur.dVol += 1;
      if (e.repeat72) cur.dRep += 1;
    }
    if (isPassenger) {
      cur.pVol += 1;
      if (e.repeat72) cur.pRep += 1;
    }
    byReasonDp.set(reason, cur);
  }
  for (const [reason, v] of byReasonDp) {
    if (v.dVol + v.pVol < 5) continue;
    reasonDriverPassenger.push({
      reason,
      driverRate: safePct(v.dRep, v.dVol),
      passengerRate: safePct(v.pRep, v.pVol),
    });
  }
  reasonDriverPassenger.sort((a, b) => b.driverRate + b.passengerRate - (a.driverRate + a.passengerRate));
  reasonDriverPassenger.splice(15);

  const langCounts = new Map<string, number>();
  const catCounts = new Map<string, number>();
  for (const e of enriched) {
    langCounts.set((e.row.language || '').trim() || 'Unknown', (langCounts.get((e.row.language || '').trim() || 'Unknown') ?? 0) + 1);
    catCounts.set((e.row.contactCategory || '').trim() || 'Unknown', (catCounts.get((e.row.contactCategory || '').trim() || 'Unknown') ?? 0) + 1);
  }
  const topLanguages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([l]) => l);
  const topCategories = [...catCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([c]) => c);

  const langCatDsat: { language: string; category: string; dsatPct: number; volume: number }[] = [];
  for (const lang of topLanguages) {
    for (const cat of topCategories) {
      const slice = enriched.filter(
        (e) =>
          (e.row.language || '').trim() === lang && (e.row.contactCategory || '').trim() === cat,
      );
      if (!slice.length) continue;
      const ds = slice.filter((e) => e.row.sentiment === 'DSAT').length;
      const sent = slice.filter((e) => ['CSAT', 'DSAT', 'Neutral'].includes(e.row.sentiment)).length;
      langCatDsat.push({
        language: lang,
        category: cat,
        dsatPct: safePct(ds, sent),
        volume: slice.length,
      });
    }
  }

  return { cityTable, reasonDriverPassenger, langCatDsat, topLanguages, topCategories };
}
