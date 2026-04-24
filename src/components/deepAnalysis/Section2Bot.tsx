import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Section2Bot as S2 } from '../../utils/deepAnalysis/types';
import DeepSectionCard from './DeepSectionCard';
import DeepKpiTile from './DeepKpiTile';
import DeepSortableTable from './DeepSortableTable';

export default function Section2Bot({ data }: { data: S2 }) {
  const esc = data.topEscalationCategories.map((x) => ({
    name: x.category.length > 20 ? `${x.category.slice(0, 18)}…` : x.category,
    rate: Number(x.rate.toFixed(1)),
    volume: x.volume,
  }));
  const lang = data.containmentByLanguage.slice(0, 12).map((x) => ({
    name: x.language,
    rate: Number(x.rate.toFixed(1)),
    volume: x.volume,
  }));

  return (
    <DeepSectionCard title="2 · Bot performance" subtitle="Empty operator = bot · Escalation = human within 2h after bot">
      <div className="flex flex-wrap gap-2">
        <DeepKpiTile label="Containment" value={`${data.containmentRate.toFixed(1)}%`} />
        <DeepKpiTile label="Escalation rate" value={`${data.escalationRate.toFixed(1)}%`} variant="red" />
        <DeepKpiTile label="Bot volume" value={data.botVolume.toLocaleString()} />
        <DeepKpiTile label="FTE hrs saved (est.)" value={data.fteHoursSaved.toFixed(1)} hint="Bot vol × human avg AHT" />
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="h-[200px] min-h-[160px]">
          <p className="text-[10px] text-themed-muted mb-1">Top categories by escalation rate</p>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={esc} layout="vertical" margin={{ left: 8, right: 8, top: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
              <XAxis type="number" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
              <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 8, fill: 'var(--text-muted)' }} />
              <Tooltip formatter={((v: unknown) => [`${Number(v)}%`, 'Escalation rate']) as any} contentStyle={{ fontSize: 11 }} />
              <Bar dataKey="rate" fill="#EF4444" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="h-[200px] min-h-[160px]">
          <p className="text-[10px] text-themed-muted mb-1">Containment % by language</p>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={lang} margin={{ top: 4, right: 8, left: 0, bottom: 32 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.35} />
              <XAxis dataKey="name" angle={-25} textAnchor="end" height={50} tick={{ fontSize: 8, fill: 'var(--text-muted)' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
              <Tooltip formatter={((v: unknown) => [`${Number(v)}%`, 'Containment']) as any} contentStyle={{ fontSize: 11 }} />
              <Bar dataKey="rate" fill="#C1F11D" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <DeepSortableTable
        exportFileName="deep-bot-by-language"
        rows={data.languageTable as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'language', header: 'Language' },
          { key: 'botVolume', header: 'Bot volume' },
          {
            key: 'containmentPct',
            header: 'Containment %',
            render: (r) => `${(r as { containmentPct: number }).containmentPct.toFixed(1)}%`,
          },
          { key: 'topFailureReason', header: 'Top failure (proxy)' },
        ]}
      />
    </DeepSectionCard>
  );
}
