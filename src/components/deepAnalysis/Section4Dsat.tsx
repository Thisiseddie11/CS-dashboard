import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { Section4Dsat as S4 } from '../../utils/deepAnalysis/types';
import DeepSectionCard from './DeepSectionCard';
import DeepSortableTable from './DeepSortableTable';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Section4Dsat({ data }: { data: S4 }) {
  const leaves = [...data.sunburstNodes]
    .filter((n) => (n.name.match(/\|\|/g) || []).length >= 2)
    .sort((a, b) => b.value - a.value)
    .slice(0, 14)
    .map((n) => ({
      name: n.name.split('||').join(' › ').slice(0, 36),
      value: n.value,
    }));

  const pareto = data.paretoReasons.map((p) => ({
    reason: p.reason.length > 16 ? `${p.reason.slice(0, 14)}…` : p.reason,
    count: p.count,
    cum: Number(p.cumPct.toFixed(1)),
  }));

  const maxHeat = Math.max(1, ...data.hourDowDsat.flat());

  return (
    <DeepSectionCard title="4 · DSAT root cause" subtitle="DSAT rows · Hour × day from creation time">
      <div className="h-[220px] w-full min-h-[180px]">
        <p className="text-[10px] text-themed-muted mb-1">Top DSAT paths (category › reason › detail)</p>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={leaves} layout="vertical" margin={{ left: 4, right: 8, top: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
            <XAxis type="number" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
            <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 8, fill: 'var(--text-muted)' }} />
            <Tooltip formatter={((v: unknown) => [Number(v), 'DSAT count']) as any} contentStyle={{ fontSize: 11 }} />
            <Bar dataKey="value" fill="#EF4444" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="h-[200px] w-full min-h-[160px]">
        <p className="text-[10px] text-themed-muted mb-1">Pareto — top DSAT reasons</p>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={pareto} margin={{ top: 4, right: 12, left: 0, bottom: 28 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
            <XAxis dataKey="reason" tick={{ fontSize: 8, fill: 'var(--text-muted)' }} angle={-20} textAnchor="end" height={50} />
            <YAxis yAxisId="left" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} allowDecimals={false} />
            <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
            <Tooltip contentStyle={{ fontSize: 11 }} />
            <Bar yAxisId="left" dataKey="count" fill="#EF4444" radius={[4, 4, 0, 0]} name="DSAT count" />
            <Line yAxisId="right" type="monotone" dataKey="cum" stroke="#C1F11D" strokeWidth={2} dot={false} name="Cumulative %" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div>
        <p className="text-[10px] text-themed-muted mb-2">DSAT rate % · Hour (rows) × Day (columns)</p>
        <div className="overflow-x-auto">
          <table className="text-[9px] border border-themed rounded-lg overflow-hidden">
            <thead>
              <tr>
                <th className="p-1 border-b border-themed bg-themed-surface/50">Hr</th>
                {DOW.map((d) => (
                  <th key={d} className="p-1 border-b border-themed text-themed-muted font-medium min-w-[36px]">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 24 }, (_, hour) => (
                <tr key={hour}>
                  <td className="p-1 text-themed-muted border-r border-themed bg-themed-surface/30">{hour}</td>
                  {DOW.map((_, dow) => {
                    const v = data.hourDowDsat[dow][hour];
                    const op = 0.15 + (0.85 * v) / maxHeat;
                    return (
                      <td
                        key={`${dow}-${hour}`}
                        className="p-1 text-center border-b border-themed/40 text-themed"
                        style={{ backgroundColor: `rgba(239,68,68,${op})` }}
                        title={`${DOW[dow]} ${hour}:00 — DSAT ${v.toFixed(1)}%`}
                      >
                        {v > 5 ? v.toFixed(0) : ''}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {data.quadrant.hasWow && (
        <div className="h-[220px] w-full min-h-[180px]">
          <p className="text-[10px] text-themed-muted mb-1">Category quadrant · bubble size = current volume</p>
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
              <XAxis type="number" dataKey="x" name="Vol Δ%" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
              <YAxis type="number" dataKey="y" name="CSAT Δpp" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
              <ZAxis type="number" dataKey="z" range={[40, 500]} />
              <ReferenceLine x={0} stroke="#888" strokeDasharray="4 4" />
              <ReferenceLine y={0} stroke="#888" strokeDasharray="4 4" />
              <Tooltip
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                content={({ active, payload }: any) => {
                  if (!active || !payload?.[0]) return null;
                  const p = payload[0].payload as { name: string; x: number; y: number; z: number; flag: boolean };
                  return (
                    <div className="rounded-lg border border-themed bg-themed-card p-2 text-[11px]">
                      <div className="font-semibold text-themed">{p.name}</div>
                      <div>Vol Δ%: {p.x.toFixed(1)}</div>
                      <div>CSAT Δpp: {p.y.toFixed(1)}</div>
                      <div>Volume: {p.z}</div>
                      {p.flag && <div className="text-dsat font-semibold mt-1">Vol↑ CSAT↓</div>}
                    </div>
                  );
                }}
              />
              <Scatter
                data={data.quadrant.points.map((p) => ({
                  name: p.category,
                  x: Number(p.volWowPct.toFixed(2)),
                  y: Number(p.csatWowPct.toFixed(2)),
                  z: p.volume,
                  flag: p.flag,
                  fill: p.flag ? '#EF4444' : '#C1F11D',
                }))}
                shape="circle"
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}

      <DeepSortableTable
        title="Category movement (WoW proxy)"
        exportFileName="deep-dsat-quadrant"
        rows={data.quadrant.points as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'category', header: 'Category' },
          {
            key: 'volWowPct',
            header: 'Vol Δ%',
            render: (r) => `${(r as { volWowPct: number }).volWowPct.toFixed(1)}%`,
          },
          {
            key: 'csatWowPct',
            header: 'CSAT Δpp',
            render: (r) => `${(r as { csatWowPct: number }).csatWowPct.toFixed(1)}`,
          },
          { key: 'volume', header: 'Volume' },
          {
            key: 'flag',
            header: 'Risk',
            sortable: false,
            render: (r) => ((r as { flag: boolean }).flag ? <span className="text-dsat font-semibold">Vol↑ CSAT↓</span> : '—'),
          },
        ]}
      />
      {!data.quadrant.hasWow && (
        <p className="text-[10px] text-themed-muted">Not enough date span for two consecutive 7-day windows.</p>
      )}
    </DeepSectionCard>
  );
}
