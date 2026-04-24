import { useMemo } from 'react';
import type { NormalizedRow, Granularity } from '../types';
import { categoryTrend, timeTrend } from '../utils/aggregation';
import VolumeTrendChart from './charts/VolumeTrendChart';
import SentimentTrendChart from './charts/SentimentTrendChart';
import TimeTrendChart from './charts/TimeTrendChart';
import CategoryTrendChart from './charts/CategoryTrendChart';
import PeakHourChart from './charts/PeakHourChart';
import HumanVsBotChart from './charts/HumanVsBotChart';

interface Props {
  data: NormalizedRow[];
  granularity: Granularity;
  activeFilters: string[];
}

const CATEGORY_CHARTS: {
  field: keyof NormalizedRow;
  title: string;
  subtitle: string;
}[] = [
  { field: 'contactCategory', title: 'Category Trend', subtitle: 'Top contact categories over time' },
  { field: 'contactReason', title: 'Reason Trend', subtitle: 'Top contact reasons over time' },
  { field: 'status', title: 'Status Trend', subtitle: 'Case statuses over time' },
  { field: 'whoContacts', title: 'Who Contacts Trend', subtitle: 'Contact type distribution over time' },
  { field: 'contactChannel', title: 'Contact Channel Trend', subtitle: 'Chat vs email over time' },
  { field: 'vertical', title: 'Vertical Trend', subtitle: 'Business verticals over time' },
];

const TIME_CHARTS: {
  field: 'speedOfAnswer' | 'waitingTime' | 'handleTime' | 'replyTime';
  title: string;
  color: string;
}[] = [
  { field: 'speedOfAnswer', title: 'ASA Trend', color: '#06b6d4' },
  { field: 'waitingTime', title: 'AWT Trend', color: '#3b82f6' },
  { field: 'handleTime', title: 'AHT Trend', color: '#a855f7' },
  { field: 'replyTime', title: 'ART Trend', color: '#f97316' },
];

export default function TrendSection({ data, granularity, activeFilters }: Props) {
  const visibleTimeCharts = useMemo(
    () => TIME_CHARTS.filter(c => timeTrend(data, c.field, granularity).length > 0),
    [data, granularity],
  );

  const visibleCategoryCharts = useMemo(
    () => CATEGORY_CHARTS.filter(c => {
      const { series } = categoryTrend(data, c.field, granularity, 6);
      return series.length > 0;
    }),
    [data, granularity],
  );

  return (
    <div className="space-y-3">
      {/* Volume + Satisfaction */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        <VolumeTrendChart data={data} granularity={granularity} activeFilters={activeFilters} />
        <SentimentTrendChart data={data} granularity={granularity} activeFilters={activeFilters} />
      </div>

      {/* Time metric trends */}
      {visibleTimeCharts.length > 0 && (
        <div
          className="grid gap-3 items-start"
          style={{ gridTemplateColumns: `repeat(auto-fill, minmax(300px, 1fr))` }}
        >
          {visibleTimeCharts.map(c => (
            <TimeTrendChart
              key={c.field}
              data={data} granularity={granularity} field={c.field}
              title={c.title} color={c.color} activeFilters={activeFilters}
            />
          ))}
        </div>
      )}

      {/* Human vs Bot + Peak Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        <HumanVsBotChart data={data} activeFilters={activeFilters} />
        <PeakHourChart data={data} activeFilters={activeFilters} />
      </div>

      {/* Category trends */}
      {visibleCategoryCharts.length > 0 && (
        <div
          className="grid gap-3 items-start"
          style={{ gridTemplateColumns: `repeat(auto-fill, minmax(380px, 1fr))` }}
        >
          {visibleCategoryCharts.map(c => (
            <CategoryTrendChart
              key={c.field}
              data={data} granularity={granularity} field={c.field}
              title={c.title} subtitle={c.subtitle} activeFilters={activeFilters}
            />
          ))}
        </div>
      )}
    </div>
  );
}
