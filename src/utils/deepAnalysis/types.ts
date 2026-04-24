import type { NormalizedRow } from '../../types';

export interface DeepAnalysisResult {
  meta: { rowCount: number; humanRows: number; botRows: number };
  section1: Section1RepeatFcr;
  section2: Section2Bot;
  section3: Section3Correlation;
  section4: Section4Dsat;
  section5: Section5Percentiles;
  section6: Section6Heatmaps;
  section7: Section7Agents;
  section8: Section8Geo;
}

export interface Section1RepeatFcr {
  repeatRate24h: number;
  repeatRate72h: number;
  repeatRate7d: number;
  repeatRate30d: number;
  fcrProxy: number;
  teamAvgRepeat72h: number;
  stickyIssues: { reason: string; repeatRate72h: number; volume: number; dsatPct: number }[];
  paretoUsers: { pctUsers: number; cumVolPct: number }[];
  contactBuckets: { label: string; count: number }[];
  highEffortUsers: {
    userId: string;
    contactCount: number;
    categoriesTouched: number;
    csatCount: number;
    dsatCount: number;
    lastContact: string;
  }[];
}

export interface Section2Bot {
  containmentRate: number;
  escalationRate: number;
  botVolume: number;
  fteHoursSaved: number;
  topEscalationCategories: { category: string; rate: number; volume: number }[];
  containmentByLanguage: { language: string; rate: number; volume: number }[];
  languageTable: { language: string; botVolume: number; containmentPct: number; topFailureReason: string }[];
}

export interface Section3Correlation {
  labels: string[];
  matrix: (number | null)[][];
  decileScatter: {
    ahtVsCsat: { x: number; y: number; n: number }[];
    replyVsCsat: { x: number; y: number; n: number }[];
    waitVsDsat: { x: number; y: number; n: number }[];
  };
}

export interface Section4Dsat {
  sunburstNodes: { name: string; value: number; fill?: string }[];
  paretoReasons: { reason: string; count: number; cumPct: number }[];
  hourDowDsat: number[][]; // 7 x 24 rates 0-100
  quadrant: {
    points: {
      category: string;
      volWowPct: number;
      csatWowPct: number;
      volume: number;
      flag: boolean;
    }[];
    hasWow: boolean;
  };
}

export interface Section5Percentiles {
  overall: { metric: string; p50: number | null; p90: number | null; p95: number | null; avg: number | null }[];
  byLanguage: { language: string; rows: { metric: string; p50: number | null; p90: number | null; p95: number | null; avg: number | null }[] }[];
  byCategory: { category: string; rows: { metric: string; p50: number | null; p90: number | null; p95: number | null; avg: number | null }[] }[];
  replyHistogram: { bucketStart: number; bucketEnd: number; count: number }[];
  replyLines: { p50: number | null; p90: number | null; p95: number | null };
}

export interface Section6Heatmaps {
  volume: number[][];
  serviceLevelPct: number[][];
  csatPct: number[][];
  botContainmentPct: number[][];
  staffingGaps: { dow: number; hour: number; botShare: number; threshold: number }[];
  teamAvgBotShare: number;
  botShareStd: number;
}

export interface Section7Agents {
  handoffRate: number;
  normalizedCsat: {
    agent: string;
    rawCsat: number;
    normalizedCsat: number;
    delta: number;
    volume: number;
  }[];
  zScatter: { agent: string; zCsat: number; zAht: number; volume: number }[];
}

export interface Section8Geo {
  cityTable: {
    city: string;
    volume: number;
    repeat72: number;
    teamRepeat72: number;
    delta: number;
    highlight: boolean;
  }[];
  reasonDriverPassenger: { reason: string; driverRate: number; passengerRate: number }[];
  langCatDsat: { language: string; category: string; dsatPct: number; volume: number }[];
  topLanguages: string[];
  topCategories: string[];
}

export type EnrichedRow = {
  row: NormalizedRow;
  ts: number;
  userId: string;
  isBot: boolean;
  dow: number;
  hour: number;
  repeat24: boolean;
  repeat72: boolean;
  repeat7d: boolean;
  repeat30d: boolean;
};

