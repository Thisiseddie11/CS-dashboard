import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, Lightbulb, TrendingUp, TrendingDown, Minus } from 'lucide-react';

export interface InsightItem {
  label: string;
  value: string;
  tone?: 'positive' | 'negative' | 'neutral' | 'info';
  hint?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  insights?: InsightItem[];
  actions?: ReactNode;
}

const TONE_STYLES: Record<NonNullable<InsightItem['tone']>, { bg: string; border: string; text: string; icon: ReactNode }> = {
  positive: { bg: 'bg-csat/10', border: 'border-csat/20', text: 'text-csat', icon: <TrendingUp size={12} /> },
  negative: { bg: 'bg-dsat/10', border: 'border-dsat/20', text: 'text-dsat', icon: <TrendingDown size={12} /> },
  neutral:  { bg: 'bg-neutral-tag/10', border: 'border-neutral-tag/20', text: 'text-neutral-tag', icon: <Minus size={12} /> },
  info:     { bg: 'bg-lime/10', border: 'border-lime/20', text: 'text-lime', icon: <Lightbulb size={12} /> },
};

export default function FullscreenPanel({ open, onClose, title, subtitle, children, insights, actions }: Props) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handler);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const hasInsights = insights && insights.length > 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center p-4 pb-[140px] bg-black/70 backdrop-blur-sm overflow-auto"
      onClick={onClose}
    >
      <div
        className="bg-themed-card rounded-2xl border border-themed shadow-2xl w-full max-w-[1400px] h-[calc(100vh-160px)] flex overflow-hidden mt-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Main content */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex items-center justify-between px-5 py-3 border-b border-themed gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-themed leading-tight truncate">{title}</h2>
              {subtitle && <p className="text-[11px] text-themed-muted mt-0.5 truncate">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {actions}
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-lg bg-themed-surface flex items-center justify-center text-themed-muted hover:text-themed transition"
                title="Close (Esc)"
              >
                <X size={16} />
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-auto p-5">
            <div className="w-full h-full">
              {children}
            </div>
          </div>
        </div>

        {/* Insights sidebar */}
        {hasInsights && (
          <aside className="w-[280px] shrink-0 border-l border-themed bg-themed-surface/40 flex flex-col">
            <div className="px-4 py-3 border-b border-themed flex items-center gap-2">
              <Lightbulb size={14} className="text-lime" />
              <h3 className="text-[12px] font-semibold text-themed uppercase tracking-wider">Insights</h3>
            </div>
            <div className="flex-1 overflow-auto p-3 space-y-2">
              {insights.map((ins, i) => {
                const tone = ins.tone ?? 'info';
                const style = TONE_STYLES[tone];
                return (
                  <div
                    key={i}
                    className={`rounded-lg border p-3 ${style.bg} ${style.border}`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={style.text}>{style.icon}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-themed-muted">
                        {ins.label}
                      </span>
                    </div>
                    <p className={`text-sm font-semibold ${style.text} tabular-nums leading-snug`}>
                      {ins.value}
                    </p>
                    {ins.hint && (
                      <p className="text-[10px] text-themed-muted mt-1 leading-relaxed">
                        {ins.hint}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </div>,
    document.body,
  );
}
