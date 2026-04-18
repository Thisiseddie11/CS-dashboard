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
  sentiment: 'Sentiment',
  dateFrom: 'From',
  dateTo: 'To',
};

export function useActiveFilterTags(): string[] {
  const filters = useStore((s) => s.filters);

  return useMemo(() => {
    const tags: string[] = [];
    for (const [key, value] of Object.entries(filters) as [keyof Filters, string][]) {
      if (value !== '') {
        tags.push(`${FILTER_LABELS[key]}: ${value}`);
      }
    }
    return tags;
  }, [filters]);
}
