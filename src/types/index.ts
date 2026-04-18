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
  handlerType: string;
  country: string;
  city: string;
  agent: string;
  contactCategory: string;
  contactReason: string;
  reasonDetails: string;
  status: string;
  language: string;
  vertical: string;
  whoContacts: string;
  sentiment: string;
  dateFrom: string;
  dateTo: string;
}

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
  avgAht: number | null;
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
