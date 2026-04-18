import { useMemo } from 'react';
import type { NormalizedRow } from '../types';
import { computeKpis, computeAgentStats, computeBreakdown } from '../utils/metrics';

export function useKpis(data: NormalizedRow[]) {
  return useMemo(() => computeKpis(data), [data]);
}

export function useAgentStats(data: NormalizedRow[]) {
  return useMemo(() => computeAgentStats(data), [data]);
}

export function useBreakdown(data: NormalizedRow[], field: keyof NormalizedRow) {
  return useMemo(() => computeBreakdown(data, field), [data, field]);
}
