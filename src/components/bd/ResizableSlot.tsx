import { useEffect, useRef, useState } from 'react';
import { GripHorizontal } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  /** Explicit height in slide-design pixels. null/undefined = auto (flex). */
  height?: number | null;
  onHeightChange: (heightPx: number) => void;
  /** Apply flex-1 when there is no explicit height. Default: true. */
  flexWhenAuto?: boolean;
  minHeight?: number;
  maxHeight?: number;
  label?: string;
}

/**
 * Slide block wrapper with a bottom drag handle. The slide is rendered inside a
 * CSS `transform: scale(...)` wrapper, so mouse deltas in page pixels are
 * converted back to design pixels using the ratio of rect.height / offsetHeight.
 * The handle carries data-html2canvas-ignore so it never ends up in exported PNGs.
 */
export default function ResizableSlot({
  children,
  height,
  onHeightChange,
  flexWhenAuto = true,
  minHeight = 60,
  maxHeight = 620,
  label = 'Drag to resize',
}: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startY: number; startH: number; scale: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const beginDrag = (clientY: number) => {
    const el = wrapperRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const intrinsic = el.offsetHeight || 1;
    const scale = rect.height / intrinsic;
    dragRef.current = {
      startY: clientY,
      startH: intrinsic,
      scale: scale > 0 ? scale : 1,
    };
    setDragging(true);
  };

  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    beginDrag(e.clientY);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 0) return;
    beginDrag(e.touches[0].clientY);
  };

  useEffect(() => {
    if (!dragging) return;
    const move = (clientY: number) => {
      const d = dragRef.current;
      if (!d) return;
      const dy = (clientY - d.startY) / (d.scale || 1);
      const next = Math.max(minHeight, Math.min(maxHeight, d.startH + dy));
      onHeightChange(Math.round(next));
    };
    const onMove = (e: MouseEvent) => move(e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      move(e.touches[0].clientY);
    };
    const stop = () => {
      setDragging(false);
      dragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', stop);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', stop);
    window.addEventListener('touchcancel', stop);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', stop);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', stop);
      window.removeEventListener('touchcancel', stop);
    };
  }, [dragging, minHeight, maxHeight, onHeightChange]);

  const style: React.CSSProperties = {};
  const hasExplicit = typeof height === 'number' && height > 0;
  if (hasExplicit) {
    style.height = `${height}px`;
    style.flex = '0 0 auto';
  }

  // When no explicit height + flexWhenAuto: let the slot grow to fill spare
  // space but never shrink below its natural content height (so content stays
  // visible; the slide itself can grow instead of squashing the cards).
  const className = hasExplicit
    ? 'relative flex flex-col min-h-0'
    : flexWhenAuto
      ? 'relative flex-1 flex flex-col'
      : 'relative shrink-0 flex flex-col';

  // Inner wrapper: when the slot has an explicit height we allow its content
  // to shrink (and internally overflow) to honour the user-chosen size. When
  // the slot is auto-sized, we DON'T clamp min-height so the children retain
  // their natural height — the slide itself grows to fit them.
  const innerClass = hasExplicit
    ? 'flex-1 min-h-0 flex flex-col'
    : 'flex-1 flex flex-col';

  return (
    <div ref={wrapperRef} className={className} style={style}>
      <div className={innerClass}>{children}</div>
      <button
        type="button"
        aria-label={label}
        title={label}
        onMouseDown={onMouseDown}
        onTouchStart={onTouchStart}
        data-html2canvas-ignore="true"
        className={`absolute left-0 right-0 -bottom-1 h-3 flex items-center justify-center cursor-ns-resize group outline-none z-10 ${
          dragging ? 'bg-lime/25' : ''
        }`}
      >
        <span
          className={`flex items-center justify-center rounded-full px-1.5 py-0.5 transition border ${
            dragging
              ? 'bg-lime/80 text-black border-transparent'
              : 'bg-themed-surface/80 text-themed-muted border-themed opacity-0 group-hover:opacity-100'
          }`}
          style={{ boxShadow: dragging ? '0 0 0 2px rgba(193,241,29,0.25)' : undefined }}
        >
          <GripHorizontal size={11} />
        </span>
      </button>
    </div>
  );
}
