import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Section8Geo as S8 } from '../../utils/deepAnalysis/types';
import DeepSectionCard from './DeepSectionCard';
import DeepSortableTable from './DeepSortableTable';

export default function Section8Geo({ data }: { data: S8 }) {
  const reasonBars = data.reasonDriverPassenger.map((r) => ({
    name: r.reason.length > 14 ? `${r.reason.slice(0, 12)}…` : r.reason,
    Driver: Number(r.driverRate.toFixed(1)),
    Passenger: Number(r.passengerRate.toFixed(1)),
  }));

  const maxDsat = Math.max(1, ...data.langCatDsat.map((c) => c.dsatPct));

  return (
    <DeepSectionCard title="8 · Geographic & segment hotspots">
      <DeepSortableTable
        title="Cities vs team repeat @72h"
        exportFileName="deep-city-repeat"
        rows={data.cityTable as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'city', header: 'City' },
          { key: 'volume', header: 'Volume' },
          {
            key: 'repeat72',
            header: 'Repeat 72h %',
            render: (r) => {
              const row = r as { repeat72: number; highlight: boolean };
              const pct = `${row.repeat72.toFixed(1)}%`;
              return row.highlight ? <span className="text-dsat font-semibold">{pct}</span> : pct;
            },
          },
          {
            key: 'teamRepeat72',
            header: 'Team avg %',
            render: (r) => `${(r as { teamRepeat72: number }).teamRepeat72.toFixed(1)}%`,
          },
          {
            key: 'delta',
            header: 'Delta',
            render: (r) => `${(r as { delta: number }).delta.toFixed(1)}pp`,
          },
        ]}
      />

      <div className="h-[220px] w-full min-h-[180px]">
        <p className="text-[10px] text-themed-muted mb-1">Repeat rate @72h · Driver vs Passenger (who contacts)</p>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={reasonBars} margin={{ top: 4, right: 8, left: 0, bottom: 48 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
            <XAxis dataKey="name" tick={{ fontSize: 8, fill: 'var(--text-muted)' }} angle={-25} textAnchor="end" height={55} />
            <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} domain={[0, 100]} />
            <Tooltip formatter={((v: unknown) => [`${Number(v)}%`, '']) as any} contentStyle={{ fontSize: 11 }} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Bar dataKey="Driver" fill="#C1F11D" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Passenger" fill="#6366f1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div>
        <p className="text-[10px] text-themed-muted mb-2">DSAT % · Language × category</p>
        <div className="overflow-x-auto">
          <table className="text-[9px] border border-themed rounded-lg">
            <thead>
              <tr>
                <th className="p-1 border-b border-themed bg-themed-surface/50" />
                {data.topCategories.map((c) => (
                  <th key={c} className="p-1 border-b border-themed text-themed-muted max-w-[72px] truncate" title={c}>
                    {c.slice(0, 10)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.topLanguages.map((lang) => (
                <tr key={lang}>
                  <td className="p-1 border-r border-themed text-themed-muted whitespace-nowrap">{lang}</td>
                  {data.topCategories.map((cat) => {
                    const cell = data.langCatDsat.find((x) => x.language === lang && x.category === cat);
                    const v = cell?.dsatPct ?? 0;
                    const op = 0.1 + (0.85 * v) / maxDsat;
                    return (
                      <td
                        key={cat}
                        className="p-1 text-center border-b border-themed/40"
                        style={{ backgroundColor: `rgba(239,68,68,${op})` }}
                        title={`${lang} / ${cat}: ${v.toFixed(1)}% DSAT (${cell?.volume ?? 0} vol)`}
                      >
                        {cell && cell.volume >= 3 ? `${v.toFixed(0)}` : ''}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DeepSectionCard>
  );
}
