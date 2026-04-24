import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { Section3Correlation as S3 } from '../../utils/deepAnalysis/types';
import DeepSectionCard from './DeepSectionCard';

function corrColor(v: number | null): string {
  if (v == null || Number.isNaN(v)) return '#888';
  if (v >= 0) {
    const t = Math.min(1, v);
    return `rgb(${255},${255 - Math.round(t * 200)},${255 - Math.round(t * 100)})`;
  }
  const t = Math.min(1, -v);
  return `rgb(${255},${200 - Math.round(t * 100)},${200 - Math.round(t * 150)})`;
}

const HEADER_W = 'min-w-[4.5rem] w-[5.5rem] max-w-[6.5rem]';
const DATA_CELL = 'min-w-[2.5rem] flex-1 min-h-9 sm:min-h-10';

export default function Section3Correlation({ data }: { data: S3 }) {
  return (
    <DeepSectionCard title="3 · Correlation matrix" subtitle="Human rows only · Pearson −1…1">
      <p className="text-[9px] text-themed-muted mb-1">Rows and columns: metric titles · Diagonal = 1.00</p>
      <div className="w-full max-w-full overflow-x-auto">
        <div className="inline-block min-w-min border border-themed rounded-lg p-1.5 bg-themed-surface/30">
          {/* column headers */}
          <div className="flex gap-0.5 items-end mb-0.5">
            <div className={`shrink-0 ${HEADER_W} h-14 sm:h-16`} aria-hidden />
            {data.labels.map((label) => (
              <div
                key={`col-${label}`}
                className={`${DATA_CELL} flex items-end justify-center px-0.5 pb-0.5 text-[8px] sm:text-[9px] font-medium text-themed-muted text-center leading-tight`}
                title={label}
              >
                {label}
              </div>
            ))}
          </div>
          {data.matrix.map((row, i) => (
            <div className="flex gap-0.5 mb-0.5 last:mb-0" key={data.labels[i]}>
              <div
                className={`shrink-0 ${HEADER_W} flex items-center justify-end pr-1.5 pl-0.5 text-[8px] sm:text-[9px] font-medium text-themed-muted text-right leading-tight`}
                title={data.labels[i]}
              >
                {data.labels[i]}
              </div>
              {row.map((cell, j) => (
                <div
                  key={`${i}-${j}`}
                  title={`${data.labels[i]} vs ${data.labels[j]}: ${cell?.toFixed(3) ?? '—'}`}
                  className={`${DATA_CELL} flex items-center justify-center text-[8px] sm:text-[9px] font-semibold tabular-nums rounded border border-themed/40`}
                  style={{
                    backgroundColor: i === j ? '#C1F11D33' : corrColor(cell),
                    color: Math.abs(cell ?? 0) > 0.35 ? '#111' : 'var(--text-primary)',
                  }}
                >
                  {cell == null ? '—' : cell.toFixed(2)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        {[
          { title: 'AHT vs CSAT% (deciles)', pts: data.decileScatter.ahtVsCsat },
          { title: 'Reply vs CSAT% (deciles)', pts: data.decileScatter.replyVsCsat },
          { title: 'Wait vs DSAT% (deciles)', pts: data.decileScatter.waitVsDsat },
        ].map((block) => (
          <div key={block.title} className="h-[180px] min-h-[140px]">
            <p className="text-[10px] text-themed-muted mb-1">{block.title}</p>
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 4, right: 4, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
                <XAxis type="number" dataKey="x" name="Metric" tick={{ fontSize: 8, fill: 'var(--text-muted)' }} />
                <YAxis type="number" dataKey="y" name="%" tick={{ fontSize: 8, fill: 'var(--text-muted)' }} />
                <ZAxis type="number" dataKey="n" range={[40, 400]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  formatter={
                    ((v: unknown, name: string, p: { payload?: { n?: number } }) => [
                      `${Number(v).toFixed(1)}${name === 'y' ? '%' : 's'}`,
                      `${name} (n=${p?.payload?.n ?? '—'})`,
                    ]) as any
                  }
                />
                <Scatter data={block.pts} fill="#C1F11D" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        ))}
      </div>
    </DeepSectionCard>
  );
}
