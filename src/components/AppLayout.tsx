import { useCallback, useState } from 'react';
import { Download, Camera, FileText, LayoutGrid, Code2 } from 'lucide-react';
import { useStore } from '../store/useStore';
import { exportDashboardAsHtml } from '../utils/exportInteractiveHtml';
import { useFilteredData } from '../hooks/useFilteredData';
import { useKpis, useAgentStats } from '../hooks/useMetrics';
import { useActiveFilterTags } from '../hooks/useActiveFilters';
import HeaderBar from './HeaderBar';
import CsvUploader from './CsvUploader';
import FilterPanel from './FilterPanel';
import KpiGrid from './KpiGrid';
import DraggableDashboard, { clearSavedLayouts } from './DraggableDashboard';
import AgentDrilldown from './AgentDrilldown';
import InsightsSection from './InsightsSection';
import EmptyState from './EmptyState';
import FloatingFilterBar from './FloatingResetButton';
import { exportToCsv } from '../utils/csvParser';
import { exportPageAsPng, exportPageAsPdf } from '../utils/exportImage';
import BdReport from './bd/BdReport';
import TeamPerformance from './team/TeamPerformance';
import QaDashboard from './qa/QaDashboard';
import DeepAnalysisPage from './deepAnalysis/DeepAnalysisPage';

export default function AppLayout() {
  const uploadState = useStore((s) => s.uploadState);
  const granularity = useStore((s) => s.granularity);
  const selectedAgent = useStore((s) => s.selectedAgent);
  const setSelectedAgent = useStore((s) => s.setSelectedAgent);
  const rawData = useStore((s) => s.rawData);
  const currentPage = useStore((s) => s.currentPage);
  const dashboardView = useStore((s) => s.dashboardView);
  const setDashboardView = useStore((s) => s.setDashboardView);

  const filtered = useFilteredData();
  const kpis = useKpis(filtered);
  const agents = useAgentStats(filtered);
  const activeFilters = useActiveFilterTags();

  const [exporting, setExporting] = useState(false);
  const [layoutKey, setLayoutKey] = useState(0);

  const handleExport = useCallback(() => {
    const rows = filtered.map(r => ({
      Date: r.date?.toLocaleDateString() ?? '',
      Operator: r.operator,
      Sentiment: r.sentiment,
      Country: r.country,
      City: r.city,
      Language: r.language,
      Category: r.contactCategory,
      ContactChannel: r.contactChannel,
      Reason: r.contactReason,
      ReasonDetails: r.reasonDetails,
      Status: r.status,
      Vertical: r.vertical,
      ServiceLevel: r.serviceLevel,
    }));
    exportToCsv(rows, `cs-ops-export-${new Date().toISOString().split('T')[0]}.csv`);
  }, [filtered]);

  const handleExportPng = useCallback(async () => {
    setExporting(true);
    try { await exportPageAsPng(3); } finally { setExporting(false); }
  }, []);

  const handleExportPdf = useCallback(async () => {
    setExporting(true);
    try { await exportPageAsPdf(); } finally { setExporting(false); }
  }, []);

  const handleExportHtml = useCallback(async () => {
    setExporting(true);
    try {
      const s = useStore.getState();
      await exportDashboardAsHtml({
        rows: s.rawData,
        filters: s.filters,
        granularity: s.granularity,
        theme: s.theme,
        fileName: s.uploadState.fileName,
        showAllLabels: s.showAllLabels,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export failed';
      alert(msg);
    } finally {
      setExporting(false);
    }
  }, []);

  const handleResetLayout = useCallback(() => {
    clearSavedLayouts();
    setLayoutKey(k => k + 1);
  }, []);

  const hasData = uploadState.status === 'success' && rawData.length > 0;
  const showMainUploader = currentPage !== 'qa-dashboard';

  return (
    <div className="min-h-screen flex flex-col">
      <HeaderBar />

      <main id="dashboard-content" className={`flex-1 px-4 lg:px-6 py-4 space-y-4 max-w-[1600px] mx-auto w-full ${hasData ? 'pb-28' : ''}`}>
        {showMainUploader && <CsvUploader />}

        {currentPage === 'dashboard' && !hasData && <EmptyState />}
        {currentPage === 'team-performance' && !hasData && <EmptyState />}

        {currentPage === 'team-performance' && hasData && (
          <>
            <FilterPanel />
            <TeamPerformance />
          </>
        )}

        {currentPage === 'dashboard' && hasData && (
          <>
            <FilterPanel />

            <div className="flex flex-wrap items-center gap-1 bg-themed-surface border border-themed rounded-lg p-1 w-fit max-w-full">
              <button
                type="button"
                onClick={() => setDashboardView('kpi')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  dashboardView === 'kpi' ? 'accent-bg' : 'text-themed-muted hover:text-themed'
                }`}
              >
                KPI Tracker
              </button>
              <button
                type="button"
                onClick={() => setDashboardView('deep')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  dashboardView === 'deep' ? 'accent-bg' : 'text-themed-muted hover:text-themed'
                }`}
              >
                Deep Analysis
              </button>
            </div>

            {dashboardView === 'kpi' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-themed-muted">
                    Showing {filtered.length.toLocaleString()} of {rawData.length.toLocaleString()} records · Drag panel
                    headers to move, drag edges to resize
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleResetLayout}
                      className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition px-3 py-1.5 rounded-lg border border-themed hover:border-lime/30"
                      title="Reset panel positions and sizes"
                    >
                      <LayoutGrid size={13} />
                      Reset layout
                    </button>
                    <button
                      onClick={handleExport}
                      className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition px-3 py-1.5 rounded-lg border border-themed hover:border-lime/30"
                    >
                      <Download size={13} />
                      Export CSV
                    </button>
                    <button
                      onClick={handleExportPng}
                      disabled={exporting}
                      className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition px-3 py-1.5 rounded-lg border border-themed hover:border-lime/30 disabled:opacity-50"
                    >
                      <Camera size={13} />
                      {exporting ? 'Exporting…' : 'Save as PNG'}
                    </button>
                    <button
                      onClick={handleExportPdf}
                      disabled={exporting}
                      className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition px-3 py-1.5 rounded-lg border border-themed hover:border-lime/30 disabled:opacity-50"
                    >
                      <FileText size={13} />
                      {exporting ? 'Exporting…' : 'Save as PDF'}
                    </button>
                    <button
                      onClick={handleExportHtml}
                      disabled={exporting}
                      className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition px-3 py-1.5 rounded-lg border border-themed hover:border-lime/30 disabled:opacity-50"
                      title="Download an interactive HTML file with all data embedded"
                    >
                      <Code2 size={13} />
                      {exporting ? 'Exporting…' : 'Save as interactive HTML'}
                    </button>
                  </div>
                </div>

                <KpiGrid kpis={kpis} />

                <InsightsSection data={filtered} kpis={kpis} agents={agents} />

                <DraggableDashboard
                  key={layoutKey}
                  data={filtered}
                  granularity={granularity}
                  activeFilters={activeFilters}
                  agents={agents}
                  onSelectAgent={setSelectedAgent}
                />

                {selectedAgent && (
                  <AgentDrilldown
                    data={filtered}
                    agentName={selectedAgent}
                    onClose={() => setSelectedAgent(null)}
                  />
                )}
              </>
            )}

            {dashboardView === 'deep' && <DeepAnalysisPage data={filtered} />}
          </>
        )}

        {currentPage === 'bd-report' && <BdReport />}

        {currentPage === 'qa-dashboard' && <QaDashboard />}
      </main>

      {hasData && (currentPage === 'dashboard' || currentPage === 'team-performance') && <FloatingFilterBar />}

      <footer className="border-t border-themed px-6 py-3 text-center text-[11px] text-themed-muted">
        CS Ops Dashboard · Made by Noureddine Hassadi
      </footer>
    </div>
  );
}
