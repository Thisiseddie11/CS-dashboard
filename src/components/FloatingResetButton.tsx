import { useMemo, useState } from 'react';
import { RotateCcw, Filter, X, ChevronUp, ChevronDown, Clock, Calendar, Tag } from 'lucide-react';
import { useStore } from '../store/useStore';
import { getUniqueValues } from '../utils/filtering';
import type { Granularity, MultiFilterKey } from '../types';
import MultiSelect from './MultiSelect';

const GRANULARITY_OPTIONS: { value: Granularity; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: '30min', label: '30m' },
  { value: '1hour', label: '1h' },
  { value: 'daily', label: 'Day' },
  { value: 'weekly', label: 'Week' },
];

const PILL_FILTER_CONFIG: { key: MultiFilterKey; label: string }[] = [
  { key: 'handlerType', label: 'Handler' },
  { key: 'country', label: 'Country' },
  { key: 'agent', label: 'Agent' },
  { key: 'contactCategory', label: 'Category' },
  { key: 'sentiment', label: 'Satisfaction' },
  { key: 'language', label: 'Language' },
  { key: 'vertical', label: 'Vertical' },
  { key: 'contactChannel', label: 'Channel' },
  { key: 'status', label: 'Status' },
];

export default function FloatingFilterBar() {
  const rawData = useStore((s) => s.rawData);
  const filters = useStore((s) => s.filters);
  const setFilter = useStore((s) => s.setFilter);
  const resetFilters = useStore((s) => s.resetFilters);
  const granularity = useStore((s) => s.granularity);
  const setGranularity = useStore((s) => s.setGranularity);
  const showAllLabels = useStore((s) => s.showAllLabels);
  const setShowAllLabels = useStore((s) => s.setShowAllLabels);
  const [expanded, setExpanded] = useState(true);

  const activeCount = useMemo(() => {
    let n = 0;
    for (const [, value] of Object.entries(filters)) {
      if (Array.isArray(value)) n += value.length > 0 ? 1 : 0;
      else if (typeof value === 'string' && value !== '') n += 1;
    }
    return n;
  }, [filters]);

  const options = useMemo(() => ({
    country: getUniqueValues(rawData, 'country'),
    agent: getUniqueValues(rawData, 'operator').filter(Boolean),
    contactCategory: getUniqueValues(rawData, 'contactCategory'),
    language: getUniqueValues(rawData, 'language'),
    vertical: getUniqueValues(rawData, 'vertical'),
    contactChannel: getUniqueValues(rawData, 'contactChannel'),
    sentiment: ['CSAT', 'DSAT', 'Neutral', 'Without answer'],
    status: getUniqueValues(rawData, 'status'),
  }), [rawData]);

  const dateRange = useMemo(() => {
    return rawData.reduce<{ min: number; max: number } | null>((acc, r) => {
      if (!r.date) return acc;
      const t = r.date.getTime();
      if (!acc) return { min: t, max: t };
      return { min: t < acc.min ? t : acc.min, max: t > acc.max ? t : acc.max };
    }, null);
  }, [rawData]);
  const minDateStr = dateRange ? new Date(dateRange.min).toISOString().split('T')[0] : '';
  const maxDateStr = dateRange ? new Date(dateRange.max).toISOString().split('T')[0] : '';

  // Active pills: one pill per selected value, so the user can remove a single
  // value without resetting the whole filter.
  const activeTags = useMemo(() => {
    const tags: { key: MultiFilterKey | 'dateFrom' | 'dateTo'; label: string; value: string; onRemove: () => void }[] = [];
    for (const { key, label } of PILL_FILTER_CONFIG) {
      const values = filters[key];
      for (const v of values) {
        tags.push({
          key,
          label,
          value: v,
          onRemove: () => setFilter(key, values.filter((x) => x !== v)),
        });
      }
    }
    if (filters.dateFrom) {
      tags.push({
        key: 'dateFrom',
        label: 'From',
        value: filters.dateFrom,
        onRemove: () => setFilter('dateFrom', ''),
      });
    }
    if (filters.dateTo) {
      tags.push({
        key: 'dateTo',
        label: 'To',
        value: filters.dateTo,
        onRemove: () => setFilter('dateTo', ''),
      });
    }
    return tags;
  }, [filters, setFilter]);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[110]">
      <div className="max-w-[1600px] mx-auto px-4 lg:px-6 pb-3">
        <div className="bg-themed-card/95 backdrop-blur-lg border border-themed rounded-2xl shadow-2xl shadow-black/20">
          {/* Collapsed bar: toggle + active pills + reset */}
          <div className="flex items-center gap-2 px-4 py-2">
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1.5 shrink-0 accent-bg px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition hover:opacity-90"
            >
              <Filter size={12} />
              Filters
              {activeCount > 0 && (
                <span className="bg-ink text-lime text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {activeCount}
                </span>
              )}
              {expanded ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
            </button>

            {/* Active filter pills (always visible) */}
            <div className="flex-1 flex items-center gap-1.5 overflow-x-auto min-w-0">
              {activeTags.map((tag, i) => (
                <span
                  key={`${tag.key}-${tag.value}-${i}`}
                  className="shrink-0 flex items-center gap-1 bg-lime/10 border border-lime/20 text-[10px] font-medium text-themed px-2 py-0.5 rounded-full"
                >
                  <span className="text-themed-muted">{tag.label}:</span>
                  <span>{tag.value}</span>
                  <button
                    onClick={tag.onRemove}
                    className="text-themed-muted hover:text-dsat transition ml-0.5"
                    title={`Remove ${tag.label}: ${tag.value}`}
                  >
                    <X size={9} />
                  </button>
                </span>
              ))}
            </div>

            <button
              onClick={() => setShowAllLabels(!showAllLabels)}
              title={showAllLabels ? 'Hide numbers on all charts' : 'Show numbers on all charts'}
              className={`shrink-0 flex items-center gap-1 text-[11px] font-medium transition px-2 py-1 rounded-md ${
                showAllLabels
                  ? 'accent-bg'
                  : 'text-themed-muted hover:text-themed bg-themed-surface border border-themed'
              }`}
            >
              <Tag size={11} />
              {showAllLabels ? 'Numbers ON' : 'Numbers'}
            </button>

            {activeCount > 0 && (
              <button
                onClick={resetFilters}
                className="shrink-0 flex items-center gap-1 text-[11px] text-themed-muted hover:text-dsat transition px-2 py-1"
              >
                <RotateCcw size={11} />
                Reset
              </button>
            )}
          </div>

          {/* Expanded quick-filter selects */}
          {expanded && (
            <div className="px-4 pb-3 pt-1 border-t border-themed">
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-0.5 pr-2 mr-1 border-r border-themed">
                  <span className="text-[8px] font-semibold uppercase tracking-widest text-themed-muted flex items-center gap-1">
                    <Clock size={9} />
                    Granularity
                  </span>
                  <div className="flex items-center gap-1">
                    {GRANULARITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setGranularity(opt.value)}
                        className={`px-2 py-1 text-[11px] rounded-md font-medium transition ${
                          granularity === opt.value
                            ? 'accent-bg'
                            : 'text-themed-muted hover:text-themed bg-themed-surface border border-themed'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <MultiSelect
                  compact
                  label="Handler"
                  value={filters.handlerType}
                  options={['Human', 'Bot']}
                  onChange={(v) => setFilter('handlerType', v)}
                />
                <MultiSelect
                  compact
                  label="Country"
                  value={filters.country}
                  options={options.country}
                  onChange={(v) => setFilter('country', v)}
                />
                <MultiSelect
                  compact
                  label="Agent"
                  value={filters.agent}
                  options={options.agent}
                  onChange={(v) => setFilter('agent', v)}
                />
                <MultiSelect
                  compact
                  label="Category"
                  value={filters.contactCategory}
                  options={options.contactCategory}
                  onChange={(v) => setFilter('contactCategory', v)}
                />
                <MultiSelect
                  compact
                  label="Satisfaction"
                  value={filters.sentiment}
                  options={options.sentiment}
                  onChange={(v) => setFilter('sentiment', v)}
                />
                <MultiSelect
                  compact
                  label="Language"
                  value={filters.language}
                  options={options.language}
                  onChange={(v) => setFilter('language', v)}
                />
                <MultiSelect
                  compact
                  label="Vertical"
                  value={filters.vertical}
                  options={options.vertical}
                  onChange={(v) => setFilter('vertical', v)}
                />
                <MultiSelect
                  compact
                  label="Channel"
                  value={filters.contactChannel}
                  options={options.contactChannel}
                  onChange={(v) => setFilter('contactChannel', v)}
                />
                <MultiSelect
                  compact
                  label="Status"
                  value={filters.status}
                  options={options.status}
                  onChange={(v) => setFilter('status', v)}
                />

                <div className="flex flex-col gap-0.5 pl-2 ml-1 border-l border-themed">
                  <span className="text-[8px] font-semibold uppercase tracking-widest text-themed-muted flex items-center gap-1">
                    <Calendar size={9} />
                    Date range
                  </span>
                  <div className="flex items-center gap-1">
                    <input
                      type="date"
                      value={filters.dateFrom}
                      min={minDateStr}
                      max={maxDateStr}
                      onChange={(e) => setFilter('dateFrom', e.target.value)}
                      className={`text-[11px] rounded-md px-2 py-1 border focus:outline-none focus:ring-1 focus:ring-lime/40 transition ${
                        filters.dateFrom
                          ? 'bg-lime/10 border-lime/40 text-themed font-medium'
                          : 'bg-themed-surface border-themed text-themed-secondary'
                      }`}
                    />
                    <span className="text-[10px] text-themed-muted">→</span>
                    <input
                      type="date"
                      value={filters.dateTo}
                      min={minDateStr}
                      max={maxDateStr}
                      onChange={(e) => setFilter('dateTo', e.target.value)}
                      className={`text-[11px] rounded-md px-2 py-1 border focus:outline-none focus:ring-1 focus:ring-lime/40 transition ${
                        filters.dateTo
                          ? 'bg-lime/10 border-lime/40 text-themed font-medium'
                          : 'bg-themed-surface border-themed text-themed-secondary'
                      }`}
                    />
                    {(filters.dateFrom || filters.dateTo) && (
                      <button
                        onClick={() => { setFilter('dateFrom', ''); setFilter('dateTo', ''); }}
                        title="Clear dates"
                        className="w-6 h-6 rounded-md flex items-center justify-center text-themed-muted hover:text-dsat hover:bg-dsat/10 transition"
                      >
                        <X size={11} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
