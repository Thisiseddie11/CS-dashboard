import type { RawRow, NormalizedRow } from '../types';
import { COLUMN_MAP } from '../config/columnMapping';

type FieldResolver = Record<string, string>;

function buildFieldResolver(headers: string[]): FieldResolver {
  const resolver: FieldResolver = {};
  const lowerHeaders = headers.map(h => h.trim().toLowerCase());

  for (const [field, variants] of Object.entries(COLUMN_MAP)) {
    for (const variant of variants) {
      const idx = lowerHeaders.indexOf(variant.toLowerCase());
      if (idx !== -1) {
        resolver[field] = headers[idx].trim();
        break;
      }
    }
  }
  return resolver;
}

function parseTimeToSeconds(val: string | undefined | null): number | null {
  if (!val || val.trim() === '') return null;
  const clean = val.trim();
  const parts = clean.split(':');
  if (parts.length === 3) {
    const [h, m, s] = parts.map(Number);
    if ([h, m, s].some(isNaN)) return null;
    return h * 3600 + m * 60 + s;
  }
  if (parts.length === 2) {
    const [m, s] = parts.map(Number);
    if ([m, s].some(isNaN)) return null;
    return m * 60 + s;
  }
  return null;
}

function parseDate(val: string | undefined | null): Date | null {
  if (!val || val.trim() === '') return null;
  const clean = val.trim();

  // DD/MM/YYYY
  const slashParts = clean.split('/');
  if (slashParts.length === 3) {
    const [d, m, y] = slashParts.map(Number);
    if (![d, m, y].some(isNaN)) {
      return new Date(y, m - 1, d);
    }
  }

  // DD/MM/YYYY HH:MM:SS
  const spaceIdx = clean.indexOf(' ');
  if (spaceIdx > 0) {
    const datePart = clean.substring(0, spaceIdx);
    const timePart = clean.substring(spaceIdx + 1);
    const dp = datePart.split('/');
    if (dp.length === 3) {
      const [d, m, y] = dp.map(Number);
      const tp = timePart.split(':').map(Number);
      if (![d, m, y].some(isNaN) && tp.length >= 2) {
        return new Date(y, m - 1, d, tp[0] || 0, tp[1] || 0, tp[2] || 0);
      }
    }
  }

  // ISO fallback
  const iso = new Date(clean);
  return isNaN(iso.getTime()) ? null : iso;
}

function get(row: RawRow, resolver: FieldResolver, field: string): string {
  const csvCol = resolver[field];
  if (!csvCol) return '';
  return (row[csvCol] ?? '').trim();
}

export function resolveColumns(headers: string[]): {
  resolver: FieldResolver;
  matched: string[];
  unmatched: string[];
} {
  const resolver = buildFieldResolver(headers);
  const matched = Object.keys(resolver);
  const allFields = Object.keys(COLUMN_MAP);
  const unmatched = allFields.filter(f => !resolver[f]);
  return { resolver, matched, unmatched };
}

export function normalizeRow(row: RawRow, resolver: FieldResolver): NormalizedRow {
  const operator = get(row, resolver, 'operator');
  const creationTime = parseDate(get(row, resolver, 'creationTime'));
  const date = parseDate(get(row, resolver, 'date')) ?? creationTime;
  const sentiment = get(row, resolver, 'sentiment');

  return {
    date,
    creationTime,
    caseOrigin: get(row, resolver, 'caseOrigin'),
    operator,
    userId: get(row, resolver, 'userId'),
    resolution: get(row, resolver, 'resolution'),
    requestStatus: get(row, resolver, 'requestStatus'),
    caseNumber: get(row, resolver, 'caseNumber'),
    language: get(row, resolver, 'language'),
    sentiment: sentiment || 'Without answer',
    speedOfAnswer: parseTimeToSeconds(get(row, resolver, 'speedOfAnswer')),
    waitingTime: parseTimeToSeconds(get(row, resolver, 'waitingTime')),
    serviceLevel: get(row, resolver, 'serviceLevel'),
    replyTime: parseTimeToSeconds(get(row, resolver, 'replyTime')),
    handleTime: parseTimeToSeconds(get(row, resolver, 'handleTime')),
    handleTimeByOperator: parseTimeToSeconds(get(row, resolver, 'handleTimeByOperator')),
    handleTimeByStrike: parseTimeToSeconds(get(row, resolver, 'handleTimeByStrike')),
    vertical: get(row, resolver, 'vertical'),
    whoContacts: get(row, resolver, 'whoContacts'),
    contactChannel: get(row, resolver, 'contactChannel'),
    contactCategory: get(row, resolver, 'contactCategory'),
    contactReason: get(row, resolver, 'contactReason'),
    reasonDetails: get(row, resolver, 'reasonDetails'),
    region: get(row, resolver, 'region'),
    country: get(row, resolver, 'country'),
    city: get(row, resolver, 'city'),
    status: get(row, resolver, 'status'),
    subStatus: get(row, resolver, 'subStatus'),
    isHuman: operator !== '',
    isBot: operator === '',
    hour: creationTime ? creationTime.getHours() : (date ? date.getHours() : null),
  };
}

export function normalizeDataset(
  rows: RawRow[],
  headers: string[]
): { data: NormalizedRow[]; resolver: FieldResolver; matched: string[]; unmatched: string[] } {
  const { resolver, matched, unmatched } = resolveColumns(headers);
  const data = rows.map(r => normalizeRow(r, resolver));
  return { data, resolver, matched, unmatched };
}
