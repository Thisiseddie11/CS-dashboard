export interface RawRow {
  [key: string]: string;
}

export interface NormalizedRow {
  date: Date | null;
  creationTime: Date | null;
  caseOrigin: string;
  operator: string;
  userId: string;
  resolution: string;
  requestStatus: string;
  caseNumber: string;
  language: string;
  sentiment: string; // CSAT, DSAT, Neutral, Without answer
  speedOfAnswer: number | null; // seconds
  waitingTime: number | null; // seconds
  serviceLevel: string;
  replyTime: number | null; // seconds
  handleTime: number | null; // seconds
  handleTimeByOperator: number | null; // seconds
  handleTimeByStrike: number | null; // seconds
  vertical: string;
  whoContacts: string;
  /** e.g. "Just emails" / "Just chats" (channel of contact in KPI file). */
  contactChannel: string;
  contactCategory: string;
  contactReason: string;
  reasonDetails: string;
  region: string;
  country: string;
  city: string;
  status: string;
  subStatus: string;
  isHuman: boolean;
  isBot: boolean;
  hour: number | null;
}

export interface Filters {
  /** Empty array = "all". All categorical filters accept multiple selections. */
  handlerType: string[];
  country: string[];
  city: string[];
  agent: string[];
  contactCategory: string[];
  contactReason: string[];
  reasonDetails: string[];
  status: string[];
  language: string[];
  vertical: string[];
  whoContacts: string[];
  contactChannel: string[];
  sentiment: string[];
  /** Date range stays as a single ISO date string (inclusive). */
  dateFrom: string;
  dateTo: string;
}

/** Keys of Filters that hold multi-select string[] values. */
export type MultiFilterKey =
  | 'handlerType'
  | 'country'
  | 'city'
  | 'agent'
  | 'contactCategory'
  | 'contactReason'
  | 'reasonDetails'
  | 'status'
  | 'language'
  | 'vertical'
  | 'whoContacts'
  | 'contactChannel'
  | 'sentiment';

export type Granularity = 'auto' | '30min' | '1hour' | 'daily' | 'weekly';

export type Theme = 'light' | 'dark';

export interface KpiMetrics {
  totalVolume: number;
  humanVolume: number;
  botVolume: number;
  csatPct: number;
  dsatPct: number;
  neutralPct: number;
  avgAsa: number | null;
  avgAwt: number | null;
  avgAht: number | null;
  closedRate: number;
  serviceLevelPct: number;
  openVolume: number;
  respondedVolume: number;
}

export interface AgentStats {
  name: string;
  volume: number;
  csatCount: number;
  dsatCount: number;
  neutralCount: number;
  csatPct: number;
  dsatPct: number;
  avgAsa: number | null;
  avgAwt: number | null;
  /** Average reply time (seconds). */
  avgArt: number | null;
  /** Total handle time average. */
  avgAht: number | null;
  /** Handle time averaged per operator session. */
  avgAhtOperator: number | null;
  /** Handle time averaged per strike. */
  avgAhtStrike: number | null;
  serviceLevelPct: number;
  closedRate: number;
}

export interface BreakdownItem {
  label: string;
  count: number;
  pct: number;
  csatPct: number;
  dsatPct: number;
}

export interface TrendPoint {
  bucket: string;
  value: number;
  label?: string;
}

export interface UploadState {
  status: 'idle' | 'parsing' | 'success' | 'error';
  fileName: string | null;
  rowCount: number;
  columns: string[];
  errors: string[];
  warnings: string[];
}

export type AppPage = 'dashboard' | 'bd-report' | 'team-performance' | 'qa-dashboard';

export type {
  QaRow,
  QaFilters,
  QaUploadState,
  QaCriterionKey,
  QaScoreBand,
  QaCommentTier,
  QaReviewerSource,
  QaAutomationKind,
} from './qa';
export { DEFAULT_QA_FILTERS, QA_CRITERION_KEYS } from './qa';

export type BdGranularity = 'weekly' | 'monthly';

export type BdSentimentFilter = 'CSAT' | 'DSAT' | 'Neutral';

export type BdBlockId = 'global' | 'reasons' | 'sentiment' | 'notes';

export interface BdBlockConfig {
  visible: boolean;
  title: string; // '' means use the default auto title
  /** Explicit pixel height in slide design coordinates. null/undefined = auto/flex. */
  height?: number | null;
}

export interface BdSlideCustomization {
  order: BdBlockId[];
  blocks: Record<BdBlockId, BdBlockConfig>;
  background: string; // CSS color or ''
  accent: string;     // hex color for "reasons"
  sentimentAuto: boolean; // true = use sentiment-derived color, false = reuse accent
  pairCategories: boolean;
  /** How many categories to show in each category block (default 3). */
  topCategories: number;
  /** How many reasons to show inside each category (default 3). */
  topReasons: number;
}

export interface BdFilters {
  /** Empty arrays = "all". */
  country: string[];
  vertical: string[];
  handlerType: string[]; // subset of ['Human', 'Bot']
  contactChannel: string[];
  contactCategory: string[];
  contactReason: string[];
  reasonDetails: string[];
}

export type BdMultiFilterKey = keyof BdFilters;

export interface BdKpis {
  totalVolume: number;
  automationRatePct: number;
  serviceLevelPct: number;
  avgAwt: number | null;
  avgAht: number | null;
  csatPct: number;
  dsatPct: number;
  csatHumanInPct: number;
}

export interface BdReasonItem {
  label: string;
  count: number;
  pct: number;
  trend?: number[];
}

/**
 * A generic drill-down row used by the deep-dive modal when breaking a parent
 * entity (category or reason) down into its children (reasons or details).
 */
export interface BdDrillItem {
  label: string;
  count: number;
  pct: number;
  trend: number[];
}

export interface BdCategoryBlock {
  category: string;
  count: number;
  pct: number;
  topReasons: BdReasonItem[];
  trend?: number[];
}

export interface BdPeriodBucket {
  key: string;
  label: string;
  shortLabel: string;
  start: Date;
  end: Date;
  rows: NormalizedRow[];
}

export interface BdKpiSeries {
  totalVolume: number[];
  automationRatePct: number[];
  serviceLevelPct: number[];
  avgAwt: (number | null)[];
  avgAht: (number | null)[];
  csatPct: number[];
  dsatPct: number[];
  csatHumanInPct: number[];
}
