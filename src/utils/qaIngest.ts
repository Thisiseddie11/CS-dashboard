import Papa from 'papaparse';
import type {
  QaAutomationKind,
  QaCommentTier,
  QaCriterionKey,
  QaRow,
  QaReviewerSource,
} from '../types/qa';
import { QA_CRITERION_KEYS } from '../types/qa';

type RawRow = Record<string, string>;

/** Headers that exist in the template but should never be mapped (always empty in your export). */
const DROPPED_HEADER_SNIPPETS = [
  'legal issues',
  'csat request',
  'not related to the request',
  'pro-active actions',
  'structure of the dialogue',
  'professional manner',
  'contain empathy',
  'adapt messages',
  'interval between messages',
  'grammatical errors',
  'dialing timing',
  'documentation accuracy',
  'unfulfillable promises',
  'conversation termination',
  'greetings',
  'active listening',
  'forbidden',
  'wording',
  'ticket actions',
  'measures & explanations',
  'summary of call',
  'attempt to call',
  'macroregion',
  'group lead',
];

function normHeader(h: string): string {
  return h.replace(/\s+/g, ' ').trim().toLowerCase();
}

function stripRef(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  if (!s) return null;
  if (/^#ref!/i.test(s)) return null;
  return s;
}

function parseInt01(v: unknown): 0 | 1 | null {
  const s = stripRef(v);
  if (s == null) return null;
  const n = Number(s);
  if (n === 0) return 0;
  if (n === 1) return 1;
  return null;
}

function parseScore(v: unknown): number | null {
  const s = stripRef(v);
  if (s == null) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function parseDate(v: unknown): Date | null {
  const s = stripRef(v);
  if (s == null) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function regionFromCountry(country: string | null): { region: string | null; macroregion: string | null } {
  if (!country) return { region: null, macroregion: null };
  const c = country.toLowerCase();
  if (c.includes('morocco') || c.includes('algeria')) {
    return { region: 'MENA-West', macroregion: 'MENA' };
  }
  if (c.includes('ivory') || c.includes('côte') || c.includes('cote d')) {
    return { region: 'Francophone Africa', macroregion: 'Africa' };
  }
  return { region: null, macroregion: null };
}

export function classifyCommentTier(comment: string | null): QaCommentTier {
  if (!comment) return 'other';
  const t = comment.trim().toLowerCase();
  if (/^excellent/.test(t) || t === 'excellent!') return 'excellent';
  if (t.includes('please take care') || t.includes('take care about')) return 'good_with_notes';
  if (t.startsWith('good') && t.includes('but')) return 'good_with_notes';
  if (t === 'good' || /^good[,.\s]/i.test(comment.trim())) return 'good';
  if (t.includes('attention') || t.includes('improve') || t.includes('please review')) return 'needs_attention';
  return 'other';
}

function reviewerSourceFromEmail(email: string | null): QaReviewerSource {
  const e = email?.trim().toLowerCase() ?? '';
  return e === 'automation' ? 'automation' : 'human';
}

/** Comment (BE) prefix — automated QA, no-tag rule. */
export const QA_AUTO_COMMENT_PREFIX_NO_TAGS =
  'This score comes from an automated extract. According to the announcement, all chats without a tag will automatically receive a score of 0';

/** Comment prefix — automated QA, wrong escalation (ASCII quotes; curly quotes normalized before match). */
export const QA_AUTO_COMMENT_PREFIX_WRONG_ESCALATION =
  'This score comes from an automated second-line extract marked as "Incorrect Escalation."';

function normalizeCommentQuotes(s: string): string {
  return s.replace(/\u201c/g, '"').replace(/\u201d/g, '"');
}

/**
 * Classify automation rows using the **Comment** column only (reviewer = automation).
 * Prefix match after trim; full sentence in file may be longer.
 */
export function inferAutomationKind(
  source: QaReviewerSource,
  comment: string | null,
): QaAutomationKind {
  if (source === 'human') return 'human';
  const trimmed = (comment ?? '').trim();
  if (!trimmed) return 'automation_other';
  if (trimmed.startsWith(QA_AUTO_COMMENT_PREFIX_NO_TAGS)) return 'no_tags_chat';
  const norm = normalizeCommentQuotes(trimmed);
  const escPrefix = normalizeCommentQuotes(QA_AUTO_COMMENT_PREFIX_WRONG_ESCALATION);
  if (norm.startsWith(escPrefix)) return 'incorrect_escalation';
  return 'automation_other';
}

function isDroppedHeader(norm: string): boolean {
  if (norm === 'region' || norm === 'macroregion' || norm === 'group lead') return true;
  return DROPPED_HEADER_SNIPPETS.some((frag) => norm.includes(frag));
}

/** Criterion headers → internal keys (order: specific phrases before short tokens). */
const CRITERION_RULES: { match: (norm: string) => boolean; key: QaCriterionKey }[] = [
  { match: (n) => n.includes('escalation') && (n.includes('2nd') || n.includes('second') || n.includes('fintech')), key: 'escalation2ndLine' },
  { match: (n) => n.includes('acknowledge'), key: 'acknowledgeIssue' },
  { match: (n) => n.includes('internal tools'), key: 'internalTools' },
  { match: (n) => n.includes('history of chats'), key: 'historyOfChats' },
  { match: (n) => n.includes('article') && n.includes('kb'), key: 'articleInKb' },
  { match: (n) => n === 'solution', key: 'solution' },
  { match: (n) => n.includes('external actions'), key: 'externalActions' },
  { match: (n) => n.includes('escalating im'), key: 'escalatingIm' },
  { match: (n) => n.includes('rudeness'), key: 'rudeness' },
  { match: (n) => n === 'compliance', key: 'compliance' },
  { match: (n) => n.includes('internal actions'), key: 'internalActions' },
  { match: (n) => n === 'role', key: 'critRole' },
  { match: (n) => n.includes('reason details'), key: 'critReasonDetails' },
  { match: (n) => n.includes('handling flow'), key: 'handlingFlow' },
  { match: (n) => n.includes('unnecessary requests'), key: 'unnecessaryRequests' },
  { match: (n) => n.includes('pauses between'), key: 'pausesBetweenReplies' },
  { match: (n) => n.includes('template doubling'), key: 'templateDoubling' },
  { match: (n) => n.includes('relevant template'), key: 'relevantTemplateUsage' },
  { match: (n) => n.includes('dialogue structure'), key: 'dialogueStructure' },
  { match: (n) => n.includes('tone of voice') || n.includes('tone of communication'), key: 'toneOfVoice' },
];

function mapHeaders(headers: string[]): {
  map: Record<string, string>;
  warnings: string[];
} {
  const warnings: string[] = [];
  const normList = headers.map((h) => normHeader(h));
  const used = new Set<number>();
  const map: Record<string, string> = {};

  const assign = (idx: number, logical: string) => {
    if (used.has(idx)) return;
    used.add(idx);
    map[headers[idx]] = logical;
  };

  const verticalIdx: number[] = [];
  normList.forEach((n, i) => {
    if (n === 'vertical' || /^vertical_\d+$/.test(n)) verticalIdx.push(i);
  });
  if (verticalIdx.length >= 1) assign(verticalIdx[0], 'vertical');
  if (verticalIdx.length >= 2) assign(verticalIdx[1], 'critVertical');
  if (verticalIdx.length > 2) {
    warnings.push(`Multiple "Vertical" columns (${verticalIdx.length}); using first two as field + criterion.`);
  }

  const categoryIdx: number[] = [];
  normList.forEach((n, i) => {
    if (n === 'category' || /^category_\d+$/.test(n)) categoryIdx.push(i);
  });
  if (categoryIdx.length >= 1) assign(categoryIdx[0], 'category');
  if (categoryIdx.length >= 2) assign(categoryIdx[1], 'critCategory');
  if (categoryIdx.length > 2) {
    warnings.push(`Multiple "Category" columns (${categoryIdx.length}); using first two as field + criterion.`);
  }

  const staticPairs: [string, string][] = [
    ['review date', 'reviewDate'],
    ['reviewer email', 'reviewerEmail'],
    ['request id', 'requestId'],
    ['request close date', 'requestCloseDate'],
    ['who contacts', 'whoContacts'],
    ['agent email', 'agentEmail'],
    ['country', 'country'],
    ['details', 'details'],
    ['comment', 'comment'],
    ['score', 'score'],
    ['euc', 'euc'],
    ['bc', 'bc'],
    ['lc', 'lc'],
    ['soft', 'soft'],
    ['repeat', 'repeat'],
    ['channel', 'channel'],
    ['source', 'source'],
  ];

  for (let i = 0; i < normList.length; i++) {
    if (used.has(i)) continue;
    const n = normList[i];
    if (isDroppedHeader(n)) {
      used.add(i);
      continue;
    }
    const sp = staticPairs.find(([k]) => n === k || n.replace(/_/g, ' ') === k);
    if (sp) {
      assign(i, sp[1]);
    }
  }

  for (let i = 0; i < normList.length; i++) {
    if (used.has(i)) continue;
    const n = normList[i];
    if (isDroppedHeader(n)) {
      used.add(i);
      continue;
    }
    if (n === 'reason') assign(i, 'reason');
  }

  const critAssigned = new Set<QaCriterionKey>();

  for (let i = 0; i < normList.length; i++) {
    if (used.has(i)) continue;
    const n = normList[i];
    if (isDroppedHeader(n)) {
      used.add(i);
      continue;
    }
    if (n === 'contact reason' && !critAssigned.has('critContactReason')) {
      critAssigned.add('critContactReason');
      assign(i, 'crit:critContactReason');
    }
  }

  for (let i = 0; i < normList.length; i++) {
    if (used.has(i)) continue;
    const n = normList[i];
    if (isDroppedHeader(n)) {
      used.add(i);
      continue;
    }
    const rule = CRITERION_RULES.find((r) => r.match(n));
    if (rule && !critAssigned.has(rule.key)) {
      critAssigned.add(rule.key);
      assign(i, `crit:${rule.key}`);
    }
  }

  return { map, warnings };
}

function rowToQaRow(raw: RawRow, headerMap: Record<string, string>): QaRow {
  const get = (logical: string): string | null => {
    for (const [csvKey, log] of Object.entries(headerMap)) {
      if (log === logical) {
        const v = raw[csvKey];
        if (logical === 'details') return stripRef(v) ?? null;
        return stripRef(v);
      }
    }
    return null;
  };

  const getCrit = (key: QaCriterionKey): 0 | 1 | null => {
    for (const [csvKey, log] of Object.entries(headerMap)) {
      if (log === `crit:${key}`) return parseInt01(raw[csvKey]);
    }
    return null;
  };

  const criteria = {} as Record<QaCriterionKey, 0 | 1 | null>;
  for (const k of QA_CRITERION_KEYS) {
    criteria[k] = getCrit(k);
  }

  const country = get('country');
  const { region, macroregion } = regionFromCountry(country);
  const reviewerEmail = get('reviewerEmail');
  const reviewerSource = reviewerSourceFromEmail(reviewerEmail);
  const comment = get('comment');
  const rawDetails = get('details');
  const details = rawDetails && rawDetails.length > 0 ? rawDetails : null;

  return {
    reviewDate: parseDate(get('reviewDate')),
    reviewerEmail,
    reviewerSource,
    automationKind: inferAutomationKind(reviewerSource, comment),
    requestId: get('requestId'),
    requestCloseDate: parseDate(get('requestCloseDate')),
    whoContacts: get('whoContacts'),
    vertical: get('vertical'),
    category: get('category'),
    reason: get('reason'),
    details,
    agentEmail: get('agentEmail'),
    country,
    region,
    macroregion,
    criteria,
    comment,
    commentTier: classifyCommentTier(comment),
    score: parseScore(get('score')),
    euc: parseInt01(get('euc')),
    bc: parseInt01(get('bc')),
    lc: parseInt01(get('lc')),
    soft: parseInt01(get('soft')),
    repeat: parseInt01(get('repeat')),
    channel: get('channel'),
    source: get('source'),
  };
}

export interface QaParseResult {
  rows: QaRow[];
  warnings: string[];
  errors: string[];
}

/** Coerce Excel cell values to strings for the same pipeline as CSV. */
function coerceExcelRow(obj: Record<string, unknown>): RawRow {
  const out: RawRow = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v == null || v === '') out[k] = '';
    else if (typeof v === 'number') out[k] = Number.isFinite(v) ? String(v) : '';
    else if (v instanceof Date) out[k] = v.toISOString();
    else out[k] = String(v).trim();
  }
  return out;
}

export function ingestQaRows(headers: string[], rawRows: RawRow[], parseErrors: string[] = []): QaParseResult {
  const errors = [...parseErrors];
  if (headers.length === 0 || rawRows.length === 0) {
    return {
      rows: [],
      warnings: [],
      errors: errors.length ? errors : ['No data rows found in the file.'],
    };
  }
  const { map, warnings } = mapHeaders(headers);
  const rows: QaRow[] = [];
  for (const raw of rawRows) {
    if (!raw || Object.keys(raw).length === 0) continue;
    rows.push(rowToQaRow(raw, map));
  }
  return { rows, warnings, errors };
}

export function parseQaCsvFile(file: File): Promise<QaParseResult> {
  return new Promise((resolve) => {
    const errors: string[] = [];
    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
      complete(results) {
        if (results.errors.length) {
          new Set(results.errors.map((e) => e.message)).forEach((m) => errors.push(m));
        }
        const headers = results.meta.fields ?? [];
        const rawRows = (results.data ?? []).filter(Boolean) as RawRow[];
        if (headers.length === 0 || rawRows.length === 0) {
          resolve(ingestQaRows([], [], errors.length ? errors : ['Empty QA CSV']));
          return;
        }
        resolve(ingestQaRows(headers, rawRows, errors));
      },
      error(err: Error) {
        resolve({ rows: [], warnings: [], errors: [err.message] });
      },
    });
  });
}

async function parseQaXlsxFile(file: File): Promise<QaParseResult> {
  try {
    const XLSX = await import('xlsx');
    const buf = await file.arrayBuffer();
    // cellDates: Excel date serials become Date objects / readable strings in JSON
    const wb = XLSX.read(buf, { type: 'array', cellDates: true, cellNF: false, cellText: false });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) {
      return { rows: [], warnings: [], errors: ['Workbook has no sheets.'] };
    }
    const sheet = wb.Sheets[sheetName];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
      raw: false,
    });
    if (!json.length) {
      return { rows: [], warnings: [], errors: ['First sheet is empty.'] };
    }
    const headers = Object.keys(json[0] ?? {});
    const rawRows = json.map((o) => coerceExcelRow(o));
    return ingestQaRows(headers, rawRows, []);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to read Excel file.';
    return { rows: [], warnings: [], errors: [msg] };
  }
}

/** Accept `.csv`, `.xlsx`, or `.xls` (first sheet). */
export async function parseQaFile(file: File): Promise<QaParseResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    return parseQaXlsxFile(file);
  }
  return parseQaCsvFile(file);
}
