import { useRef, useCallback, useState, type ReactNode } from 'react';
import { Camera, Tag, GripVertical, Maximize2 } from 'lucide-react';
import { exportElementAsPng } from '../../utils/exportImage';
import { ChartSettingsContext } from '../../contexts/ChartSettings';
import { useStore } from '../../store/useStore';
import FullscreenPanel, { type InsightItem } from '../FullscreenPanel';

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  activeFilters?: string[];
  insights?: InsightItem[];
}

export default function ChartWrapper({
  title, subtitle, children, className = '', activeFilters, insights,
}: Props) {
  const hasFilters = activeFilters && activeFilters.length > 0;
  const cardRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const [localShowLabels, setLocalShowLabels] = useState(false);
  const showAllLabels = useStore((s) => s.showAllLabels);
  const showLabels = localShowLabels || showAllLabels;
  const [expanded, setExpanded] = useState(false);

  const handleSave = useCallback(() => {
    const target = expanded ? modalRef.current : cardRef.current;
    if (!target) return;
    const slug = title.toLowerCase().replace(/\s+/g, '-');
    exportElementAsPng(target, slug, 3);
  }, [title, expanded]);

  const modalActions = (
    <>
      <button
        onClick={() => setLocalShowLabels(s => !s)}
        title={showLabels ? 'Hide data labels' : 'Show data labels'}
        className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
          showLabels ? 'text-lime bg-lime/15' : 'text-themed-muted bg-themed-surface hover:text-lime'
        }`}
      >
        <Tag size={14} />
      </button>
      <button
        onClick={handleSave}
        title="Save chart as PNG"
        className="w-8 h-8 rounded-lg bg-themed-surface flex items-center justify-center text-themed-muted hover:text-lime transition"
      >
        <Camera size={14} />
      </button>
    </>
  );

  return (
    <ChartSettingsContext.Provider value={{ showLabels }}>
      <div
        ref={cardRef}
        className={`bg-themed-card rounded-2xl border border-themed p-4 h-full w-full flex flex-col overflow-hidden ${className}`}
      >
        <div className="mb-2 flex items-start justify-between gap-2 drag-handle">
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            <GripVertical size={12} className="text-themed-muted/40 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-themed leading-tight">{title}</h3>
              {subtitle && <p className="text-[10px] text-themed-muted mt-0.5">{subtitle}</p>}
              {hasFilters && (
                <p className="text-[9px] text-themed-muted mt-1 leading-relaxed">
                  {activeFilters.join(' · ')}
                </p>
              )}
            </div>
          </div>
          <div
            className="flex items-center gap-1 shrink-0"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            {hasFilters && (
              <span className="text-[9px] font-medium text-lime/70 bg-lime/8 px-1.5 py-0.5 rounded-full border border-lime/15 leading-tight">
                Filtered
              </span>
            )}
            <button
              onClick={() => setLocalShowLabels(s => !s)}
              title={showLabels ? 'Hide data labels' : 'Show data labels'}
              className={`w-6 h-6 rounded-md flex items-center justify-center transition ${
                showLabels ? 'text-lime bg-lime/15' : 'text-themed-muted hover:text-lime hover:bg-lime/10'
              }`}
            >
              <Tag size={11} />
            </button>
            <button
              onClick={handleSave}
              title="Save chart as PNG"
              className="w-6 h-6 rounded-md flex items-center justify-center text-themed-muted hover:text-lime hover:bg-lime/10 transition"
            >
              <Camera size={11} />
            </button>
            <button
              onClick={() => setExpanded(true)}
              title="Expand to fullscreen"
              className="w-6 h-6 rounded-md flex items-center justify-center text-themed-muted hover:text-lime hover:bg-lime/10 transition"
            >
              <Maximize2 size={11} />
            </button>
          </div>
        </div>

        <div className="w-full flex-1 min-h-0">
          {children}
        </div>
      </div>

      <FullscreenPanel
        open={expanded}
        onClose={() => setExpanded(false)}
        title={title}
        subtitle={[subtitle, hasFilters ? activeFilters.join(' · ') : null].filter(Boolean).join(' · ')}
        insights={insights}
        actions={modalActions}
      >
        <div ref={modalRef} className="w-full h-full">
          {children}
        </div>
      </FullscreenPanel>
    </ChartSettingsContext.Provider>
  );
}
