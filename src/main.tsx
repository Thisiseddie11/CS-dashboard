import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { reviveRows, type DashboardSnapshot } from './utils/exportInteractiveHtml';
import { useStore } from './store/useStore';

// If this file was opened as an exported HTML snapshot, hydrate the store
// before React renders so the dashboard appears with all data pre-loaded.
declare global {
  interface Window {
    __DASHBOARD_SNAPSHOT__?: DashboardSnapshot;
    __DASHBOARD_IS_EXPORTED__?: boolean;
  }
}

const snap = window.__DASHBOARD_SNAPSHOT__;
if (snap && snap.rows) {
  try {
    // Restore persisted layouts before any component reads them.
    if (snap.layoutsLocalStorage) {
      for (const [k, v] of Object.entries(snap.layoutsLocalStorage)) {
        try { localStorage.setItem(k, v); } catch { /* noop */ }
      }
    }
    useStore.getState().hydrateFromSnapshot({
      rows: reviveRows(snap.rows),
      filters: snap.filters,
      granularity: snap.granularity,
      theme: snap.theme,
      fileName: snap.fileName,
      showAllLabels: snap.showAllLabels,
    });
  } catch (err) {
    console.error('Failed to hydrate dashboard snapshot', err);
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
