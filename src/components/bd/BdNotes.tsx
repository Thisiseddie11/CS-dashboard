import { useLayoutEffect, useRef } from 'react';
import { StickyNote, Maximize2 } from 'lucide-react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  title?: string;
  compact?: boolean;
  accentColor?: string;
  /**
   * When true, the textarea auto-resizes to fit its content (and the section
   * grows with it). When false, the textarea fills the section height and
   * scrolls internally if content overflows.
   */
  autoGrow?: boolean;
  /** Show an expand icon in the header that opens this block in a modal. */
  onExpand?: () => void;
}

export default function BdNotes({
  value, onChange, disabled,
  title = 'Notes', compact = false, accentColor,
  autoGrow = false, onExpand,
}: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    if (!autoGrow) return;
    const el = textareaRef.current;
    if (!el) return;
    // Reset first so shrinking works after deleting text.
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, autoGrow, compact]);

  // Section sizing:
  // - compact + autoGrow  → intrinsic (grows with content).
  // - compact + !autoGrow → fills parent (h-full), textarea scrolls inside.
  // - !compact            → intrinsic with a tall min-height for the editor.
  const sectionSizing =
    !compact ? ''
      : autoGrow
        ? 'flex-none'
        : 'h-full min-h-0 overflow-hidden flex-none';

  return (
    <section
      className={`bg-themed-card border border-themed rounded-2xl flex flex-col ${
        compact ? 'p-2.5' : 'p-5'
      } ${sectionSizing}`}
    >
      <div className={`flex items-center gap-2 ${compact ? 'mb-1' : 'mb-3'}`}>
        <div
          className={`w-1 ${compact ? 'h-3.5' : 'h-5'} rounded-full shrink-0`}
          style={{ backgroundColor: accentColor ?? 'var(--color-lime)' }}
        />
        <h3
          className={`${compact ? 'text-xs' : 'text-sm'} font-bold text-themed uppercase tracking-wider flex items-center gap-1.5`}
        >
          <StickyNote size={compact ? 12 : 14} /> {title}
        </h3>
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            title="Open full notes editor"
            aria-label="Open full notes editor"
            data-html2canvas-ignore="true"
            className="ml-auto p-1 rounded-md text-themed-muted hover:text-themed hover:bg-themed-surface transition"
          >
            <Maximize2 size={compact ? 11 : 13} />
          </button>
        )}
        {!onExpand && !compact && (
          <span className="text-[11px] text-themed-muted ml-auto">
            Saved automatically per period
          </span>
        )}
      </div>

      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Write notes: commentary, action items, highlights…"
        rows={compact && autoGrow ? 2 : undefined}
        className={`w-full bg-themed-surface border border-themed rounded-xl ${
          compact
            ? autoGrow
              ? 'px-2.5 py-1.5 text-[11px] leading-snug resize-none overflow-hidden'
              : 'px-2.5 py-1.5 text-[11px] leading-snug flex-1 min-h-0 resize-none'
            : 'px-4 py-3 text-sm min-h-[200px] flex-1 resize-y'
        } text-themed outline-none focus:border-lime/50 transition disabled:opacity-50`}
      />
    </section>
  );
}
