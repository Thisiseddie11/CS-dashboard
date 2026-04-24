import { useDeepAnalysis } from '../../hooks/useDeepAnalysis';
import type { NormalizedRow } from '../../types';
import Methodology from './Methodology';
import Section1RepeatFcr from './Section1RepeatFcr';
import Section2Bot from './Section2Bot';
import Section3Correlation from './Section3Correlation';
import Section4Dsat from './Section4Dsat';
import Section5Percentiles from './Section5Percentiles';
import Section6Heatmaps from './Section6Heatmaps';
import Section7Agents from './Section7Agents';
import Section8Geo from './Section8Geo';

export default function DeepAnalysisPage({ data }: { data: NormalizedRow[] }) {
  const model = useDeepAnalysis(data);

  if (data.length === 0) {
    return <p className="text-sm text-themed-muted py-8 text-center">Load KPI data to run deep analysis.</p>;
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-themed-muted">
        {model.meta.rowCount.toLocaleString()} rows · {model.meta.humanRows.toLocaleString()} human ·{' '}
        {model.meta.botRows.toLocaleString()} bot — metrics share one pre-aggregated pass.
      </p>

      <Section1RepeatFcr data={model.section1} />
      <Section2Bot data={model.section2} />
      <Section3Correlation data={model.section3} />
      <Section4Dsat data={model.section4} />
      <Section5Percentiles data={model.section5} />
      <Section6Heatmaps data={model.section6} />
      <Section7Agents data={model.section7} />
      <Section8Geo data={model.section8} />

      <Methodology />
    </div>
  );
}
