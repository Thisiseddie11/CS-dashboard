import { useMemo } from 'react';
import type { NormalizedRow } from '../types';
import { computeDeepAnalysis } from '../utils/deepAnalysis/computeDeepAnalysis';
import type { DeepAnalysisResult } from '../utils/deepAnalysis/types';

export function useDeepAnalysis(rows: NormalizedRow[]): DeepAnalysisResult {
  return useMemo(() => computeDeepAnalysis(rows), [rows]);
}
