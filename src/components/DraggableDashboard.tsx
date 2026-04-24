import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { WidthProvider, ResponsiveReactGridLayout } from 'react-grid-layout/legacy';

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
import type { NormalizedRow, Granularity, AgentStats } from '../types';
import { categoryTrend, timeTrend } from '../utils/aggregation';
import { computeBreakdown } from '../utils/metrics';
import VolumeTrendChart from './charts/VolumeTrendChart';
import SentimentTrendChart from './charts/SentimentTrendChart';
import TimeTrendChart from './charts/TimeTrendChart';
import CategoryTrendChart from './charts/CategoryTrendChart';
import PeakHourChart from './charts/PeakHourChart';
import HumanVsBotChart from './charts/HumanVsBotChart';
import AgentsTable from './AgentsTable';
import AgentScatterChart from './charts/AgentScatterChart';
import { BREAKDOWNS, BreakdownCard } from './BreakdownTables';

const LAYOUT_STORAGE_KEY = 'cs-dashboard-layouts-v2';

interface Props {
  data: NormalizedRow[];
  granularity: Granularity;
  activeFilters: string[];
  agents: AgentStats[];
  onSelectAgent: (name: string) => void;
}

const TIME_CHARTS: {
  field: 'speedOfAnswer' | 'waitingTime' | 'handleTime' | 'replyTime';
  title: string;
  color: string;
}[] = [
  { field: 'speedOfAnswer', title: 'ASA Trend', color: '#06b6d4' },
  { field: 'waitingTime', title: 'AWT Trend', color: '#3b82f6' },
  { field: 'handleTime', title: 'AHT Trend', color: '#a855f7' },
  { field: 'replyTime', title: 'ART Trend', color: '#f97316' },
];

const CATEGORY_CHARTS: {
  field: keyof NormalizedRow;
  title: string;
  subtitle: string;
}[] = [
  { field: 'contactCategory', title: 'Category Trend', subtitle: 'Top contact categories over time' },
  { field: 'contactReason', title: 'Reason Trend', subtitle: 'Top contact reasons over time' },
  { field: 'status', title: 'Status Trend', subtitle: 'Case statuses over time' },
  { field: 'whoContacts', title: 'Who Contacts Trend', subtitle: 'Contact type distribution over time' },
  { field: 'contactChannel', title: 'Contact Channel Trend', subtitle: 'Chat vs email (KPI column) over time' },
  { field: 'vertical', title: 'Vertical Trend', subtitle: 'Business verticals over time' },
];

function buildDefaultLayout(panels: { key: string }[]): LayoutItem[] {
  // 12-col grid, each panel default 6 wide x 10 rows tall, auto-flowing
  const layout: LayoutItem[] = [];
  let x = 0;
  let y = 0;
  const rowH = 10;
  for (const p of panels) {
    // Special defaults
    let w = 6;
    let h = rowH;
    if (p.key.startsWith('breakdown-')) { w = 4; h = 8; }
    if (p.key === 'agents-scatter' || p.key === 'agents-table') { w = 6; h = 12; }
    if (p.key === 'human-bot' || p.key === 'peak-hour') { w = 6; h = 9; }
    if (p.key.startsWith('time-')) { w = 6; h = 8; }
    if (p.key.startsWith('category-')) { w = 6; h = 10; }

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

export function clearSavedLayouts() {
  try { localStorage.removeItem(LAYOUT_STORAGE_KEY); } catch { /* noop */ }
}

export default function DraggableDashboard({
  data, granularity, activeFilters, agents, onSelectAgent,
}: Props) {
  const panels = useMemo(() => {
    const list: { key: string; node: ReactNode }[] = [];

    list.push({
      key: 'volume',
      node: <VolumeTrendChart data={data} granularity={granularity} activeFilters={activeFilters} />,
    });
    list.push({
      key: 'satisfaction',
      node: <SentimentTrendChart data={data} granularity={granularity} activeFilters={activeFilters} />,
    });

    for (const c of TIME_CHARTS) {
      if (timeTrend(data, c.field, granularity).length === 0) continue;
      list.push({
        key: `time-${c.field}`,
        node: (
          <TimeTrendChart data={data} granularity={granularity} field={c.field} title={c.title} color={c.color} activeFilters={activeFilters} />
        ),
      });
    }

    list.push({
      key: 'human-bot',
      node: <HumanVsBotChart data={data} activeFilters={activeFilters} />,
    });
    list.push({
      key: 'peak-hour',
      node: <PeakHourChart data={data} activeFilters={activeFilters} />,
    });

    if (agents.length > 0) {
      list.push({
        key: 'agents-table',
        node: <AgentsTable agents={agents} onSelect={onSelectAgent} />,
      });
    }
    if (agents.length > 1) {
      list.push({
        key: 'agents-scatter',
        node: <AgentScatterChart agents={agents} onSelect={onSelectAgent} activeFilters={activeFilters} />,
      });
    }

    for (const c of CATEGORY_CHARTS) {
      const { series } = categoryTrend(data, c.field, granularity, 6);
      if (series.length === 0) continue;
      list.push({
        key: `category-${String(c.field)}`,
        node: (
          <CategoryTrendChart data={data} granularity={granularity} field={c.field} title={c.title} subtitle={c.subtitle} activeFilters={activeFilters} />
        ),
      });
    }

    for (const b of BREAKDOWNS) {
      const items = computeBreakdown(data, b.field);
      if (items.length === 0) continue;
      list.push({
        key: `breakdown-${String(b.field)}`,
        node: <BreakdownCard label={b.label} items={items} filterKey={b.filterKey} />,
      });
    }

    return list;
  }, [data, granularity, activeFilters, agents, onSelectAgent]);

  const defaultLayout = useMemo(() => buildDefaultLayout(panels), [panels]);

  const [layouts, setLayouts] = useState<Layouts>(() => {
    const saved = loadLayouts();
    if (saved) return saved;
    return { lg: defaultLayout };
  });

  // When new panels appear (e.g. filter removes/adds data), make sure each panel has a layout entry.
  useEffect(() => {
    setLayouts((prev: Layouts) => {
      const next: Layouts = { ...prev };
      const breakpoints = ['lg', 'md', 'sm', 'xs', 'xxs'] as const;
      const panelKeys = new Set(panels.map(p => p.key));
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

  return (
    <ResponsiveGridLayout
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
        <div key={p.key} className="overflow-hidden rounded-2xl">{p.node}</div>
      ))}
    </ResponsiveGridLayout>
  );
}
