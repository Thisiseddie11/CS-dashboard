import { useState } from 'react';
import {
  Palette, Eye, EyeOff, ArrowUp, ArrowDown, RotateCcw, ChevronDown, ChevronUp,
  Pencil, Maximize2, Ruler, Hash, Minus, Plus,
} from 'lucide-react';
import type { BdBlockId, BdSlideCustomization } from '../../types';

interface Props {
  design: BdSlideCustomization;
  onPatchDesign: (patch: Partial<BdSlideCustomization>) => void;
  onPatchBlock: (id: BdBlockId, patch: Partial<BdSlideCustomization['blocks'][BdBlockId]>) => void;
  onMoveBlock: (id: BdBlockId, dir: -1 | 1) => void;
  onReset: () => void;
  onResetSizes: () => void;
  defaultTitleFor: (id: BdBlockId) => string;
}

interface Palette {
  name: string;
  background: string;
  accent: string;
}

const PALETTES: Palette[] = [
  { name: 'Default',  background: '',        accent: '#C1F11D' },
  { name: 'Paper',    background: '#FFFEE9', accent: '#111111' },
  { name: 'Midnight', background: '#0b0f19', accent: '#818cf8' },
  { name: 'Mint',     background: '#f0fdf4', accent: '#10b981' },
  { name: 'Coral',    background: '#fff5f1', accent: '#f97316' },
  { name: 'Lavender', background: '#f5f3ff', accent: '#8b5cf6' },
  { name: 'Mono',     background: '#fafafa', accent: '#262626' },
];

export default function BdDesignPanel({
  design, onPatchDesign, onPatchBlock, onMoveBlock, onReset, onResetSizes, defaultTitleFor,
}: Props) {
  const anyCustomHeight = (Object.keys(design.blocks) as BdBlockId[])
    .some((id) => typeof design.blocks[id].height === 'number');
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-themed-card border border-themed rounded-2xl">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-themed hover:text-themed transition"
      >
        <span className="flex items-center gap-2">
          <Palette size={15} />
          Slide Design
          <span className="text-[11px] font-normal text-themed-muted ml-1">
            · colors, titles, order, visibility
          </span>
        </span>
        <span className="flex items-center gap-2">
          {anyCustomHeight && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onResetSizes(); }}
              className="flex items-center gap-1 text-[11px] text-themed-muted hover:text-themed px-2 py-1 rounded-md border border-themed"
              title="Clear all custom block sizes (restore auto layout)"
            >
              <Ruler size={11} />
              Reset sizes
            </button>
          )}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onReset(); }}
            className="flex items-center gap-1 text-[11px] text-themed-muted hover:text-themed px-2 py-1 rounded-md border border-themed"
            title="Reset to default design"
          >
            <RotateCcw size={11} />
            Reset
          </button>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-themed pt-4 flex flex-col gap-4">
          {/* Palettes */}
          <div>
            <p className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider mb-2">
              Palette
            </p>
            <div className="flex flex-wrap gap-2">
              {PALETTES.map(p => {
                const active = design.background === p.background && design.accent === p.accent;
                return (
                  <button
                    key={p.name}
                    onClick={() => onPatchDesign({ background: p.background, accent: p.accent })}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                      active ? 'border-lime' : 'border-themed hover:border-lime/40'
                    }`}
                  >
                    <span className="flex gap-0.5">
                      <span
                        className="w-3 h-3 rounded-full border border-themed"
                        style={{ backgroundColor: p.background || 'var(--bg-surface)' }}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-themed"
                        style={{ backgroundColor: p.accent }}
                      />
                    </span>
                    <span className="text-themed">{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color pickers */}
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            <ColorField
              label="Background"
              value={design.background}
              placeholder="Use theme default"
              onChange={(background) => onPatchDesign({ background })}
              onClear={() => onPatchDesign({ background: '' })}
            />
            <ColorField
              label="Accent (reasons)"
              value={design.accent}
              onChange={(accent) => onPatchDesign({ accent })}
            />
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider">
                Sentiment color
              </span>
              <div className="flex items-center gap-1 bg-themed-surface border border-themed rounded-lg p-1 text-xs">
                <button
                  onClick={() => onPatchDesign({ sentimentAuto: true })}
                  className={`px-3 py-1 rounded-md font-medium transition ${
                    design.sentimentAuto ? 'accent-bg' : 'text-themed-muted hover:text-themed'
                  }`}
                >
                  Auto
                </button>
                <button
                  onClick={() => onPatchDesign({ sentimentAuto: false })}
                  className={`px-3 py-1 rounded-md font-medium transition ${
                    !design.sentimentAuto ? 'accent-bg' : 'text-themed-muted hover:text-themed'
                  }`}
                >
                  Use accent
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider">
                Pair reasons + sentiment
              </span>
              <div className="flex items-center gap-1 bg-themed-surface border border-themed rounded-lg p-1 text-xs">
                <button
                  onClick={() => onPatchDesign({ pairCategories: true })}
                  className={`px-3 py-1 rounded-md font-medium transition ${
                    design.pairCategories ? 'accent-bg' : 'text-themed-muted hover:text-themed'
                  }`}
                >
                  Side-by-side
                </button>
                <button
                  onClick={() => onPatchDesign({ pairCategories: false })}
                  className={`px-3 py-1 rounded-md font-medium transition ${
                    !design.pairCategories ? 'accent-bg' : 'text-themed-muted hover:text-themed'
                  }`}
                >
                  Stacked
                </button>
              </div>
            </div>

            <CountStepper
              label="Top categories"
              hint="How many categories appear in each block"
              value={design.topCategories}
              onChange={(v) => onPatchDesign({ topCategories: v })}
              min={1}
              max={10}
            />
            <CountStepper
              label="Reasons per category"
              hint="How many reasons under each category"
              value={design.topReasons}
              onChange={(v) => onPatchDesign({ topReasons: v })}
              min={1}
              max={10}
            />
          </div>

          {/* Block list */}
          <div>
            <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
              <p className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider">
                Blocks · visibility, title, size, order
              </p>
              <p className="text-[10px] text-themed-muted flex items-center gap-1">
                <Maximize2 size={10} />
                Drag the bottom edge of any block in the slide to resize it
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {design.order.map((id, idx) => {
                const cfg = design.blocks[id];
                const isFirst = idx === 0;
                const isLast = idx === design.order.length - 1;
                const hasCustomH = typeof cfg.height === 'number';
                return (
                  <div
                    key={id}
                    className={`flex items-center gap-2 bg-themed-surface border rounded-lg px-2 py-1.5 ${
                      cfg.visible ? 'border-themed' : 'border-themed opacity-60'
                    }`}
                  >
                    <button
                      onClick={() => onPatchBlock(id, { visible: !cfg.visible })}
                      className={`p-1.5 rounded-md transition ${
                        cfg.visible
                          ? 'text-themed hover:bg-themed-card'
                          : 'text-themed-muted hover:text-themed'
                      }`}
                      title={cfg.visible ? 'Hide block' : 'Show block'}
                    >
                      {cfg.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>

                    <BlockTitleField
                      defaultTitle={defaultTitleFor(id)}
                      value={cfg.title}
                      onChange={(v) => onPatchBlock(id, { title: v })}
                    />

                    <div className="flex items-center gap-1 ml-auto">
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded border min-w-[52px] text-center ${
                          hasCustomH
                            ? 'text-themed border-lime/40 bg-lime/10'
                            : 'text-themed-muted border-themed'
                        }`}
                        title={hasCustomH ? 'Custom size' : 'Auto size'}
                      >
                        {hasCustomH ? `${cfg.height}px` : 'auto'}
                      </span>
                      {hasCustomH && (
                        <button
                          onClick={() => onPatchBlock(id, { height: null })}
                          className="p-1.5 rounded-md text-themed-muted hover:text-themed transition"
                          title="Clear custom size"
                        >
                          <RotateCcw size={11} />
                        </button>
                      )}
                      <button
                        onClick={() => onMoveBlock(id, -1)}
                        disabled={isFirst}
                        className="p-1.5 rounded-md text-themed-muted hover:text-themed disabled:opacity-30 disabled:cursor-not-allowed transition"
                        title="Move up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        onClick={() => onMoveBlock(id, 1)}
                        disabled={isLast}
                        className="p-1.5 rounded-md text-themed-muted hover:text-themed disabled:opacity-30 disabled:cursor-not-allowed transition"
                        title="Move down"
                      >
                        <ArrowDown size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ColorField({
  label, value, onChange, onClear, placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onClear?: () => void;
  placeholder?: string;
}) {
  const hasColor = !!value;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider">
        {label}
      </span>
      <div className="flex items-center gap-2 bg-themed-surface border border-themed rounded-lg px-2 py-1.5">
        <input
          type="color"
          value={hasColor ? value : '#ffffff'}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-7 rounded cursor-pointer border-0 p-0 bg-transparent"
          aria-label={label}
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? '#000000'}
          className="bg-transparent border-none text-xs text-themed flex-1 outline-none font-mono"
        />
        {onClear && hasColor && (
          <button
            onClick={onClear}
            className="text-[10px] text-themed-muted hover:text-themed px-2 py-0.5 rounded border border-themed"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

function CountStepper({
  label, hint, value, onChange, min = 1, max = 10,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  const atMin = value <= min;
  const atMax = value >= max;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold text-themed-muted uppercase tracking-wider flex items-center gap-1">
        <Hash size={10} />
        {label}
      </span>
      <div className="flex items-center gap-1 bg-themed-surface border border-themed rounded-lg p-1 text-xs">
        <button
          type="button"
          onClick={() => onChange(clamp(value - 1))}
          disabled={atMin}
          className="p-1 rounded-md text-themed-muted hover:text-themed hover:bg-themed-card disabled:opacity-30 disabled:cursor-not-allowed transition"
          title="Decrease"
          aria-label={`Decrease ${label}`}
        >
          <Minus size={13} />
        </button>
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(clamp(n));
          }}
          className="w-10 bg-transparent text-center text-xs font-semibold text-themed outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          aria-label={label}
        />
        <button
          type="button"
          onClick={() => onChange(clamp(value + 1))}
          disabled={atMax}
          className="p-1 rounded-md text-themed-muted hover:text-themed hover:bg-themed-card disabled:opacity-30 disabled:cursor-not-allowed transition"
          title="Increase"
          aria-label={`Increase ${label}`}
        >
          <Plus size={13} />
        </button>
        {hint && (
          <span className="text-[10px] text-themed-muted ml-1 truncate" title={hint}>
            {hint}
          </span>
        )}
      </div>
    </div>
  );
}

function BlockTitleField({
  defaultTitle, value, onChange,
}: {
  defaultTitle: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const shown = value || defaultTitle;

  if (editing) {
    return (
      <input
        autoFocus
        value={value}
        placeholder={defaultTitle}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') setEditing(false);
        }}
        className="flex-1 bg-themed-card border border-themed rounded px-2 py-1 text-xs text-themed outline-none focus:border-lime/50"
      />
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className="flex-1 text-left flex items-center gap-1.5 text-xs text-themed hover:text-themed px-2 py-1 rounded hover:bg-themed-card transition truncate"
      title="Click to edit title"
    >
      <span className="truncate">{shown}</span>
      <Pencil size={11} className="text-themed-muted shrink-0 opacity-60" />
      {!value && (
        <span className="text-[10px] text-themed-muted ml-auto shrink-0">default</span>
      )}
    </button>
  );
}
