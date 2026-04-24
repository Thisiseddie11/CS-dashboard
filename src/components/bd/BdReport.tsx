import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, TrendingUp, TrendingDown } from 'lucide-react';
import { useStore } from '../../store/useStore';
import {
  applyBdFilters, computeBdKpis, computeKpiSeries, detailsInReason,
  groupByPeriod, periodLabel, reasonsInCategory, topCategoriesWithTrend,
} from '../../utils/bdMetrics';
import { exportElementAsPng } from '../../utils/exportImage';
import type {
  BdBlockId, BdCategoryBlock, BdReasonItem, BdSentimentFilter,
  BdSlideCustomization, BdFilters,
} from '../../types';
import { formatPct } from '../../utils/formatters';
import BdFilterBar from './BdFilterBar';
import BdPeriodSelector from './BdPeriodSelector';
import BdGlobalResults from './BdGlobalResults';
import BdCategoryBlocks from './BdCategoryBlocks';
import BdNotes from './BdNotes';
import BdSlide, { SLIDE_WIDTH, SLIDE_HEIGHT } from './BdSlide';
import BdDesignPanel from './BdDesignPanel';
import ResizableSlot from './ResizableSlot';
import DeepDiveModal from './DeepDiveModal';
import BdDeepDive from './BdDeepDive';
import type { DeepDiveRequest } from './BdGlobalResults';

const SENTIMENT_BASE_COLOR: Record<BdSentimentFilter, string> = {
  CSAT: 'var(--color-csat)',
  DSAT: 'var(--color-dsat)',
  Neutral: 'var(--color-neutral-tag)',
};

function defaultTitleFor(id: BdBlockId, sentiment: BdSentimentFilter): string {
  switch (id) {
    case 'global':    return 'Global Results';
    case 'reasons':   return 'Contact Reasons · Top Categories';
    case 'sentiment': return `${sentiment} · Top Categories`;
    case 'notes':     return 'Notes';
  }
}

function resolveTitle(
  id: BdBlockId,
  cfg: BdSlideCustomization['blocks'][BdBlockId],
  sentiment: BdSentimentFilter,
): string {
  if (!cfg.title) return defaultTitleFor(id, sentiment);
  return cfg.title.replace(/\{sentiment\}/gi, sentiment);
}

export default function BdReport() {
  const rawData = useStore((s) => s.rawData);
  const uploadState = useStore((s) => s.uploadState);
  const bdFilters = useStore((s) => s.bdFilters);
  const bdGranularity = useStore((s) => s.bdGranularity);
  const setBdGranularity = useStore((s) => s.setBdGranularity);
  const bdPeriodKey = useStore((s) => s.bdPeriodKey);
  const setBdPeriodKey = useStore((s) => s.setBdPeriodKey);
  const bdShowTrends = useStore((s) => s.bdShowTrends);
  const setBdShowTrends = useStore((s) => s.setBdShowTrends);
  const bdSentimentFilter = useStore((s) => s.bdSentimentFilter);
  const setBdSentimentFilter = useStore((s) => s.setBdSentimentFilter);
  const bdNotes = useStore((s) => s.bdNotes);
  const setBdNote = useStore((s) => s.setBdNote);

  const bdDesign = useStore((s) => s.bdDesign);
  const setBdDesign = useStore((s) => s.setBdDesign);
  const setBdBlockConfig = useStore((s) => s.setBdBlockConfig);
  const moveBdBlock = useStore((s) => s.moveBdBlock);
  const resetBdDesign = useStore((s) => s.resetBdDesign);
  const resetBdBlockSizes = useStore((s) => s.resetBdBlockSizes);

  const [exporting, setExporting] = useState(false);
  const [deepDive, setDeepDive] = useState<DeepDiveRequest | null>(null);
  const [expandedBlock, setExpandedBlock] = useState<BdBlockId | null>(null);
  const slideRef = useRef<HTMLDivElement>(null);

  // #region agent log
  useEffect(() => {
    fetch('http://127.0.0.1:7705/ingest/1c2da882-55b5-497c-8e8e-239686cdb4f5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'9a1453'},body:JSON.stringify({sessionId:'9a1453',hypothesisId:'H1,H2,H3',location:'BdReport.tsx:state-change',message:'modal state transition',data:{deepDiveOpen:!!deepDive,expandedBlockOpen:!!expandedBlock,bodyOverflow:document.body.style.overflow,dialogsInDom:document.querySelectorAll('[role="dialog"]').length},timestamp:Date.now()})}).catch(()=>{});
  }, [deepDive, expandedBlock]);
  useEffect(() => {
    let last = 0;
    const onWheel = () => {
      const now = Date.now();
      if (now - last < 400) return;
      last = now;
      const dialogs = document.querySelectorAll('[role="dialog"]');
      const fixedOverlays = Array.from(document.body.children).filter((el) => {
        const cs = getComputedStyle(el as HTMLElement);
        return cs.position === 'fixed' && cs.zIndex !== 'auto' && Number(cs.zIndex) >= 50;
      }).length;
      fetch('http://127.0.0.1:7705/ingest/1c2da882-55b5-497c-8e8e-239686cdb4f5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'9a1453'},body:JSON.stringify({sessionId:'9a1453',hypothesisId:'H4,H5',location:'BdReport.tsx:wheel-probe',message:'user wheel event',data:{bodyOverflow:document.body.style.overflow,htmlOverflow:document.documentElement.style.overflow,dialogsInDom:dialogs.length,fixedOverlays,scrollY:window.scrollY,innerHeight:window.innerHeight,scrollHeight:document.documentElement.scrollHeight},timestamp:Date.now()})}).catch(()=>{});
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);
  // #endregion

  const periods = useMemo(() => {
    const filtered = applyBdFilters(rawData, bdFilters);
    return groupByPeriod(filtered, bdGranularity);
  }, [rawData, bdFilters, bdGranularity]);

  useEffect(() => {
    if (periods.length === 0) return;
    if (!bdPeriodKey || !periods.some(p => p.key === bdPeriodKey)) {
      setBdPeriodKey(periods[periods.length - 1].key);
    }
  }, [periods, bdPeriodKey, setBdPeriodKey]);

  const currentIdx = periods.findIndex(p => p.key === bdPeriodKey);

  const trendPeriods = useMemo(
    () => currentIdx >= 0 ? periods.slice(0, currentIdx + 1) : [],
    [periods, currentIdx],
  );
  const focusIdx = trendPeriods.length - 1;

  const current = currentIdx >= 0 ? periods[currentIdx] : null;
  const previous = currentIdx > 0 ? periods[currentIdx - 1] : null;

  const currentKpis = useMemo(
    () => current ? computeBdKpis(current.rows) : null,
    [current],
  );
  const previousKpis = useMemo(
    () => previous ? computeBdKpis(previous.rows) : null,
    [previous],
  );
  const kpiSeries = useMemo(() => computeKpiSeries(trendPeriods), [trendPeriods]);

  const topN = bdDesign.topCategories;
  const reasonsPerCat = bdDesign.topReasons;

  const categories = useMemo(
    () => topCategoriesWithTrend(trendPeriods, focusIdx, () => true, topN, reasonsPerCat),
    [trendPeriods, focusIdx, topN, reasonsPerCat],
  );
  const sentimentCategories = useMemo(
    () => topCategoriesWithTrend(
      trendPeriods,
      focusIdx,
      (r) => r.sentiment === bdSentimentFilter,
      topN,
      reasonsPerCat,
    ),
    [trendPeriods, focusIdx, bdSentimentFilter, topN, reasonsPerCat],
  );

  const granLabel = periodLabel(bdGranularity);
  const isLatest = currentIdx === periods.length - 1;

  const handleScreenshot = async () => {
    if (!slideRef.current) return;
    setExporting(true);
    try {
      await exportElementAsPng(
        slideRef.current,
        `bd-report-${current?.key ?? 'slide'}`,
        2,
      );
    } finally {
      setExporting(false);
    }
  };

  const hasData = uploadState.status === 'success' && rawData.length > 0;

  if (!hasData) {
    return (
      <div className="bg-themed-card border border-themed rounded-2xl p-10 text-center">
        <p className="text-sm text-themed-muted">
          Upload a CSV on the Dashboard page first to generate a BD report.
        </p>
      </div>
    );
  }

  const accentColor = bdDesign.accent;
  const sentimentColor = bdDesign.sentimentAuto
    ? SENTIMENT_BASE_COLOR[bdSentimentFilter]
    : accentColor;

  /**
   * Builders for the deep-dive drill-downs. Each returns a full DeepDiveRequest
   * — the top-line trend is the entity's own % share over time, and the
   * `breakdown` field contains its children (reasons for a category, details
   * for a reason) with their own per-period trends and share %.
   */
  const buildCategoryDeepDive = (
    cat: BdCategoryBlock,
    opts: { color: string; sectionName: string; rowFilter?: (r: import('../../types').NormalizedRow) => boolean },
  ): DeepDiveRequest => {
    const items = reasonsInCategory(
      trendPeriods, focusIdx, cat.category, opts.rowFilter, 10,
    );
    return {
      title: cat.category,
      subtitle: `${opts.sectionName} · share of volume`,
      values: (cat.trend ?? [cat.pct]) as (number | null)[],
      color: opts.color,
      goodDirection: 'neutral',
      format: (v) => formatPct(v),
      breakdown: {
        title: 'Reasons in this category',
        subtitle: `Top ${items.length} reason${items.length === 1 ? '' : 's'} · share of this category`,
        items,
        color: opts.color,
        levelLabel: 'reason',
      },
    };
  };

  const buildReasonDeepDive = (
    cat: BdCategoryBlock,
    reason: BdReasonItem,
    opts: { color: string; sectionName: string; rowFilter?: (r: import('../../types').NormalizedRow) => boolean },
  ): DeepDiveRequest => {
    const items = detailsInReason(
      trendPeriods, focusIdx, cat.category, reason.label, opts.rowFilter, 10,
    );
    return {
      title: reason.label,
      subtitle: `Reason in "${cat.category}" · share of ${opts.sectionName}`,
      values: (reason.trend ?? [reason.pct]) as (number | null)[],
      color: opts.color,
      goodDirection: 'neutral',
      format: (v) => formatPct(v),
      breakdown: {
        title: 'Reason details',
        subtitle: `Top ${items.length} detail${items.length === 1 ? '' : 's'} · share of this reason`,
        items,
        color: opts.color,
        levelLabel: 'detail',
      },
    };
  };

  const renderBlock = (
    id: BdBlockId,
    opts: { paired?: boolean; compact?: boolean; autoGrowNotes?: boolean; withExpand?: boolean } = {},
  ): React.ReactNode => {
    const cfg = bdDesign.blocks[id];
    if (!cfg.visible) return null;
    const title = resolveTitle(id, cfg, bdSentimentFilter);
    const compact = opts.compact ?? true;
    const onExpand = opts.withExpand === false ? undefined : () => setExpandedBlock(id);

    switch (id) {
      case 'global':
        return currentKpis ? (
          <BdGlobalResults
            key={id}
            current={currentKpis}
            previous={previousKpis}
            series={kpiSeries}
            previousLabel={granLabel}
            showTrend={bdShowTrends}
            compact={compact}
            title={title}
            accentColor={accentColor}
            onDeepDive={setDeepDive}
            onExpand={onExpand}
          />
        ) : null;
      case 'reasons':
        return (
          <BdCategoryBlocks
            key={id}
            title={title}
            blocks={categories}
            accentColor={accentColor}
            showTrend={bdShowTrends}
            compact={compact}
            onDeepDiveCategory={(cat) =>
              setDeepDive(
                buildCategoryDeepDive(cat, {
                  color: accentColor,
                  sectionName: 'Contact Reasons',
                }),
              )
            }
            onDeepDiveReason={(cat, reason) =>
              setDeepDive(
                buildReasonDeepDive(cat, reason, {
                  color: accentColor,
                  sectionName: 'Contact Reasons',
                }),
              )
            }
            onExpand={onExpand}
          />
        );
      case 'sentiment':
        return (
          <BdCategoryBlocks
            key={id}
            title={title}
            titleExtra={
              <SentimentSelect value={bdSentimentFilter} onChange={setBdSentimentFilter} />
            }
            blocks={sentimentCategories}
            accentColor={sentimentColor}
            emptyLabel={`No ${bdSentimentFilter} cases in this ${granLabel}`}
            showTrend={bdShowTrends}
            compact={compact}
            onDeepDiveCategory={(cat) =>
              setDeepDive(
                buildCategoryDeepDive(cat, {
                  color: sentimentColor,
                  sectionName: `${bdSentimentFilter} · Top Categories`,
                  rowFilter: (r) => r.sentiment === bdSentimentFilter,
                }),
              )
            }
            onDeepDiveReason={(cat, reason) =>
              setDeepDive(
                buildReasonDeepDive(cat, reason, {
                  color: sentimentColor,
                  sectionName: `${bdSentimentFilter} · Top Categories`,
                  rowFilter: (r) => r.sentiment === bdSentimentFilter,
                }),
              )
            }
            onExpand={onExpand}
          />
        );
      case 'notes':
        return current ? (
          <BdNotes
            key={id}
            value={bdNotes[current.key] ?? ''}
            onChange={(v) => setBdNote(current.key, v)}
            title={title}
            compact={compact}
            accentColor={accentColor}
            autoGrow={compact ? (opts.autoGrowNotes ?? true) : false}
            onExpand={onExpand}
          />
        ) : null;
    }
    void opts.paired;
  };

  // Build slide layout: pair reasons + sentiment when both visible and adjacent.
  // Each slot is wrapped in a ResizableSlot that exposes a bottom drag handle.
  const visibleOrder = bdDesign.order.filter(id => bdDesign.blocks[id].visible);
  const slotNodes: React.ReactNode[] = [];
  for (let i = 0; i < visibleOrder.length; i++) {
    const id = visibleOrder[i];
    const next = visibleOrder[i + 1];
    const isPair =
      bdDesign.pairCategories &&
      ((id === 'reasons' && next === 'sentiment') ||
        (id === 'sentiment' && next === 'reasons'));

    if (isPair && next) {
      // Pair row: use the primary (first-in-pair) block's height; drag updates both
      // so they always stay visually aligned side-by-side.
      const primary = id;
      const secondary = next;
      const pairHeight =
        bdDesign.blocks[primary].height ?? bdDesign.blocks[secondary].height ?? null;
      slotNodes.push(
        <ResizableSlot
          key={`pair-${i}`}
          height={pairHeight}
          onHeightChange={(h) => {
            setBdBlockConfig(primary, { height: h });
            setBdBlockConfig(secondary, { height: h });
          }}
          minHeight={120}
          label="Drag to resize category row"
        >
          <div
            className={`grid gap-3 flex-1 ${pairHeight ? 'min-h-0' : ''}`}
            style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
          >
            {renderBlock(id, { paired: true })}
            {renderBlock(next, { paired: true })}
          </div>
        </ResizableSlot>
      );
      i++;
    } else {
      const cfg = bdDesign.blocks[id];
      const defaultMin =
        id === 'global' ? 100
          : id === 'notes' ? 60
            : 120;
      slotNodes.push(
        <ResizableSlot
          key={id}
          height={cfg.height ?? null}
          onHeightChange={(h) => setBdBlockConfig(id, { height: h })}
          // Global + notes default to auto/intrinsic; reasons/sentiment fill the rest.
          flexWhenAuto={id === 'reasons' || id === 'sentiment'}
          minHeight={defaultMin}
          label={`Drag to resize ${id}`}
        >
          {renderBlock(id, {
            // When the user hasn't set an explicit size for notes, auto-grow with content.
            // When they have (they dragged it), use the fixed-size mode with internal scroll.
            autoGrowNotes: id === 'notes' ? cfg.height == null : undefined,
          })}
        </ResizableSlot>
      );
    }
  }

  return (
    <div className="space-y-4">
      <BdFilterBar />

      <BdDesignPanel
        design={bdDesign}
        onPatchDesign={setBdDesign}
        onPatchBlock={setBdBlockConfig}
        onMoveBlock={moveBdBlock}
        onReset={resetBdDesign}
        onResetSizes={resetBdBlockSizes}
        defaultTitleFor={(id) => defaultTitleFor(id, bdSentimentFilter)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <BdPeriodSelector
          periods={periods}
          currentKey={bdPeriodKey}
          onChange={setBdPeriodKey}
          granularity={bdGranularity}
          onGranularityChange={setBdGranularity}
        />
        <div className="flex items-center gap-2">
          <span className="text-xs text-themed-muted">
            {periods.length} {granLabel}{periods.length === 1 ? '' : 's'} · slide {SLIDE_WIDTH}×{SLIDE_HEIGHT} (16:9)
          </span>
          <button
            onClick={() => setBdShowTrends(!bdShowTrends)}
            className={`flex items-center gap-1.5 text-xs transition px-3 py-1.5 rounded-lg border ${
              bdShowTrends
                ? 'accent-bg border-transparent'
                : 'text-themed-muted hover:text-themed border-themed hover:border-lime/30'
            }`}
            title="Toggle inline trend sparklines"
          >
            {bdShowTrends ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {bdShowTrends ? 'Trends on' : 'Trends off'}
          </button>
          <button
            onClick={handleScreenshot}
            disabled={exporting || !current}
            className="flex items-center gap-1.5 text-xs text-themed-muted hover:text-themed transition px-3 py-1.5 rounded-lg border border-themed hover:border-lime/30 disabled:opacity-50"
            title="Export the slide as a PNG screenshot (1280×720)"
          >
            <Camera size={13} />
            {exporting ? 'Exporting…' : 'Screenshot slide'}
          </button>
        </div>
      </div>

      {!current || !currentKpis ? (
        <div className="bg-themed-card border border-themed rounded-2xl p-10 text-center">
          <p className="text-sm text-themed-muted">
            No rows with a valid date found for the current filters.
          </p>
        </div>
      ) : (
        <BdSlide ref={slideRef} background={bdDesign.background || undefined}>
          <SlideHeader
            periodLabelText={current.label}
            latestTag={isLatest ? `Last ${granLabel}` : null}
            bd={bdFilters}
            rowCount={current.rows.length}
            accentColor={accentColor}
          />
          {slotNodes}
        </BdSlide>
      )}

      <DeepDiveModal
        open={!!expandedBlock}
        onClose={() => setExpandedBlock(null)}
        debugLabel="expandedBlock"
      >
        {expandedBlock && (
          <div className="p-5 flex flex-col gap-3">
            <header className="pr-10">
              <p className="text-[11px] font-semibold text-themed-muted uppercase tracking-wider">
                Full view · {current?.label ?? ''}
              </p>
              <h2 className="text-lg font-bold text-themed mt-0.5">
                {resolveTitle(expandedBlock, bdDesign.blocks[expandedBlock], bdSentimentFilter)}
              </h2>
            </header>
            <div className="min-h-[50vh] flex flex-col">
              {renderBlock(expandedBlock, { compact: false, withExpand: false })}
            </div>
          </div>
        )}
      </DeepDiveModal>

      <DeepDiveModal
        open={!!deepDive}
        onClose={() => setDeepDive(null)}
        labelledBy="deep-dive-title"
        debugLabel="deepDive"
      >
        {deepDive && (() => {
          // Align labels with the same window as the passed-in series.
          const offset = Math.max(0, trendPeriods.length - deepDive.values.length);
          const windowPeriods = trendPeriods.slice(offset);
          const labels = windowPeriods.map((p) => p.shortLabel);
          const longLabels = windowPeriods.map((p) => p.label);
          const contextChips: string[] = [];
          const pushGroup = (values: string[]) => {
            if (values.length > 0) contextChips.push(values.join(', '));
          };
          pushGroup(bdFilters.country);
          pushGroup(bdFilters.vertical);
          pushGroup(bdFilters.handlerType);
          pushGroup(bdFilters.contactChannel);
          pushGroup(bdFilters.contactCategory);
          pushGroup(bdFilters.contactReason);
          pushGroup(bdFilters.reasonDetails);
          const contextLine =
            `Period: ${current?.label ?? '—'} · ${granLabel} view` +
            (contextChips.length ? ` · ${contextChips.join(' · ')}` : ' · All data');

          return (
            <BdDeepDive
              title={deepDive.title}
              subtitle={deepDive.subtitle}
              values={deepDive.values}
              labels={labels}
              longLabels={longLabels}
              color={deepDive.color}
              goodDirection={deepDive.goodDirection}
              format={deepDive.format}
              highlightIdx={labels.length - 1}
              contextLine={contextLine}
              breakdown={deepDive.breakdown}
            />
          );
        })()}
      </DeepDiveModal>
    </div>
  );
}

function SlideHeader({
  periodLabelText, latestTag, bd, rowCount, accentColor,
}: {
  periodLabelText: string;
  latestTag: string | null;
  bd: BdFilters;
  rowCount: number;
  accentColor: string;
}) {
  const chips: string[] = [];
  const pushGroup = (values: string[]) => {
    if (values.length > 0) chips.push(values.join(', '));
  };
  pushGroup(bd.country);
  pushGroup(bd.vertical);
  pushGroup(bd.handlerType);
  pushGroup(bd.contactChannel);
  pushGroup(bd.contactCategory);
  pushGroup(bd.contactReason);
  pushGroup(bd.reasonDetails);
  if (chips.length === 0) chips.push('All data');

  return (
    <div className="flex flex-wrap items-start justify-between gap-2 bg-themed-card border border-themed rounded-2xl px-4 py-2.5 shrink-0">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-base font-bold text-themed">BD Report — {periodLabelText}</h2>
          {latestTag && (
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{ backgroundColor: accentColor, color: '#111' }}
            >
              {latestTag}
            </span>
          )}
        </div>
        <p className="text-[11px] text-themed-muted mt-0.5">
          {rowCount.toLocaleString()} records in scope
        </p>
      </div>
      <div className="flex flex-wrap gap-1">
        {chips.map(chip => (
          <span
            key={chip}
            className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-themed text-themed-secondary bg-themed-surface"
          >
            {chip}
          </span>
        ))}
      </div>
    </div>
  );
}

function SentimentSelect({
  value, onChange,
}: {
  value: BdSentimentFilter;
  onChange: (v: BdSentimentFilter) => void;
}) {
  const opts: BdSentimentFilter[] = ['CSAT', 'DSAT', 'Neutral'];
  return (
    <div className="flex items-center gap-1 bg-themed-surface border border-themed rounded-lg p-0.5">
      {opts.map(o => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition ${
            value === o ? 'accent-bg' : 'text-themed-muted hover:text-themed'
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
