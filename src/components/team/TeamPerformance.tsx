import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WidthProvider, ResponsiveReactGridLayout } from 'react-grid-layout/legacy';
import { Camera, Download, LayoutGrid, Users2 } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useFilteredData } from '../../hooks/useFilteredData';
import { useAgentStats } from '../../hooks/useMetrics';
import { useActiveFilterTags } from '../../hooks/useActiveFilters';
import { computeTeamKpis } from '../../utils/teamMetrics';
import { exportElementAsPng } from '../../utils/exportImage';
import { exportToCsv } from '../../utils/csvParser';
import AgentsTable from '../AgentsTable';
import AgentScatterChart from '../charts/AgentScatterChart';
import AgentDrilldown from '../AgentDrilldown';
import EmptyState from '../EmptyState';
import TeamKpiStrip from './TeamKpiStrip';
import AgentComparisonBars, { type AgentMetricKey } from './AgentComparisonBars';
import AgentDsatCategories from './AgentDsatCategories';
import AgentDsatMatrix from './AgentDsatMatrix';
import AgentTrendChart from './AgentTrendChart';
import AgentTimeMetricsPanel from './AgentTimeMetricsPanel';

const ResponsiveGridLayout = WidthProvider(ResponsiveReactGridLayout);

interface LayoutItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
}
type Layouts = Record<string, LayoutItem[]>;

const LAYOUT_STORAGE_KEY = 'cs-team-layouts-v1';

const COMPARISON_CHARTS: { key: AgentMetricKey; w: number; h: number }[] = [
  { key: 'volume', w: 6, h: 11 },
  { key: 'csatPct', w: 6, h: 11 },
  { key: 'dsatPct', w: 6, h: 11 },
  { key: 'serviceLevelPct', w: 6, h: 11 },
];

function buildDefaultLayout(panels: { key: string }[]): LayoutItem[] {
  const layout: LayoutItem[] = [];
  let x = 0;
  let y = 0;
  for (const p of panels) {
    let w = 6;
    let h = 10;
    if (p.key === 'agents-table') { w = 12; h = 12; }
    else if (p.key === 'agents-scatter') { w = 6; h = 12; }
    else if (p.key === 'agent-trend') { w = 12; h = 14; }
    else if (p.key === 'agent-time-metrics') { w = 12; h = 12; }
    else if (p.key === 'dsat-heatmap') { w = 12; h = 12; }
    else if (p.key === 'dsat-drivers') { w = 6; h = 12; }
    else if (p.key.startsWith('compare-')) {
      const metric = p.key.slice('compare-'.length) as AgentMetricKey;
      const spec = COMPARISON_CHARTS.find((c) => c.key === metric);
      if (spec) { w = spec.w; h = spec.h; }
    }
    if (x + w > 12) { x = 0; y += h; }
    layout.push({ i: p.key, x, y, w, h, minW: 3, minH: 5 });
    x += w;
    if (x >= 12) { x = 0; y += h; }
  }
  return layout;
}

function loadLayouts(): Layouts | null {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Layouts;
  } catch { return null; }
}
function saveLayouts(layouts: Layouts) {
  try { localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layouts)); } catch { /* noop */ }
}
function clearSavedLayouts() {
  try { localStorage.removeItem(LAYOUT_STORAGE_KEY); } catch { /* noop */ }
}

export default function TeamPerformance() {
  const uploadState = useStore((s) => s.uploadState);
  const rawData = useStore((s) => s.rawData);
  const selectedAgent = useStore((s) => s.selectedAgent);
  const setSelectedAgent = useStore((s) => s.setSelectedAgent);

  const filtered = useFilteredData();
  const agents = useAgentStats(filtered);
  const activeFilters = useActiveFilterTags();
  const teamKpis = useMemo(() => computeTeamKpis(filtered), [filtered]);

  const hasData = uploadState.status === 'success' && rawData.length > 0;
  const humanRows = useMemo(() => filtered.filter((r) => r.isHuman), [filtered]);

  const contentRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [layoutKey, setLayoutKey] = useState(0);

  const panels = useMemo(() => {
    const list: { key: string; node: ReactNode }[] = [];

    if (agents.length === 0) return list;

    list.push({
      key: 'agents-table',
      node: <AgentsTable agents={agents} onSelect={setSelectedAgent} />,
    });

    if (agents.length > 1) {
      list.push({
        key: 'agents-scatter',
        node: (
          <AgentScatterChart
            agents={agents}
            onSelect={setSelectedAgent}
            activeFilters={activeFilters}
          />
        ),
      });
    }

    list.push({
      key: 'agent-trend',
      node: (
        <AgentTrendChart
          data={humanRows}
          agents={agents}
          activeFilters={activeFilters}
          onSelectAgent={setSelectedAgent}
        />
      ),
    });

    for (const c of COMPARISON_CHARTS) {
      list.push({
        key: `compare-${c.key}`,
        node: (
          <AgentComparisonBars
            agents={agents}
            metric={c.key}
            activeFilters={activeFilters}
            onSelectAgent={setSelectedAgent}
          />
        ),
      });
    }

    // Single panel covering every time metric (ASA / AWT / ART / AHT / AHT·op / AHT·strike)
    list.push({
      key: 'agent-time-metrics',
      node: (
        <AgentTimeMetricsPanel
          agents={agents}
          activeFilters={activeFilters}
          onSelectAgent={setSelectedAgent}
        />
      ),
    });

    list.push({
      key: 'dsat-drivers',
      node: <AgentDsatCategories data={humanRows} activeFilters={activeFilters} />,
    });

    list.push({
      key: 'dsat-heatmap',
      node: (
        <AgentDsatMatrix
          data={humanRows}
          agents={agents}
          activeFilters={activeFilters}
          onSelectAgent={setSelectedAgent}
        />
      ),
    });

    return list;
  }, [agents, humanRows, activeFilters, setSelectedAgent]);

  const defaultLayout = useMemo(() => buildDefaultLayout(panels), [panels]);
  const [layouts, setLayouts] = useState<Layouts>(() => {
    const saved = loadLayouts();
    if (saved) return saved;
    return { lg: defaultLayout };
  });

  useEffect(() => {
    setLayouts((prev: Layouts) => {
      const next: Layouts = { ...prev };
      const breakpoints = ['lg', 'md', 'sm', 'xs', 'xxs'] as const;
      const panelKeys = new Set(panels.map((p) => p.key));
      for (const bp of breakpoints) {
        const cur = next[bp] ?? [];
        const keys = new Set(cur.map((l) => l.i));
        const missing = panels.filter((p) => !keys.has(p.key));
        let merged = [...cur];
        if (missing.length > 0) {
          const extra = buildDefaultLayout(missing);
          const maxY = cur.reduce((m, l) => Math.max(m, l.y + l.h), 0);
          merged = [...cur, ...extra.map((l) => ({ ...l, y: l.y + maxY }))];
        }
        next[bp] = merged.filter((l) => panelKeys.has(l.i));
      }
      return next;
    });
  }, [panels]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const onLayoutChange = (_current: any, all: any) => {
    setLayouts(all as Layouts);
    saveLayouts(all as Layouts);
  };

  const handleResetLayout = useCallback(() => {
    clearSavedLayouts();
    setLayouts({ lg: defaultLayout });
    setLayoutKey((k) => k + 1);
  }, [defaultLayout]);

  const handleExportPagePng = useCallback(async () => {
    if (!contentRef.current) return;
    setExporting(true);
    try {
      await exportElementAsPng(contentRef.current, 'team-performance', 2);
    } finally {
      setExporting(false);
    }
  }, []);

  const handleExportAgentsCsv = useCallback(() => {
    const rows = agents.map((a) => ({
      Agent: a.name,
      Volume: a.volume,
      CSAT_Count: a.csatCount,
      DSAT_Count: a.dsatCount,
      Neutral_Count: a.neutralCount,
      CSAT_Pct: a.csatPct.toFixed(2),
      DSAT_Pct: a.dsatPct.toFixed(2),
      Avg_ASA_Seconds: a.avgAsa != null ? Math.round(a.avgAsa) : '',
      Avg_AWT_Seconds: a.avgAwt != null ? Math.round(a.avgAwt) : '',
      Avg_ART_Seconds: a.avgArt != null ? Math.round(a.avgArt) : '',
      Avg_AHT_Seconds: a.avgAht != null ? Math.round(a.avgAht) : '',
      Avg_AHT_by_Operator_Seconds: a.avgAhtOperator != null ? Math.round(a.avgAhtOperator) : '',
      Avg_AHT_by_Strike_Seconds: a.avgAhtStrike != null ? Math.round(a.avgAhtStrike) : '',
      Service_Level_Pct: a.serviceLevelPct.toFixed(2),
      Closed_Rate_Pct: a.closedRate.toFixed(2),
    }));
    exportToCsv(rows, `team-performance-${new Date().toISOString().split('T')[0]}.csv`);
  }, [agents]);

  if (!hasData) {
    return <EmptyState />;
  }

  if (agents.length === 0) {
    return (
      <div className="bg-themed-card rounded-2xl border border-themed p-8 text-center">
        <Users2 size={28} className="mx-auto text-themed-muted mb-2" />
        <h3 className="text-sm font-semibold text-themed mb-1">No agent data in the current selection</h3>
        <p className="text-xs text-themed-muted">
          Human-handled cases with an operator name are needed. Adjust the filters above or check the
          uploaded dataset.
        </p>
      </div>
    );
  }

  return (
    <div ref={contentRef} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-themed flex items-center gap-2">
            <Users2 size={18} className="text-lime" />
            Team Performance
          </h2>
          <p className="text-xs text-themed-muted mt-0.5">
            Deep dive on {agents.length} agent{agents.length === 1 ? '' : 's'} · drag panels to move,
            drag edges to resize · click a bar / row to open a full agent drill-down
          </p>
        </div>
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
            onClick={handleExportAgentsCsv}
            className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition px-3 py-1.5 rounded-lg border border-themed hover:border-lime/30"
          >
            <Download size={13} />
            Export agents CSV
          </button>
          <button
            onClick={handleExportPagePng}
            disabled={exporting}
            className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition px-3 py-1.5 rounded-lg border border-themed hover:border-lime/30 disabled:opacity-50"
            title="Capture the whole page as an image — every panel also has its own Camera button for single-chart snapshots"
          >
            <Camera size={13} />
            {exporting ? 'Exporting…' : 'Save as PNG'}
          </button>
        </div>
      </div>

      <TeamKpiStrip kpis={teamKpis} />

      <ResponsiveGridLayout
        key={layoutKey}
        className="layout"
        layouts={layouts}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
        cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
        rowHeight={30}
        margin={[12, 12]}
        containerPadding={[0, 0]}
        onLayoutChange={onLayoutChange}
        draggableHandle=".drag-handle"
        resizeHandles={['s', 'w', 'e', 'n', 'sw', 'ne', 'nw', 'se']}
        isBounded={false}
        compactType="vertical"
      >
        {panels.map((p) => (
          <div key={p.key} className="overflow-hidden rounded-2xl">
            {p.node}
          </div>
        ))}
      </ResponsiveGridLayout>

      {selectedAgent && (
        <AgentDrilldown
          data={filtered}
          agentName={selectedAgent}
          onClose={() => setSelectedAgent(null)}
        />
      )}
    </div>
  );
}
