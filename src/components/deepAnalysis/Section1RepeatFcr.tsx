import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Section1RepeatFcr as S1 } from '../../utils/deepAnalysis/types';
import DeepSectionCard from './DeepSectionCard';
import DeepKpiTile from './DeepKpiTile';
import DeepSortableTable from './DeepSortableTable';

export default function Section1RepeatFcr({ data }: { data: S1 }) {
  const paretoData = data.paretoUsers.map((p, i) => ({
    idx: i + 1,
    pctUsers: Number(p.pctUsers.toFixed(2)),
    cumVol: Number(p.cumVolPct.toFixed(2)),
  }));
  const histData = data.contactBuckets.map((b) => ({ name: b.label, count: b.count }));

  return (
    <DeepSectionCard
      title="1 · Repeat contact & FCR"
      subtitle="Same User ID within time windows · Creation Time ordering"
    >
      <div className="flex flex-wrap gap-2">
        <DeepKpiTile label="Repeat @24h" value={`${data.repeatRate24h.toFixed(1)}%`} />
        <DeepKpiTile label="Repeat @72h" value={`${data.repeatRate72h.toFixed(1)}%`} />
        <DeepKpiTile label="Repeat @7d" value={`${data.repeatRate7d.toFixed(1)}%`} />
        <DeepKpiTile label="Repeat @30d" value={`${data.repeatRate30d.toFixed(1)}%`} />
        <DeepKpiTile label="FCR proxy" value={`${data.fcrProxy.toFixed(1)}%`} hint="100% − Repeat@72h" />
      </div>

      <DeepSortableTable
        title="Sticky issues (top 15 by repeat @72h)"
        exportFileName="deep-sticky-issues"
        rows={data.stickyIssues as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'reason', header: 'Contact Reason' },
          {
            key: 'repeatRate72h',
            header: 'Repeat @72h %',
            render: (r) => `${(r as { repeatRate72h: number }).repeatRate72h.toFixed(1)}%`,
            csv: (r) => (r as { repeatRate72h: number }).repeatRate72h,
          },
          { key: 'volume', header: 'Volume' },
          {
            key: 'dsatPct',
            header: 'DSAT %',
            render: (r) => `${(r as { dsatPct: number }).dsatPct.toFixed(1)}%`,
            className: 'text-dsat',
            csv: (r) => (r as { dsatPct: number }).dsatPct,
          },
        ]}
      />

      <div className="h-[220px] w-full min-h-[180px]">
        <p className="text-[10px] text-themed-muted mb-1">Pareto: cumulative volume % vs ranked users %</p>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={paretoData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.4} />
            <XAxis dataKey="pctUsers" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} name="% users" />
            <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} domain={[0, 100]} />
            <Tooltip
              formatter={((v: unknown, n: string) => [
                `${Number(v).toFixed(1)}%`,
                n === 'cumVol' ? 'Cumulative volume' : n,
              ]) as any}
              contentStyle={{ fontSize: 11, borderRadius: 8 }}
            />
            <ReferenceLine x={20} stroke="#C1F11D" strokeDasharray="4 4" label={{ value: '20%', fill: '#C1F11D', fontSize: 9 }} />
            <ReferenceLine y={80} stroke="#C1F11D" strokeDasharray="4 4" label={{ value: '80%', fill: '#C1F11D', fontSize: 9 }} />
            <Line type="monotone" dataKey="cumVol" stroke="#C1F11D" strokeWidth={2} dot={false} name="Cumulative volume %" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="h-[180px] w-full min-h-[140px]">
        <p className="text-[10px] text-themed-muted mb-1">Contacts per user</p>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={histData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.4} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} allowDecimals={false} />
            <Tooltip formatter={((v: unknown) => [Number(v), 'Users']) as any} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
            <Bar dataKey="count" fill="#C1F11D" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <DeepSortableTable
        title="Top 50 high-effort users"
        exportFileName="deep-high-effort-users"
        rows={data.highEffortUsers as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'userId', header: 'User ID' },
          { key: 'contactCount', header: 'Contacts' },
          { key: 'categoriesTouched', header: 'Categories' },
          { key: 'csatCount', header: 'CSAT' },
          { key: 'dsatCount', header: 'DSAT', className: 'text-dsat' },
          { key: 'lastContact', header: 'Last contact' },
        ]}
      />
    </DeepSectionCard>
  );
}
