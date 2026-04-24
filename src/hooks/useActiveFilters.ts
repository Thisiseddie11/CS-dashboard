import { useMemo } from 'react';
import { useStore } from '../store/useStore';
import type { Filters } from '../types';

const FILTER_LABELS: Record<keyof Filters, string> = {
  handlerType: 'Handler',
  country: 'Country',
  city: 'City',
  agent: 'Agent',
  contactCategory: 'Category',
  contactReason: 'Reason',
  reasonDetails: 'Reason detail',
  status: 'Status',
  language: 'Language',
  vertical: 'Vertical',
  whoContacts: 'Who contacts',
  contactChannel: 'Contact channel',
  sentiment: 'Sentiment',
  dateFrom: 'From',
  dateTo: 'To',
};

/**
 * Human-readable summary of currently active filters. Used as a contextual
 * subheading under charts that respect filtering.
 *   - categorical filters with 1 value → "Country: US"
 *   - categorical filters with >1 value → "Country: US, FR, IT"
 *   - date filters keep the old "From: 2025-01-01" shape
 */
export function useActiveFilterTags(): string[] {
  const filters = useStore((s) => s.filters);

  return useMemo(() => {
    const tags: string[] = [];
    for (const [rawKey, value] of Object.entries(filters)) {
      const key = rawKey as keyof Filters;
      if (Array.isArray(value)) {
        if (value.length === 0) continue;
        tags.push(`${FILTER_LABELS[key]}: ${value.join(', ')}`);
      } else if (typeof value === 'string' && value !== '') {
        tags.push(`${FILTER_LABELS[key]}: ${value}`);
      }
    }
    return tags;
  }, [filters]);
}
