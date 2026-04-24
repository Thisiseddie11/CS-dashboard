import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { Section7Agents as S7 } from '../../utils/deepAnalysis/types';
import DeepSectionCard from './DeepSectionCard';
import DeepKpiTile from './DeepKpiTile';
import DeepSortableTable from './DeepSortableTable';

export default function Section7Agents({ data }: { data: S7 }) {
  const sc = data.zScatter.map((z) => ({
    name: z.agent.length > 14 ? `${z.agent.slice(0, 12)}…` : z.agent,
    x: Number(z.zAht.toFixed(2)),
    y: Number(z.zCsat.toFixed(2)),
    z: z.volume,
  }));

  return (
    <DeepSectionCard title="7 · Agent deep metrics" subtitle="Human operators · 24h multi-operator = handoff">
      <DeepKpiTile label="Handoff rate (24h)" value={`${data.handoffRate.toFixed(1)}%`} hint="Users with 2+ operators within 24h" />

      <DeepSortableTable
        title="Normalized CSAT (indirect standardization)"
        exportFileName="deep-agent-normalized-csat"
        rows={data.normalizedCsat as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'agent', header: 'Agent' },
          {
            key: 'rawCsat',
            header: 'Raw CSAT %',
            render: (r) => `${(r as { rawCsat: number }).rawCsat.toFixed(1)}%`,
          },
          {
            key: 'normalizedCsat',
            header: 'Normalized %',
            render: (r) => `${(r as { normalizedCsat: number }).normalizedCsat.toFixed(1)}%`,
          },
          {
            key: 'delta',
            header: 'Delta',
            render: (r) => `${(r as { delta: number }).delta.toFixed(2)}pp`,
          },
          { key: 'volume', header: 'Volume' },
        ]}
      />

      <div className="h-[280px] w-full min-h-[220px]">
        <p className="text-[10px] text-themed-muted mb-1">Z-score · CSAT (Y) vs AHT (X) · bubble size = volume</p>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
            <XAxis type="number" dataKey="x" name="Z-AHT" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
            <YAxis type="number" dataKey="y" name="Z-CSAT" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
            <ZAxis type="number" dataKey="z" range={[30, 500]} />
            <ReferenceLine x={0} stroke="#888" strokeDasharray="4 4" />
            <ReferenceLine y={0} stroke="#888" strokeDasharray="4 4" />
            <Tooltip
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              content={({ active, payload }: any) => {
                if (!active || !payload?.[0]) return null;
                const p = payload[0].payload as { name: string; x: number; y: number; z: number };
                return (
                  <div className="rounded-lg border border-themed bg-themed-card p-2 text-[11px]">
                    <div className="font-semibold text-themed">{p.name}</div>
                    <div>Z-AHT: {p.x}</div>
                    <div>Z-CSAT: {p.y}</div>
                    <div>Volume: {p.z}</div>
                  </div>
                );
              }}
            />
            <Scatter data={sc} fill="#C1F11D" />
          </ScatterChart>
        </ResponsiveContainer>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[8px] text-themed-muted mt-1 text-center">
          <span className="text-lime">★ Star (+CSAT +AHT Z)</span>
          <span className="text-dsat">Fast / weak CX (+AHT −CSAT)</span>
          <span>Slow / loved (−AHT +CSAT)</span>
          <span className="text-dsat">Needs coaching (−CSAT −AHT)</span>
        </div>
      </div>
    </DeepSectionCard>
  );
}
