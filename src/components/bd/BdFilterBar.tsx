import { useMemo } from 'react';
import { Globe2, Layers, Bot, MessagesSquare, Folder, MessageSquare, FileText } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { applyBdFilters, uniqueValues } from '../../utils/bdMetrics';
import type { BdFilters } from '../../types';
import MultiSelect from '../MultiSelect';

export default function BdFilterBar() {
  const rawData = useStore((s) => s.rawData);
  const bdFilters = useStore((s) => s.bdFilters);
  const setBdFilter = useStore((s) => s.setBdFilter);
  const setBdFilters = useStore((s) => s.setBdFilters);
  const resetBdFilters = useStore((s) => s.resetBdFilters);

  const countries = useMemo(() => uniqueValues(rawData, 'country'), [rawData]);
  const verticals = useMemo(() => uniqueValues(rawData, 'vertical'), [rawData]);
  const contactChannels = useMemo(() => uniqueValues(rawData, 'contactChannel'), [rawData]);

  // Each taxonomy dropdown is scoped to the filters "above" it so its options
  // only include values that actually have rows in the current context.
  const rowsForCategories = useMemo(
    () => applyBdFilters(rawData, {
      ...bdFilters,
      contactCategory: [],
      contactReason: [],
      reasonDetails: [],
    }),
    [rawData, bdFilters],
  );
  const categories = useMemo(
    () => uniqueValues(rowsForCategories, 'contactCategory'),
    [rowsForCategories],
  );

  const rowsForReasons = useMemo(
    () => applyBdFilters(rawData, {
      ...bdFilters,
      contactReason: [],
      reasonDetails: [],
    }),
    [rawData, bdFilters],
  );
  const reasons = useMemo(
    () => uniqueValues(rowsForReasons, 'contactReason'),
    [rowsForReasons],
  );

  const rowsForDetails = useMemo(
    () => applyBdFilters(rawData, {
      ...bdFilters,
      reasonDetails: [],
    }),
    [rawData, bdFilters],
  );
  const details = useMemo(
    () => uniqueValues(rowsForDetails, 'reasonDetails'),
    [rowsForDetails],
  );

  const anyActive =
    bdFilters.country.length > 0 ||
    bdFilters.vertical.length > 0 ||
    bdFilters.handlerType.length > 0 ||
    bdFilters.contactChannel.length > 0 ||
    bdFilters.contactCategory.length > 0 ||
    bdFilters.contactReason.length > 0 ||
    bdFilters.reasonDetails.length > 0;

  // Changing an upstream taxonomy filter prunes any downstream selections
  // that are no longer valid under the new scope.
  const handleCategoryChange = (contactCategory: string[]) => {
    const patch: Partial<BdFilters> = { contactCategory };
    // After narrowing categories, recompute which downstream values can still
    // exist and drop anything that falls outside that scope.
    const scopedRows = applyBdFilters(rawData, {
      ...bdFilters,
      contactCategory,
      contactReason: [],
      reasonDetails: [],
    });
    const allowedReasons = new Set(uniqueValues(scopedRows, 'contactReason'));
    const allowedDetails = new Set(uniqueValues(scopedRows, 'reasonDetails'));
    const nextReasons = bdFilters.contactReason.filter((r) => allowedReasons.has(r));
    const nextDetails = bdFilters.reasonDetails.filter((d) => allowedDetails.has(d));
    if (nextReasons.length !== bdFilters.contactReason.length) patch.contactReason = nextReasons;
    if (nextDetails.length !== bdFilters.reasonDetails.length) patch.reasonDetails = nextDetails;
    setBdFilters(patch);
  };

  const handleReasonChange = (contactReason: string[]) => {
    const patch: Partial<BdFilters> = { contactReason };
    const scopedRows = applyBdFilters(rawData, {
      ...bdFilters,
      contactReason,
      reasonDetails: [],
    });
    const allowedDetails = new Set(uniqueValues(scopedRows, 'reasonDetails'));
    const nextDetails = bdFilters.reasonDetails.filter((d) => allowedDetails.has(d));
    if (nextDetails.length !== bdFilters.reasonDetails.length) patch.reasonDetails = nextDetails;
    setBdFilters(patch);
  };

  return (
    <div className="bg-themed-card border border-themed rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <MultiSelect
          label="Country"
          icon={<Globe2 size={13} />}
          value={bdFilters.country}
          options={countries}
          allLabel="All countries"
          onChange={(v) => setBdFilter('country', v)}
          className="min-w-[180px]"
        />

        <MultiSelect
          label="Vertical"
          icon={<Layers size={13} />}
          value={bdFilters.vertical}
          options={verticals}
          allLabel="All verticals"
          onChange={(v) => setBdFilter('vertical', v)}
          className="min-w-[180px]"
        />

        <MultiSelect
          label="Contact channel"
          icon={<MessagesSquare size={13} />}
          value={bdFilters.contactChannel}
          options={contactChannels}
          allLabel="All channels"
          onChange={(v) => setBdFilter('contactChannel', v)}
          className="min-w-[200px]"
        />

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-themed-muted uppercase tracking-wider flex items-center gap-1">
            <Bot size={13} />
            Handled by
          </span>
          <div className="flex items-center gap-1 bg-themed-surface border border-themed rounded-lg p-1">
            {([
              { id: 'all', label: 'All', values: [] as string[] },
              { id: 'human', label: 'Human', values: ['Human'] },
              { id: 'bot', label: 'Bot', values: ['Bot'] },
              { id: 'both', label: 'Human + Bot', values: ['Human', 'Bot'] },
            ] as const).map(opt => {
              const active =
                opt.values.length === bdFilters.handlerType.length &&
                opt.values.every((v) => bdFilters.handlerType.includes(v));
              return (
                <button
                  key={opt.id}
                  onClick={() => setBdFilter('handlerType', [...opt.values])}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                    active ? 'accent-bg' : 'text-themed-muted hover:text-themed'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {anyActive && (
          <button
            onClick={resetBdFilters}
            className="ml-auto text-xs text-themed-muted hover:text-themed px-3 py-2 rounded-lg border border-themed transition"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Second row: cascading contact taxonomy filters. */}
      <div className="flex flex-wrap items-end gap-3 border-t border-themed pt-3">
        <MultiSelect
          label="Contact category"
          icon={<Folder size={13} />}
          value={bdFilters.contactCategory}
          options={categories}
          allLabel="All categories"
          onChange={handleCategoryChange}
          disabled={categories.length === 0}
          disabledHint="No categories in current scope"
          className="min-w-[200px]"
        />

        <MultiSelect
          label="Contact reason"
          icon={<MessageSquare size={13} />}
          value={bdFilters.contactReason}
          options={reasons}
          allLabel="All reasons"
          onChange={handleReasonChange}
          disabled={reasons.length === 0}
          disabledHint="No reasons in current scope"
          className="min-w-[200px]"
        />

        <MultiSelect
          label="Reason details"
          icon={<FileText size={13} />}
          value={bdFilters.reasonDetails}
          options={details}
          allLabel="All details"
          onChange={(v) => setBdFilter('reasonDetails', v)}
          disabled={details.length === 0}
          disabledHint="No details in current scope"
          className="min-w-[200px]"
        />

        <p className="text-[11px] text-themed-muted self-center ml-auto">
          Drill top → down · tick multiple values in any dropdown to combine them.
        </p>
      </div>
    </div>
  );
}
