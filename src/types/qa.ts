/**
 * Normalized QA review row (one row per ticket review).
 * Raw CSV has duplicate "Vertical" / "Category" — here crit_* are scoring criteria.
 */

export type QaReviewerSource = 'human' | 'automation';

/**
 * Human vs automation sub-streams. Automated monitoring is split by **Comment** (BE) prefix
 * when reviewer is automation (see `inferAutomationKind` in qaIngest):
 * - **no_tags_chat**: comment starts with the no-tag automated extract announcement text.
 * - **incorrect_escalation**: comment starts with the wrong second-line / incorrect escalation extract text.
 * - **automation_other**: reviewer = automation but comment does not match either prefix.
 */
export type QaAutomationKind =
  | 'human'
  | 'no_tags_chat'
  | 'incorrect_escalation'
  | 'automation_other';

/** Score bucket for filters and drill-downs */
export type QaScoreBand = '100' | '75-99' | '50-74' | '25-49' | '0-24';

export type QaCommentTier = 'excellent' | 'good' | 'good_with_notes' | 'needs_attention' | 'other';

/** 23 binary criteria (1 = pass, 0 = fail, null = unknown / empty) */
export const QA_CRITERION_KEYS = [
  'acknowledgeIssue',
  'internalTools',
  'historyOfChats',
  'articleInKb',
  'solution',
  'externalActions',
  'escalatingIm',
  'rudeness',
  'compliance',
  'internalActions',
  'escalation2ndLine',
  'critVertical',
  'critRole',
  'critCategory',
  'critContactReason',
  'critReasonDetails',
  'handlingFlow',
  'unnecessaryRequests',
  'pausesBetweenReplies',
  'templateDoubling',
  'relevantTemplateUsage',
  'dialogueStructure',
  'toneOfVoice',
] as const;

export type QaCriterionKey = (typeof QA_CRITERION_KEYS)[number];

export interface QaRow {
  reviewDate: Date | null;
  reviewerEmail: string | null;
  reviewerSource: QaReviewerSource;
  /** Derived: human vs automation subtype (see QaAutomationKind). */
  automationKind: QaAutomationKind;
  requestId: string | null;
  requestCloseDate: Date | null;
  whoContacts: string | null;
  vertical: string | null;
  category: string | null;
  reason: string | null;
  details: string | null;
  agentEmail: string | null;
  country: string | null;
  /** Derived when Region / Macroregion are #REF! */
  region: string | null;
  macroregion: string | null;
  criteria: Record<QaCriterionKey, 0 | 1 | null>;
  comment: string | null;
  commentTier: QaCommentTier;
  score: number | null;
  euc: 0 | 1 | null;
  bc: 0 | 1 | null;
  lc: 0 | 1 | null;
  soft: 0 | 1 | null;
  repeat: 0 | 1 | null;
  channel: string | null;
  source: string | null;
}

export interface QaFilters {
  dateFrom: string;
  dateTo: string;
  country: string[];
  vertical: string[];
  category: string[];
  agentEmail: string[];
  reviewerEmail: string[];
  scoreBand: QaScoreBand[];
  whoContacts: string[];
  repeat: string[];
  /**
   * Empty = all streams. Values: human | no_tags_chat | incorrect_escalation | automation_other.
   * Automation sub-types follow Comment column prefixes. Matches `row.automationKind`.
   */
  qaStream: string[];
}

export const DEFAULT_QA_FILTERS: QaFilters = {
  dateFrom: '',
  dateTo: '',
  country: [],
  vertical: [],
  category: [],
  agentEmail: [],
  reviewerEmail: [],
  scoreBand: [],
  whoContacts: [],
  repeat: [],
  qaStream: [],
};

export interface QaUploadState {
  status: 'idle' | 'parsing' | 'success' | 'error';
  fileName: string | null;
  rowCount: number;
  errors: string[];
  warnings: string[];
}
