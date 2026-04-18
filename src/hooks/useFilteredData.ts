import { useMemo } from 'react';
import { useStore } from '../store/useStore';
import { applyFilters } from '../utils/filtering';

export function useFilteredData() {
  const rawData = useStore((s) => s.rawData);
  const filters = useStore((s) => s.filters);

  return useMemo(() => applyFilters(rawData, filters), [rawData, filters]);
}
