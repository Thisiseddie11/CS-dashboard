import { useMemo } from 'react';
import { Filter, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { useStore } from '../store/useStore';
import { getUniqueValues } from '../utils/filtering';
import type { Granularity } from '../types';
import MultiSelect from './MultiSelect';

const GRANULARITY_OPTIONS: { value: Granularity; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: '30min', label: '30 min' },
  { value: '1hour', label: '1 hour' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
];

export default function FilterPanel() {
  const rawData = useStore((s) => s.rawData);
  const filters = useStore((s) => s.filters);
  const setFilter = useStore((s) => s.setFilter);
  const resetFilters = useStore((s) => s.resetFilters);
  const granularity = useStore((s) => s.granularity);
  const setGranularity = useStore((s) => s.setGranularity);
  const filtersOpen = useStore((s) => s.filtersOpen);
  const toggleFilters = useStore((s) => s.toggleFilters);

  const options = useMemo(() => ({
    country: getUniqueValues(rawData, 'country'),
    city: getUniqueValues(rawData, 'city'),
    agent: getUniqueValues(rawData, 'operator').filter(Boolean),
    contactCategory: getUniqueValues(rawData, 'contactCategory'),
    contactReason: getUniqueValues(rawData, 'contactReason'),
    reasonDetails: getUniqueValues(rawData, 'reasonDetails'),
    status: getUniqueValues(rawData, 'status'),
    language: getUniqueValues(rawData, 'language'),
    vertical: getUniqueValues(rawData, 'vertical'),
    whoContacts: getUniqueValues(rawData, 'whoContacts'),
    contactChannel: getUniqueValues(rawData, 'contactChannel'),
    sentiment: ['CSAT', 'DSAT', 'Neutral', 'Without answer'],
  }), [rawData]);

  const activeCount = useMemo(() => {
    let n = 0;
    for (const [, v] of Object.entries(filters)) {
      if (Array.isArray(v)) n += v.length > 0 ? 1 : 0;
      else if (typeof v === 'string' && v !== '') n += 1;
    }
    return n;
  }, [filters]);

  const dateRange = rawData.reduce<{ min: number; max: number } | null>((acc, r) => {
    if (!r.date) return acc;
    const t = r.date.getTime();
    if (!acc) return { min: t, max: t };
    return { min: t < acc.min ? t : acc.min, max: t > acc.max ? t : acc.max };
  }, null);
  const minDate = dateRange ? new Date(dateRange.min) : null;
  const maxDate = dateRange ? new Date(dateRange.max) : null;

  const toInputDate = (d: Date | null) =>
    d ? d.toISOString().split('T')[0] : '';

  return (
    <div className="bg-themed-card rounded-2xl border border-themed">
      <button
        onClick={toggleFilters}
        className="w-full flex items-center justify-between px-5 py-3.5"
      >
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-lime" />
          <span className="text-sm font-semibold text-themed">Filters</span>
          {activeCount > 0 && (
            <span className="accent-bg text-[11px] font-bold px-2 py-0.5 rounded-full">
              {activeCount}
            </span>
          )}
          <span className="text-[10px] text-themed-muted ml-2">
            Tip: click a dropdown to tick multiple values
          </span>
        </div>
        {filtersOpen ? <ChevronUp size={16} className="text-themed-muted" /> : <ChevronDown size={16} className="text-themed-muted" />}
      </button>

      {filtersOpen && (
        <div className="px-5 pb-5 border-t border-themed pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            <MultiSelect
              label="Handler"
              value={filters.handlerType}
              options={['Human', 'Bot']}
              onChange={(v) => setFilter('handlerType', v)}
            />
            <MultiSelect
              label="Country"
              value={filters.country}
              options={options.country}
              onChange={(v) => setFilter('country', v)}
            />
            <MultiSelect
              label="City"
              value={filters.city}
              options={options.city}
              onChange={(v) => setFilter('city', v)}
            />
            <MultiSelect
              label="Agent"
              value={filters.agent}
              options={options.agent}
              onChange={(v) => setFilter('agent', v)}
            />
            <MultiSelect
              label="Category"
              value={filters.contactCategory}
              options={options.contactCategory}
              onChange={(v) => setFilter('contactCategory', v)}
            />
            <MultiSelect
              label="Reason"
              value={filters.contactReason}
              options={options.contactReason}
              onChange={(v) => setFilter('contactReason', v)}
            />
            <MultiSelect
              label="Reason details"
              value={filters.reasonDetails}
              options={options.reasonDetails}
              onChange={(v) => setFilter('reasonDetails', v)}
            />
            <MultiSelect
              label="Status"
              value={filters.status}
              options={options.status}
              onChange={(v) => setFilter('status', v)}
            />
            <MultiSelect
              label="Language"
              value={filters.language}
              options={options.language}
              onChange={(v) => setFilter('language', v)}
            />
            <MultiSelect
              label="Vertical"
              value={filters.vertical}
              options={options.vertical}
              onChange={(v) => setFilter('vertical', v)}
            />
            <MultiSelect
              label="Who contacts"
              value={filters.whoContacts}
              options={options.whoContacts}
              onChange={(v) => setFilter('whoContacts', v)}
            />
            <MultiSelect
              label="Contact channel"
              value={filters.contactChannel}
              options={options.contactChannel}
              onChange={(v) => setFilter('contactChannel', v)}
            />
            <MultiSelect
              label="Sentiment"
              value={filters.sentiment}
              options={options.sentiment}
              onChange={(v) => setFilter('sentiment', v)}
            />

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-themed-muted uppercase tracking-wider">
                Date from
              </label>
              <input
                type="date"
                value={filters.dateFrom}
                min={toInputDate(minDate)}
                max={toInputDate(maxDate)}
                onChange={(e) => setFilter('dateFrom', e.target.value)}
                className="bg-themed-surface border border-themed rounded-lg px-3 py-2 text-sm text-themed focus:outline-none focus:ring-2 focus:ring-lime/30 transition"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-themed-muted uppercase tracking-wider">
                Date to
              </label>
              <input
                type="date"
                value={filters.dateTo}
                min={toInputDate(minDate)}
                max={toInputDate(maxDate)}
                onChange={(e) => setFilter('dateTo', e.target.value)}
                className="bg-themed-surface border border-themed rounded-lg px-3 py-2 text-sm text-themed focus:outline-none focus:ring-2 focus:ring-lime/30 transition"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between mt-4 pt-3 border-t border-themed">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-medium text-themed-muted uppercase tracking-wider mr-2">
                Granularity
              </span>
              {GRANULARITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setGranularity(opt.value)}
                  className={`px-3 py-1 text-xs rounded-md font-medium transition ${
                    granularity === opt.value
                      ? 'accent-bg'
                      : 'text-themed-muted hover:text-themed bg-themed-surface'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              onClick={resetFilters}
              className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition"
            >
              <RotateCcw size={13} />
              Reset filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
