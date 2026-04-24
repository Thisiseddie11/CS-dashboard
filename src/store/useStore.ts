import { create } from 'zustand';
import type {
  NormalizedRow, Filters, Granularity, Theme, UploadState,
  AppPage, BdFilters, BdGranularity, BdSentimentFilter,
  BdSlideCustomization,
  QaRow, QaFilters, QaUploadState,
} from '../types';
import { DEFAULT_QA_FILTERS } from '../types/qa';
import { DEFAULT_FILTERS, normalizeFilters } from '../utils/filtering';

const DEFAULT_BD_FILTERS: BdFilters = {
  country: [],
  vertical: [],
  handlerType: [],
  contactChannel: [],
  contactCategory: [],
  contactReason: [],
  reasonDetails: [],
};

export const DEFAULT_BD_DESIGN: BdSlideCustomization = {
  order: ['global', 'reasons', 'sentiment', 'notes'],
  blocks: {
    global:    { visible: true, title: '', height: null },
    reasons:   { visible: true, title: '', height: null },
    sentiment: { visible: true, title: '', height: null },
    notes:     { visible: true, title: '', height: null },
  },
  background: '',
  accent: '#C1F11D',
  sentimentAuto: true,
  pairCategories: true,
  topCategories: 3,
  topReasons: 3,
};

interface AppState {
  rawData: NormalizedRow[];
  uploadState: UploadState;
  filters: Filters;
  granularity: Granularity;
  theme: Theme;
  selectedAgent: string | null;
  filtersOpen: boolean;
  showAllLabels: boolean;
  /** When on main dashboard: KPI Tracker vs Deep Analysis */
  dashboardView: 'kpi' | 'deep';

  currentPage: AppPage;
  bdFilters: BdFilters;
  bdGranularity: BdGranularity;
  bdPeriodKey: string | null;
  bdShowTrends: boolean;
  bdSentimentFilter: BdSentimentFilter;
  bdNotes: Record<string, string>;
  bdDesign: BdSlideCustomization;

  qaRows: QaRow[];
  qaUploadState: QaUploadState;
  qaFilters: QaFilters;
  qaPassThreshold: number;

  setRawData: (data: NormalizedRow[]) => void;
  setUploadState: (state: Partial<UploadState>) => void;
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  setFilters: (filters: Partial<Filters>) => void;
  resetFilters: () => void;
  setGranularity: (g: Granularity) => void;
  setTheme: (t: Theme) => void;
  setSelectedAgent: (name: string | null) => void;
  toggleFilters: () => void;
  setShowAllLabels: (v: boolean) => void;
  setDashboardView: (v: 'kpi' | 'deep') => void;

  setCurrentPage: (p: AppPage) => void;
  setBdFilter: <K extends keyof BdFilters>(key: K, value: BdFilters[K]) => void;
  setBdFilters: (patch: Partial<BdFilters>) => void;
  resetBdFilters: () => void;
  setBdGranularity: (g: BdGranularity) => void;
  setBdPeriodKey: (key: string | null) => void;
  setBdShowTrends: (v: boolean) => void;
  setBdSentimentFilter: (v: BdSentimentFilter) => void;
  setBdNote: (periodKey: string, text: string) => void;

  setBdDesign: (partial: Partial<BdSlideCustomization>) => void;
  setBdBlockConfig: (
    id: import('../types').BdBlockId,
    patch: Partial<import('../types').BdBlockConfig>,
  ) => void;
  moveBdBlock: (id: import('../types').BdBlockId, dir: -1 | 1) => void;
  resetBdDesign: () => void;
  resetBdBlockSizes: () => void;

  setQaRows: (rows: QaRow[]) => void;
  setQaUploadState: (state: Partial<QaUploadState>) => void;
  setQaFilter: <K extends keyof QaFilters>(key: K, value: QaFilters[K]) => void;
  setQaFilters: (patch: Partial<QaFilters>) => void;
  resetQaFilters: () => void;
  setQaPassThreshold: (n: number) => void;

  hydrateFromSnapshot: (snap: {
    rows: NormalizedRow[];
    filters: Filters;
    granularity: Granularity;
    theme: Theme;
    fileName: string | null;
    showAllLabels: boolean;
  }) => void;
  resetAll: () => void;
}

function loadTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  return (localStorage.getItem('cs-dashboard-theme') as Theme) ?? 'dark';
}

function loadNotes(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem('cs-dashboard-bd-notes');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function persistNotes(notes: Record<string, string>) {
  try { localStorage.setItem('cs-dashboard-bd-notes', JSON.stringify(notes)); } catch { /* noop */ }
}

function clampInt(v: unknown, fallback: number, min = 1, max = 20): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function loadDesign(): BdSlideCustomization {
  if (typeof window === 'undefined') return { ...DEFAULT_BD_DESIGN };
  try {
    const raw = localStorage.getItem('cs-dashboard-bd-design');
    if (!raw) return { ...DEFAULT_BD_DESIGN };
    const parsed = JSON.parse(raw) as Partial<BdSlideCustomization>;
    return {
      ...DEFAULT_BD_DESIGN,
      ...parsed,
      blocks: { ...DEFAULT_BD_DESIGN.blocks, ...(parsed.blocks ?? {}) },
      order: parsed.order && parsed.order.length === 4 ? parsed.order : DEFAULT_BD_DESIGN.order,
      topCategories: clampInt(parsed.topCategories, DEFAULT_BD_DESIGN.topCategories),
      topReasons: clampInt(parsed.topReasons, DEFAULT_BD_DESIGN.topReasons),
    };
  } catch {
    return { ...DEFAULT_BD_DESIGN };
  }
}

function persistDesign(design: BdSlideCustomization) {
  try { localStorage.setItem('cs-dashboard-bd-design', JSON.stringify(design)); } catch { /* noop */ }
}

export const useStore = create<AppState>((set) => ({
  rawData: [],
  uploadState: {
    status: 'idle',
    fileName: null,
    rowCount: 0,
    columns: [],
    errors: [],
    warnings: [],
  },
  filters: { ...DEFAULT_FILTERS },
  granularity: 'auto',
  theme: loadTheme(),
  selectedAgent: null,
  filtersOpen: false,
  showAllLabels: false,
  dashboardView: 'kpi',

  currentPage: 'dashboard',
  bdFilters: { ...DEFAULT_BD_FILTERS },
  bdGranularity: 'weekly',
  bdPeriodKey: null,
  bdShowTrends: true,
  bdSentimentFilter: 'DSAT',
  bdNotes: loadNotes(),
  bdDesign: loadDesign(),

  qaRows: [],
  qaUploadState: {
    status: 'idle',
    fileName: null,
    rowCount: 0,
    errors: [],
    warnings: [],
  },
  qaFilters: { ...DEFAULT_QA_FILTERS },
  qaPassThreshold: 80,

  setRawData: (data) => set({ rawData: data }),

  setUploadState: (partial) =>
    set((s) => ({ uploadState: { ...s.uploadState, ...partial } })),

  setFilter: (key, value) =>
    set((s) => ({ filters: { ...s.filters, [key]: value } })),

  setFilters: (partial) =>
    set((s) => ({ filters: { ...s.filters, ...partial } })),

  resetFilters: () => set({ filters: { ...DEFAULT_FILTERS } }),

  setGranularity: (granularity) => set({ granularity }),

  setTheme: (theme) => {
    localStorage.setItem('cs-dashboard-theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    set({ theme });
  },

  setSelectedAgent: (selectedAgent) => set({ selectedAgent }),
  toggleFilters: () => set((s) => ({ filtersOpen: !s.filtersOpen })),
  setShowAllLabels: (showAllLabels) => set({ showAllLabels }),
  setDashboardView: (dashboardView) => set({ dashboardView }),

  setCurrentPage: (currentPage) => set({ currentPage }),

  setQaRows: (qaRows) => set({ qaRows }),
  setQaUploadState: (partial) =>
    set((s) => ({ qaUploadState: { ...s.qaUploadState, ...partial } })),
  setQaFilter: (key, value) =>
    set((s) => ({ qaFilters: { ...s.qaFilters, [key]: value } })),
  setQaFilters: (patch) =>
    set((s) => ({ qaFilters: { ...s.qaFilters, ...patch } })),
  resetQaFilters: () => set({ qaFilters: { ...DEFAULT_QA_FILTERS } }),
  setQaPassThreshold: (qaPassThreshold) => set({ qaPassThreshold }),
  setBdFilter: (key, value) =>
    set((s) => ({ bdFilters: { ...s.bdFilters, [key]: value } })),
  setBdFilters: (patch) =>
    set((s) => ({ bdFilters: { ...s.bdFilters, ...patch } })),
  resetBdFilters: () => set({ bdFilters: { ...DEFAULT_BD_FILTERS } }),
  setBdGranularity: (bdGranularity) => set({ bdGranularity, bdPeriodKey: null }),
  setBdPeriodKey: (bdPeriodKey) => set({ bdPeriodKey }),
  setBdShowTrends: (bdShowTrends) => set({ bdShowTrends }),
  setBdSentimentFilter: (bdSentimentFilter) => set({ bdSentimentFilter }),
  setBdNote: (periodKey, text) =>
    set((s) => {
      const bdNotes = { ...s.bdNotes, [periodKey]: text };
      persistNotes(bdNotes);
      return { bdNotes };
    }),

  setBdDesign: (partial) =>
    set((s) => {
      const bdDesign = { ...s.bdDesign, ...partial };
      persistDesign(bdDesign);
      return { bdDesign };
    }),

  setBdBlockConfig: (id, patch) =>
    set((s) => {
      const bdDesign = {
        ...s.bdDesign,
        blocks: { ...s.bdDesign.blocks, [id]: { ...s.bdDesign.blocks[id], ...patch } },
      };
      persistDesign(bdDesign);
      return { bdDesign };
    }),

  moveBdBlock: (id, dir) =>
    set((s) => {
      const order = [...s.bdDesign.order];
      const idx = order.indexOf(id);
      const target = idx + dir;
      if (idx === -1 || target < 0 || target >= order.length) return {};
      [order[idx], order[target]] = [order[target], order[idx]];
      const bdDesign = { ...s.bdDesign, order };
      persistDesign(bdDesign);
      return { bdDesign };
    }),

  resetBdDesign: () =>
    set(() => {
      const bdDesign = { ...DEFAULT_BD_DESIGN };
      persistDesign(bdDesign);
      return { bdDesign };
    }),

  resetBdBlockSizes: () =>
    set((s) => {
      const blocks = { ...s.bdDesign.blocks };
      (Object.keys(blocks) as Array<keyof typeof blocks>).forEach((k) => {
        blocks[k] = { ...blocks[k], height: null };
      });
      const bdDesign = { ...s.bdDesign, blocks };
      persistDesign(bdDesign);
      return { bdDesign };
    }),

  hydrateFromSnapshot: (snap) => {
    if (snap.theme) {
      try { localStorage.setItem('cs-dashboard-theme', snap.theme); } catch { /* noop */ }
      document.documentElement.setAttribute('data-theme', snap.theme);
    }
    set({
      rawData: snap.rows,
      // Defensively normalize: older exports serialized filter values as plain
      // strings, new ones ship arrays. Either shape is accepted.
      filters: normalizeFilters(snap.filters),
      granularity: snap.granularity,
      theme: snap.theme,
      showAllLabels: snap.showAllLabels,
      uploadState: {
        status: 'success',
        fileName: snap.fileName,
        rowCount: snap.rows.length,
        columns: [],
        errors: [],
        warnings: [],
      },
    });
  },

  resetAll: () =>
    set({
      rawData: [],
      uploadState: {
        status: 'idle',
        fileName: null,
        rowCount: 0,
        columns: [],
        errors: [],
        warnings: [],
      },
      filters: { ...DEFAULT_FILTERS },
      selectedAgent: null,
      dashboardView: 'kpi',
      bdFilters: { ...DEFAULT_BD_FILTERS },
      bdPeriodKey: null,
      qaRows: [],
      qaUploadState: {
        status: 'idle',
        fileName: null,
        rowCount: 0,
        errors: [],
        warnings: [],
      },
      qaFilters: { ...DEFAULT_QA_FILTERS },
    }),
}));
