import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface MultiSelectProps {
  /** Display label shown above the trigger. Pass '' to hide. */
  label?: string;
  /** Current selection (empty array = "All"). */
  value: string[];
  /** Full list of allowed options. */
  options: string[];
  onChange: (next: string[]) => void;

  /** Placeholder shown when nothing is selected. Defaults to `All`. */
  allLabel?: string;
  /** Dropdown heading/search placeholder. */
  placeholder?: string;

  /** Optional icon rendered before the label. */
  icon?: React.ReactNode;
  /** Compact trigger styling (used in the floating bottom bar). */
  compact?: boolean;
  /** Disabled when there are no options (cascaded downstream filters). */
  disabled?: boolean;
  /** Tooltip when disabled. */
  disabledHint?: string;

  /** Extra classes applied to the trigger. */
  className?: string;
  /** Min-width of the popover (defaults to 220px). */
  popoverMinWidth?: number;

  /** Optional: show friendly labels while `value` / `options` stay as raw ids. */
  formatOption?: (id: string) => string;
}

/**
 * Reusable searchable multi-select dropdown:
 *   - Click trigger to open
 *   - Search to filter options
 *   - Click rows or checkboxes to toggle
 *   - "Select all (filtered)" / "Clear" shortcuts in the footer
 *   - Click outside / Escape to close
 *
 * Selection of `[]` is treated as "all" by the consumers (filters), but the
 * component itself has no opinion about that — it just reports the exact list.
 */
export default function MultiSelect({
  label,
  value,
  options,
  onChange,
  allLabel = 'All',
  placeholder,
  icon,
  compact = false,
  disabled = false,
  disabledHint,
  className = '',
  popoverMinWidth = 220,
  formatOption = (id) => id,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const selected = useMemo(() => new Set(value), [value]);
  const selectedCount = value.length;
  const isActive = selectedCount > 0;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.toLowerCase().includes(q));
  }, [options, query]);

  const toggle = useCallback(
    (opt: string) => {
      if (selected.has(opt)) onChange(value.filter((v) => v !== opt));
      else onChange([...value, opt]);
    },
    [onChange, selected, value],
  );

  const selectAllFiltered = useCallback(() => {
    const merged = new Set(value);
    for (const o of filteredOptions) merged.add(o);
    onChange(Array.from(merged));
  }, [filteredOptions, onChange, value]);

  const clear = useCallback(() => onChange([]), [onChange]);

  // Position the popover under the trigger; re-measure on scroll/resize.
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const update = () => {
      const rect = triggerRef.current!.getBoundingClientRect();
      setPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: Math.max(rect.width, popoverMinWidth),
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, popoverMinWidth]);

  // Close on outside click / Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (popoverRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Reset the search when the popover is re-opened.
  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  // Display text on the trigger.
  const display = (() => {
    if (selectedCount === 0) return allLabel;
    if (selectedCount === 1) return formatOption(value[0]);
    if (selectedCount === 2) return `${formatOption(value[0])}, ${formatOption(value[1])}`;
    return `${selectedCount} selected`;
  })();

  const triggerClass = compact
    ? `text-[11px] rounded-md px-2 py-1 border transition appearance-none min-w-[110px] flex items-center justify-between gap-1 ${
        isActive
          ? 'bg-lime/10 border-lime/40 text-themed font-medium'
          : 'bg-themed-surface border-themed text-themed-secondary'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-lime/30 cursor-pointer'}`
    : `bg-themed-surface border rounded-lg px-3 py-2 text-sm text-themed focus:outline-none focus:ring-2 focus:ring-lime/30 transition flex items-center justify-between gap-2 w-full ${
        isActive ? 'border-lime/40 bg-lime/5' : 'border-themed'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`;

  return (
    <div className={`flex flex-col gap-1 min-w-0 ${className}`}>
      {label ? (
        <label
          htmlFor={id}
          className={
            compact
              ? 'text-[8px] font-semibold uppercase tracking-widest text-themed-muted flex items-center gap-1'
              : 'text-[11px] font-medium text-themed-muted uppercase tracking-wider flex items-center gap-1'
          }
        >
          {icon}
          {label}
        </label>
      ) : null}

      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        title={disabled ? disabledHint : value.map(formatOption).join(', ') || allLabel}
        onClick={() => setOpen((v) => !v)}
        className={triggerClass}
      >
        <span className="truncate text-left">
          {display}
          {isActive && selectedCount > 1 && (
            <span className="ml-1 text-[9px] font-bold px-1.5 py-px rounded-full bg-lime/20 text-lime">
              {selectedCount}
            </span>
          )}
        </span>
        <ChevronDown size={12} className="shrink-0 text-themed-muted" />
      </button>

      {open && pos && !disabled
        ? createPortal(
            <div
              ref={popoverRef}
              role="listbox"
              aria-multiselectable="true"
              className="fixed z-[500] bg-themed-card border border-themed rounded-lg shadow-2xl shadow-black/40 overflow-hidden"
              style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: 320 }}
            >
              <div className="flex items-center gap-1 px-2 py-1.5 border-b border-themed bg-themed-surface/50">
                <Search size={12} className="text-themed-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoFocus
                  placeholder={placeholder ?? 'Search…'}
                  className="flex-1 bg-transparent text-[12px] text-themed placeholder:text-themed-muted focus:outline-none"
                />
                {query && (
                  <button
                    onClick={() => setQuery('')}
                    className="text-themed-muted hover:text-themed"
                    title="Clear search"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <div className="overflow-auto" style={{ maxHeight: 220 }}>
                {filteredOptions.length === 0 ? (
                  <div className="px-3 py-4 text-[11px] text-themed-muted text-center">
                    No options match.
                  </div>
                ) : (
                  filteredOptions.map((opt) => {
                    const checked = selected.has(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="option"
                        aria-selected={checked}
                        onClick={() => toggle(opt)}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-[12px] transition ${
                          checked
                            ? 'bg-lime/10 text-themed'
                            : 'text-themed-secondary hover:bg-themed-surface'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-lime border-lime text-ink'
                              : 'border-themed text-transparent'
                          }`}
                        >
                          <Check size={11} strokeWidth={3} />
                        </span>
                        <span className="truncate">{formatOption(opt)}</span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex items-center justify-between gap-2 px-2 py-1.5 border-t border-themed bg-themed-surface/50 text-[10px]">
                <span className="text-themed-muted">
                  {selectedCount === 0
                    ? `${options.length} option${options.length === 1 ? '' : 's'}`
                    : `${selectedCount} / ${options.length} selected`}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={selectAllFiltered}
                    className="px-2 py-0.5 rounded text-themed-muted hover:text-themed hover:bg-themed-surface transition"
                    title={
                      query
                        ? 'Select every option matching the search'
                        : 'Select every option'
                    }
                  >
                    Select {query ? 'filtered' : 'all'}
                  </button>
                  <button
                    onClick={clear}
                    className="px-2 py-0.5 rounded text-themed-muted hover:text-dsat hover:bg-dsat/10 transition"
                    title="Clear selection"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
