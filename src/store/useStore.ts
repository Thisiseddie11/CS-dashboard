import { create } from 'zustand';
import type { NormalizedRow, Filters, Granularity, Theme, UploadState } from '../types';
import { DEFAULT_FILTERS } from '../utils/filtering';

interface AppState {
  rawData: NormalizedRow[];
  uploadState: UploadState;
  filters: Filters;
  granularity: Granularity;
  theme: Theme;
  selectedAgent: string | null;
  filtersOpen: boolean;
  showAllLabels: boolean;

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

  hydrateFromSnapshot: (snap) => {
    if (snap.theme) {
      try { localStorage.setItem('cs-dashboard-theme', snap.theme); } catch { /* noop */ }
      document.documentElement.setAttribute('data-theme', snap.theme);
    }
    set({
      rawData: snap.rows,
      filters: { ...snap.filters },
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
    }),
}));
