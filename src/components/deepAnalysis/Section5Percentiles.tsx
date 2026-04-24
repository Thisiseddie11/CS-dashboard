import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Section5Percentiles as S5 } from '../../utils/deepAnalysis/types';
import DeepSectionCard from './DeepSectionCard';
import DeepSortableTable from './DeepSortableTable';

function fmtSec(v: number | null): string {
  if (v == null) return '—';
  if (v >= 3600) return `${(v / 3600).toFixed(2)}h`;
  if (v >= 60) return `${(v / 60).toFixed(1)}m`;
  return `${v.toFixed(0)}s`;
}

export default function Section5Percentiles({ data }: { data: S5 }) {
  const hist = data.replyHistogram.map((b) => ({
    label: `${Math.round(b.bucketStart)}–${Math.round(b.bucketEnd)}s`,
    count: b.count,
  }));

  return (
    <DeepSectionCard title="5 · Response time percentiles" subtitle="Human-handled rows · seconds">
      <DeepSortableTable
        exportFileName="deep-percentiles-overall"
        rows={data.overall as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'metric', header: 'Metric' },
          { key: 'p50', header: 'P50', render: (r) => fmtSec((r as { p50: number | null }).p50) },
          { key: 'p90', header: 'P90', render: (r) => fmtSec((r as { p90: number | null }).p90) },
          { key: 'p95', header: 'P95', render: (r) => fmtSec((r as { p95: number | null }).p95) },
          { key: 'avg', header: 'Avg', render: (r) => fmtSec((r as { avg: number | null }).avg) },
        ]}
      />

      {data.byLanguage.map((bl) => (
        <DeepSortableTable
          key={bl.language}
          title={`By language · ${bl.language}`}
          exportFileName={`deep-percentiles-lang-${bl.language}`}
          rows={bl.rows as unknown as Record<string, unknown>[]}
          columns={[
            { key: 'metric', header: 'Metric' },
            { key: 'p50', header: 'P50', render: (r) => fmtSec((r as { p50: number | null }).p50) },
            { key: 'p90', header: 'P90', render: (r) => fmtSec((r as { p90: number | null }).p90) },
            { key: 'p95', header: 'P95', render: (r) => fmtSec((r as { p95: number | null }).p95) },
            { key: 'avg', header: 'Avg', render: (r) => fmtSec((r as { avg: number | null }).avg) },
          ]}
        />
      ))}

      {data.byCategory.map((bc) => (
        <DeepSortableTable
          key={bc.category}
          title={`By category · ${bc.category}`}
          exportFileName={`deep-percentiles-cat-${bc.category}`}
          rows={bc.rows as unknown as Record<string, unknown>[]}
          columns={[
            { key: 'metric', header: 'Metric' },
            { key: 'p50', header: 'P50', render: (r) => fmtSec((r as { p50: number | null }).p50) },
            { key: 'p90', header: 'P90', render: (r) => fmtSec((r as { p90: number | null }).p90) },
            { key: 'p95', header: 'P95', render: (r) => fmtSec((r as { p95: number | null }).p95) },
            { key: 'avg', header: 'Avg', render: (r) => fmtSec((r as { avg: number | null }).avg) },
          ]}
        />
      ))}

      <div className="h-[200px] w-full min-h-[160px]">
        <p className="text-[10px] text-themed-muted mb-1">Reply time distribution</p>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={hist} margin={{ top: 4, right: 12, left: 0, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
            <XAxis dataKey="label" tick={{ fontSize: 8, fill: 'var(--text-muted)' }} angle={-30} textAnchor="end" height={55} />
            <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} allowDecimals={false} />
            <Tooltip formatter={((v: unknown) => [Number(v), 'Count']) as any} contentStyle={{ fontSize: 11 }} />
            <Bar dataKey="count" fill="#C1F11D" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <p className="text-[9px] text-themed-muted mt-1">
          P50 {fmtSec(data.replyLines.p50)} · P90 {fmtSec(data.replyLines.p90)} · P95 {fmtSec(data.replyLines.p95)} (see vertical lime guides in chart where buckets align)
        </p>
      </div>
    </DeepSectionCard>
  );
}
