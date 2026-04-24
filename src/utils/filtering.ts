import type { NormalizedRow, Filters, MultiFilterKey } from '../types';

export const DEFAULT_FILTERS: Filters = {
  handlerType: [],
  country: [],
  city: [],
  agent: [],
  contactCategory: [],
  contactReason: [],
  reasonDetails: [],
  status: [],
  language: [],
  vertical: [],
  whoContacts: [],
  contactChannel: [],
  sentiment: [],
  dateFrom: '',
  dateTo: '',
};

/**
 * Coerce a value that might be a string (legacy shape) or array into a string[].
 * Empty strings become [] ("all"). Keeps existing arrays as-is.
 */
function coerceMulti(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x) => typeof x === 'string' && x !== '');
  if (typeof v === 'string' && v !== '') return [v];
  return [];
}

/**
 * Normalize any filter-shaped object (possibly persisted from the legacy
 * single-string format) into the current multi-select shape.
 */
export function normalizeFilters(input: unknown): Filters {
  const src = (input ?? {}) as Record<string, unknown>;
  return {
    handlerType: coerceMulti(src.handlerType),
    country: coerceMulti(src.country),
    city: coerceMulti(src.city),
    agent: coerceMulti(src.agent),
    contactCategory: coerceMulti(src.contactCategory),
    contactReason: coerceMulti(src.contactReason),
    reasonDetails: coerceMulti(src.reasonDetails),
    status: coerceMulti(src.status),
    language: coerceMulti(src.language),
    vertical: coerceMulti(src.vertical),
    whoContacts: coerceMulti(src.whoContacts),
    contactChannel: coerceMulti(src.contactChannel),
    sentiment: coerceMulti(src.sentiment),
    dateFrom: typeof src.dateFrom === 'string' ? src.dateFrom : '',
    dateTo: typeof src.dateTo === 'string' ? src.dateTo : '',
  };
}

export function applyFilters(data: NormalizedRow[], filters: Filters): NormalizedRow[] {
  // Build Sets once so the inner filter is O(1) per row per filter.
  const handlerSet = new Set(filters.handlerType);
  const countrySet = new Set(filters.country);
  const citySet = new Set(filters.city);
  const agentSet = new Set(filters.agent);
  const categorySet = new Set(filters.contactCategory);
  const reasonSet = new Set(filters.contactReason);
  const detailSet = new Set(filters.reasonDetails);
  const statusSet = new Set(filters.status);
  const langSet = new Set(filters.language);
  const verticalSet = new Set(filters.vertical);
  const whoSet = new Set(filters.whoContacts);
  const contactChannelSet = new Set(filters.contactChannel);
  const sentimentSet = new Set(filters.sentiment);

  const dateFrom = filters.dateFrom ? new Date(filters.dateFrom) : null;
  const dateTo = filters.dateTo ? new Date(filters.dateTo) : null;
  if (dateTo) dateTo.setHours(23, 59, 59, 999);

  return data.filter((row) => {
    if (handlerSet.size > 0) {
      const kind = row.isHuman ? 'Human' : row.isBot ? 'Bot' : '';
      if (!handlerSet.has(kind)) return false;
    }
    if (countrySet.size > 0 && !countrySet.has(row.country)) return false;
    if (citySet.size > 0 && !citySet.has(row.city)) return false;
    if (agentSet.size > 0 && !agentSet.has(row.operator)) return false;
    if (categorySet.size > 0 && !categorySet.has(row.contactCategory)) return false;
    if (reasonSet.size > 0 && !reasonSet.has(row.contactReason)) return false;
    if (detailSet.size > 0 && !detailSet.has(row.reasonDetails)) return false;
    if (statusSet.size > 0 && !statusSet.has(row.status)) return false;
    if (langSet.size > 0 && !langSet.has(row.language)) return false;
    if (verticalSet.size > 0 && !verticalSet.has(row.vertical)) return false;
    if (whoSet.size > 0 && !whoSet.has(row.whoContacts)) return false;
    if (contactChannelSet.size > 0 && !contactChannelSet.has(row.contactChannel)) return false;
    if (sentimentSet.size > 0 && !sentimentSet.has(row.sentiment)) return false;

    if (dateFrom && row.date && row.date < dateFrom) return false;
    if (dateTo && row.date && row.date > dateTo) return false;

    return true;
  });
}

export function getUniqueValues(data: NormalizedRow[], field: keyof NormalizedRow): string[] {
  const set = new Set<string>();
  for (const row of data) {
    const val = row[field];
    if (val != null && val !== '' && typeof val === 'string') {
      set.add(val);
    }
  }
  return Array.from(set).sort();
}

/** List of categorical filter keys — used for UI iteration. */
export const MULTI_FILTER_KEYS: MultiFilterKey[] = [
  'handlerType',
  'country',
  'city',
  'agent',
  'contactCategory',
  'contactReason',
  'reasonDetails',
  'status',
  'language',
  'vertical',
  'whoContacts',
  'contactChannel',
  'sentiment',
];
