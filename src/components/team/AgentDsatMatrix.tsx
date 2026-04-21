import { useMemo } from 'react';
import type { AgentStats, NormalizedRow } from '../../types';
import { computeAgentCategoryMatrix } from '../../utils/teamMetrics';
import ChartWrapper from '../charts/ChartWrapper';
import type { InsightItem } from '../FullscreenPanel';
import { formatPct } from '../../utils/formatters';

interface Props {
  data: NormalizedRow[];
  agents: AgentStats[];
  activeFilters?: string[];
  onSelectAgent?: (name: string) => void;
  topAgents?: number;
  topCategories?: number;
}

/**
 * Heatmap: rows = agents with most DSATs, cols = top DSAT categories.
 * Cell color intensity scales with the number of DSAT cases in that
 * (agent, category) pair; hover to see exact count + share of the agent's
 * DSATs.
 */
export default function AgentDsatMatrix({
  data,
  agents,
  activeFilters,
  onSelectAgent,
  topAgents = 12,
  topCategories = 8,
}: Props) {
  const matrix = useMemo(
    () => computeAgentCategoryMatrix(data, agents, { topAgents, topCategories }),
    [data, agents, topAgents, topCategories],
  );

  const insights = useMemo<InsightItem[]>(() => {
    if (matrix.agents.length === 0) return [];
    // Hottest cell
    let hot = { agent: '', category: '', count: 0 };
    matrix.counts.forEach((row, i) => {
      row.forEach((v, j) => {
        if (v > hot.count) {
          hot = {
            agent: matrix.agents[i],
            category: matrix.categories[j],
            count: v,
          };
        }
      });
    });
    const topCat = matrix.categories[0];
    const topCatTotal = matrix.categoryTotals[0] ?? 0;
    const teamDsat = matrix.agentTotals.reduce((a, b) => a + b, 0);
    return [
      {
        label: 'Hottest cell',
        value: hot.agent ? `${hot.agent} · ${hot.category}` : '—',
        hint: hot.count ? `${hot.count} DSAT cases` : undefined,
        tone: 'negative',
      },
      {
        label: 'Most common DSAT category',
        value: topCat ?? '—',
        hint: topCat ? `${topCatTotal} of ${teamDsat} · ${formatPct((topCatTotal / (teamDsat || 1)) * 100)}` : undefined,
        tone: 'negative',
      },
      {
        label: 'Agents shown',
        value: `${matrix.agents.length} / ${agents.length}`,
        tone: 'info',
      },
    ];
  }, [matrix, agents.length]);

  return (
    <ChartWrapper
      title="Agent × DSAT Category Heatmap"
      subtitle="Darker cells = more DSAT cases for that agent / category"
      activeFilters={activeFilters}
      insights={insights}
    >
      {matrix.agents.length === 0 ? (
        <div className="h-full flex items-center justify-center text-xs text-themed-muted">
          No DSAT data available for the current selection.
        </div>
      ) : (
        <div className="h-full min-h-0 overflow-auto">
          <Table matrix={matrix} onSelectAgent={onSelectAgent} />
        </div>
      )}
    </ChartWrapper>
  );
}

function Table({
  matrix,
  onSelectAgent,
}: {
  matrix: ReturnType<typeof computeAgentCategoryMatrix>;
  onSelectAgent?: (name: string) => void;
}) {
  const { agents, categories, counts, agentTotals, categoryTotals, maxCell } = matrix;

  const cellBg = (count: number) => {
    if (count === 0) return 'transparent';
    // Quadratic scale so mid-range still shows up, cap around 0.9
    const t = Math.min(1, Math.sqrt(count / Math.max(1, maxCell)));
    const alpha = Math.max(0.08, t * 0.9);
    return `rgba(239, 68, 68, ${alpha.toFixed(2)})`;
  };
  const cellColor = (count: number) => {
    if (count === 0) return 'var(--text-muted)';
    const t = count / Math.max(1, maxCell);
    return t > 0.55 ? '#ffffff' : 'var(--text-primary)';
  };

  return (
    <table className="w-full border-separate border-spacing-0 text-[11px]">
      <thead>
        <tr>
          <th className="sticky left-0 top-0 z-20 bg-themed-card text-left px-2 py-1.5 font-medium text-themed-muted border-b border-themed">
            Agent
          </th>
          {categories.map((c) => (
            <th
              key={c}
              className="sticky top-0 z-10 bg-themed-card px-1.5 py-1.5 font-medium text-themed-muted border-b border-themed"
              title={c}
            >
              <div className="max-w-[96px] truncate mx-auto text-center">{c}</div>
            </th>
          ))}
          <th className="sticky top-0 z-10 bg-themed-card px-2 py-1.5 font-medium text-themed-muted border-b border-themed text-right">
            Σ
          </th>
        </tr>
      </thead>
      <tbody>
        {agents.map((name, i) => {
          const total = agentTotals[i];
          return (
            <tr key={name} className="hover:bg-lime/5">
              <td
                className="sticky left-0 bg-themed-card px-2 py-1 font-medium text-themed whitespace-nowrap border-b border-themed/40 cursor-pointer"
                onClick={() => onSelectAgent?.(name)}
                title={`View ${name}'s drill-down`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-human/15 flex items-center justify-center text-[9px] font-bold text-human shrink-0">
                    {name.charAt(0)}
                  </span>
                  <span className="truncate max-w-[140px]">{name}</span>
                </div>
              </td>
              {counts[i].map((v, j) => {
                const share = total > 0 ? (v / total) * 100 : 0;
                return (
                  <td
                    key={j}
                    className="border-b border-themed/40 text-center tabular-nums"
                    style={{
                      backgroundColor: cellBg(v),
                      color: cellColor(v),
                      minWidth: 60,
                    }}
                    title={`${name} · ${categories[j]}\n${v} DSAT cases (${formatPct(share)} of ${name}'s DSATs)`}
                  >
                    {v > 0 ? v : '·'}
                  </td>
                );
              })}
              <td className="px-2 py-1 text-right font-semibold text-dsat tabular-nums border-b border-themed/40">
                {total}
              </td>
            </tr>
          );
        })}
        <tr className="font-semibold">
          <td className="sticky left-0 bg-themed-card px-2 py-1 text-themed-muted text-right">
            Σ
          </td>
          {categoryTotals.map((t, j) => (
            <td
              key={j}
              className="text-center tabular-nums text-themed-secondary px-1.5 py-1"
            >
              {t}
            </td>
          ))}
          <td className="px-2 py-1 text-right text-dsat tabular-nums">
            {agentTotals.reduce((a, b) => a + b, 0)}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
