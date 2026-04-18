import type { NormalizedRow, Filters } from '../types';

export const DEFAULT_FILTERS: Filters = {
  handlerType: '',
  country: '',
  city: '',
  agent: '',
  contactCategory: '',
  contactReason: '',
  reasonDetails: '',
  status: '',
  language: '',
  vertical: '',
  whoContacts: '',
  sentiment: '',
  dateFrom: '',
  dateTo: '',
};

export function applyFilters(data: NormalizedRow[], filters: Filters): NormalizedRow[] {
  return data.filter(row => {
    if (filters.handlerType === 'Human' && !row.isHuman) return false;
    if (filters.handlerType === 'Bot' && !row.isBot) return false;
    if (filters.country && row.country !== filters.country) return false;
    if (filters.city && row.city !== filters.city) return false;
    if (filters.agent && row.operator !== filters.agent) return false;
    if (filters.contactCategory && row.contactCategory !== filters.contactCategory) return false;
    if (filters.contactReason && row.contactReason !== filters.contactReason) return false;
    if (filters.reasonDetails && row.reasonDetails !== filters.reasonDetails) return false;
    if (filters.status && row.status !== filters.status) return false;
    if (filters.language && row.language !== filters.language) return false;
    if (filters.vertical && row.vertical !== filters.vertical) return false;
    if (filters.whoContacts && row.whoContacts !== filters.whoContacts) return false;
    if (filters.sentiment && row.sentiment !== filters.sentiment) return false;

    if (filters.dateFrom && row.date) {
      const from = new Date(filters.dateFrom);
      if (row.date < from) return false;
    }
    if (filters.dateTo && row.date) {
      const to = new Date(filters.dateTo);
      to.setHours(23, 59, 59, 999);
      if (row.date > to) return false;
    }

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
