import type { Section6Heatmaps as S6 } from '../../utils/deepAnalysis/types';
import DeepSectionCard from './DeepSectionCard';
import DeepSortableTable from './DeepSortableTable';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function HeatBlock({
  title,
  data,
  maxVal,
  higherIsBetter,
}: {
  title: string;
  data: number[][];
  maxVal: number;
  higherIsBetter: boolean;
}) {
  return (
    <div className="rounded-xl border border-themed p-2 bg-themed-surface/20 min-w-0">
      <div className="text-[10px] font-medium text-themed-muted mb-1 text-center">{title}</div>
      <div className="overflow-x-auto">
        <table className="w-full text-[7px] border-collapse">
          <thead>
            <tr>
              <th className="p-0.5" />
              {DOW.map((d) => (
                <th key={d} className="p-0.5 text-themed-muted font-normal">
                  {d.slice(0, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 24 }, (_, hour) => (
              <tr key={hour}>
                <td className="pr-1 text-themed-muted whitespace-nowrap">{hour}</td>
                {DOW.map((_, dow) => {
                  const v = data[dow][hour];
                  const q = maxVal > 0 ? Math.min(1, Math.max(0, v / maxVal)) : 0;
                  const score = higherIsBetter ? q : 1 - q;
                  const hue = Math.round(120 * score);
                  const bg = `hsl(${hue} 65% ${38 + (1 - score) * 12}%)`;
                  return (
                    <td
                      key={dow}
                      className="p-0 border border-themed/30 w-5 h-4"
                      style={{ backgroundColor: bg }}
                      title={`${DOW[dow]} ${hour}:00 — ${v.toFixed(1)}${title.includes('Volume') ? '' : '%'}`}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Section6Heatmaps({ data }: { data: S6 }) {
  const maxVol = Math.max(1, ...data.volume.flat());

  return (
    <DeepSectionCard title="6 · Operational heatmaps" subtitle="Hour (rows) × day (columns)">
      <div className="grid sm:grid-cols-2 gap-3">
        <HeatBlock title="Volume" data={data.volume} maxVal={maxVol} higherIsBetter />
        <HeatBlock title="Service level %" data={data.serviceLevelPct} maxVal={100} higherIsBetter />
        <HeatBlock title="CSAT %" data={data.csatPct} maxVal={100} higherIsBetter />
        <HeatBlock title="Bot containment %" data={data.botContainmentPct} maxVal={100} higherIsBetter />
      </div>
      <p className="text-[9px] text-themed-muted">
        Avg bot share {data.teamAvgBotShare.toFixed(3)} · σ {data.botShareStd.toFixed(3)}
      </p>
      <DeepSortableTable
        title="Staffing gap cells (bot share &gt; avg + 1σ, volume ≥ 5)"
        exportFileName="deep-staffing-gaps"
        rows={data.staffingGaps as unknown as Record<string, unknown>[]}
        columns={[
          {
            key: 'dow',
            header: 'Day',
            render: (r) => DOW[(r as { dow: number }).dow],
          },
          { key: 'hour', header: 'Hour' },
          {
            key: 'botShare',
            header: 'Bot share',
            render: (r) => `${((r as { botShare: number }).botShare * 100).toFixed(1)}%`,
          },
          {
            key: 'threshold',
            header: 'Threshold',
            render: (r) => `${((r as { threshold: number }).threshold * 100).toFixed(1)}%`,
          },
        ]}
      />
    </DeepSectionCard>
  );
}
