import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Upload,
} from 'lucide-react';
import { useStore } from '../../store/useStore';
import MultiSelect from '../MultiSelect';
import { parseQaFile } from '../../utils/qaIngest';
import {
  agentLeaderboard,
  applyQaFilters,
  computeQaHeadlineKpis,
  qaStreamCounts,
  uniqueValues,
} from '../../utils/qaMetrics';
import QaTrendChart from './QaTrendChart';
import type { QaFilters, QaRow, QaScoreBand } from '../../types/qa';

const SCORE_BANDS: { id: QaScoreBand; label: string }[] = [
  { id: '100', label: '100' },
  { id: '75-99', label: '75–99' },
  { id: '50-74', label: '50–74' },
  { id: '25-49', label: '25–49' },
  { id: '0-24', label: '0–24' },
];

/** Multi-select values = `QaRow.automationKind` */
const QA_STREAM_OPTS: { id: string; label: string; hint?: string }[] = [
  { id: 'human', label: 'Human QA' },
  {
    id: 'no_tags_chat',
    label: 'Auto · no tags',
    hint: 'Comment starts with automated no-tag extract text',
  },
  {
    id: 'incorrect_escalation',
    label: 'Auto · wrong escalation',
    hint: 'Comment starts with automated incorrect-escalation extract text',
  },
  { id: 'automation_other', label: 'Auto · other' },
];

export default function QaDashboard() {
  const rawData = useStore((s) => s.rawData);
  const uploadState = useStore((s) => s.uploadState);
  const qaRows = useStore((s) => s.qaRows);
  const qaUploadState = useStore((s) => s.qaUploadState);
  const qaFilters = useStore((s) => s.qaFilters);
  const qaPassThreshold = useStore((s) => s.qaPassThreshold);
  const setQaRows = useStore((s) => s.setQaRows);
  const setQaUploadState = useStore((s) => s.setQaUploadState);
  const setQaFilter = useStore((s) => s.setQaFilter);
  const setQaPassThreshold = useStore((s) => s.setQaPassThreshold);
  const setCurrentPage = useStore((s) => s.setCurrentPage);

  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const hasOps = uploadState.status === 'success' && rawData.length > 0;
  const hasQa = qaUploadState.status === 'success' && qaRows.length > 0;

  const filtered = useMemo(() => applyQaFilters(qaRows, qaFilters), [qaRows, qaFilters]);
  const kpis = useMemo(
    () => computeQaHeadlineKpis(filtered, qaPassThreshold),
    [filtered, qaPassThreshold],
  );
  const leaders = useMemo(() => agentLeaderboard(filtered, 3), [filtered]);
  const bottom5 = useMemo(() => {
    const all = agentLeaderboard(filtered, 3);
    return [...all].reverse().slice(0, 5);
  }, [filtered]);
  const zeroScoreAgents = useMemo(() => {
    const s = new Set<string>();
    for (const r of filtered) {
      if (r.score === 0 && r.agentEmail) s.add(r.agentEmail);
    }
    return [...s].sort();
  }, [filtered]);

  const lcIncidents = useMemo(
    () => filtered.filter((r) => r.lc === 0).slice(0, 50),
    [filtered],
  );

  const commentTiers = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of filtered) {
      const t = r.commentTier;
      m[t] = (m[t] ?? 0) + 1;
    }
    return m;
  }, [filtered]);

  const streamTotals = useMemo(() => qaStreamCounts(qaRows), [qaRows]);
  const streamFiltered = useMemo(() => qaStreamCounts(filtered), [filtered]);

  const processQaUpload = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      const okExt =
        lower.endsWith('.csv') ||
        lower.endsWith('.xlsx') ||
        lower.endsWith('.xls') ||
        file.type.includes('csv') ||
        file.type.includes('spreadsheet') ||
        file.type.includes('excel');
      if (!okExt) {
        setQaUploadState({
          status: 'error',
          errors: ['Please upload a .xlsx, .xls, or .csv QA export.'],
          fileName: file.name,
          rowCount: 0,
          warnings: [],
        });
        return;
      }
      setQaUploadState({ status: 'parsing', fileName: file.name, errors: [], warnings: [], rowCount: 0 });
      const { rows, warnings, errors } = await parseQaFile(file);
      if (errors.length && !rows.length) {
        setQaUploadState({ status: 'error', errors, warnings, fileName: file.name, rowCount: 0 });
        setQaRows([]);
        return;
      }
      setQaRows(rows);
      setQaUploadState({
        status: 'success',
        fileName: file.name,
        rowCount: rows.length,
        errors,
        warnings,
      });
    },
    [setQaRows, setQaUploadState],
  );

  const filterOptions = useMemo(
    () => ({
      country: uniqueValues(qaRows, 'country'),
      vertical: uniqueValues(qaRows, 'vertical'),
      category: uniqueValues(qaRows, 'category'),
      agentEmail: uniqueValues(qaRows, 'agentEmail'),
      reviewerEmail: uniqueValues(qaRows, 'reviewerEmail'),
      whoContacts: uniqueValues(qaRows, 'whoContacts'),
    }),
    [qaRows],
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl accent-bg flex items-center justify-center shrink-0">
          <ClipboardCheck size={20} />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-themed">QA analytics</h2>
          <p className="text-xs text-themed-muted mt-1 max-w-3xl">
            Upload your QA export here as <strong className="text-themed">Excel (.xlsx)</strong> or{' '}
            <strong className="text-themed">CSV</strong>. It is stored separately from the main
            operations CSV (Dashboard tab). Open this page from the header tab{' '}
            <span className="text-lime font-medium">QA data</span>.
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div
          className={`rounded-2xl border p-4 ${
            hasOps ? 'border-lime/30 bg-lime/5' : 'border-themed bg-themed-card'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <Database size={16} className={hasOps ? 'text-lime' : 'text-themed-muted'} />
            <h3 className="text-sm font-semibold text-themed">Main operations CSV</h3>
            {hasOps && <CheckCircle2 size={14} className="text-lime ml-auto" />}
          </div>
          {hasOps ? (
            <p className="text-xs text-themed-muted">
              Loaded: <span className="text-themed font-medium">{uploadState.fileName}</span> ·{' '}
              {rawData.length.toLocaleString()} rows. Upload or replace from the{' '}
              <button
                type="button"
                onClick={() => setCurrentPage('dashboard')}
                className="text-lime hover:underline"
              >
                Dashboard
              </button>{' '}
              tab.
            </p>
          ) : (
            <p className="text-xs text-themed-muted">
              No operations file yet. Go to{' '}
              <button
                type="button"
                onClick={() => setCurrentPage('dashboard')}
                className="text-lime hover:underline"
              >
                Dashboard
              </button>{' '}
              and upload the main CSV first if you need both datasets in one session.
            </p>
          )}
        </div>

        <div
          className={`rounded-2xl border border-dashed p-4 transition ${
            dragOver ? 'border-lime bg-lime/5' : 'border-themed bg-themed-card'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files[0];
            if (f) void processQaUpload(f);
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <Upload size={16} className="text-themed-muted" />
            <h3 className="text-sm font-semibold text-themed">QA CSV</h3>
            {hasQa && <CheckCircle2 size={14} className="text-lime ml-auto" />}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void processQaUpload(f);
              e.target.value = '';
            }}
          />
          {qaUploadState.status === 'parsing' && (
            <p className="text-xs text-themed-muted">Parsing…</p>
          )}
          {qaUploadState.status === 'error' && (
            <div className="text-xs text-dsat space-y-1">
              {qaUploadState.errors.map((er, i) => (
                <p key={i}>{er}</p>
              ))}
            </div>
          )}
          {qaUploadState.status === 'success' && (
            <p className="text-xs text-themed-muted mb-2">
              <span className="text-themed font-medium">{qaUploadState.fileName}</span> ·{' '}
              {qaUploadState.rowCount.toLocaleString()} reviews
            </p>
          )}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-xs font-medium px-3 py-2 rounded-lg accent-bg"
          >
            {hasQa ? 'Replace QA file' : 'Choose QA file (.xlsx or .csv)'}
          </button>
          {qaUploadState.warnings.length > 0 && (
            <ul className="mt-2 text-[10px] text-themed-muted list-disc pl-4 space-y-0.5">
              {qaUploadState.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {!hasQa && (
        <div className="rounded-xl border border-themed bg-themed-surface/40 p-6 text-center text-sm text-themed-muted">
          Upload a QA CSV to unlock filters and analytics.
        </div>
      )}

      {hasQa && (
        <>
          <section className="rounded-2xl border border-themed bg-themed-card p-4 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-themed-muted">
              Filters
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="text-[11px] text-themed-muted flex flex-col gap-1">
                Review from
                <input
                  type="date"
                  className="rounded-lg border border-themed bg-themed-surface px-2 py-1.5 text-xs text-themed"
                  value={qaFilters.dateFrom}
                  onChange={(e) => setQaFilter('dateFrom', e.target.value)}
                />
              </label>
              <label className="text-[11px] text-themed-muted flex flex-col gap-1">
                Review to
                <input
                  type="date"
                  className="rounded-lg border border-themed bg-themed-surface px-2 py-1.5 text-xs text-themed"
                  value={qaFilters.dateTo}
                  onChange={(e) => setQaFilter('dateTo', e.target.value)}
                />
              </label>
              <label className="text-[11px] text-themed-muted flex flex-col gap-1">
                Pass threshold (for pass rate)
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="rounded-lg border border-themed bg-themed-surface px-2 py-1.5 text-xs text-themed"
                  value={qaPassThreshold}
                  onChange={(e) => setQaPassThreshold(Number(e.target.value) || 80)}
                />
              </label>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <MultiSelect
                label="Country"
                value={qaFilters.country}
                options={filterOptions.country}
                onChange={(v) => setQaFilter('country', v)}
                compact
              />
              <MultiSelect
                label="Vertical"
                value={qaFilters.vertical}
                options={filterOptions.vertical}
                onChange={(v) => setQaFilter('vertical', v)}
                compact
              />
              <MultiSelect
                label="Category"
                value={qaFilters.category}
                options={filterOptions.category}
                onChange={(v) => setQaFilter('category', v)}
                compact
              />
              <MultiSelect
                label="Agent email"
                value={qaFilters.agentEmail}
                options={filterOptions.agentEmail}
                onChange={(v) => setQaFilter('agentEmail', v)}
                compact
              />
              <MultiSelect
                label="Reviewer"
                value={qaFilters.reviewerEmail}
                options={filterOptions.reviewerEmail}
                onChange={(v) => setQaFilter('reviewerEmail', v)}
                compact
              />
              <MultiSelect
                label="Score band"
                value={qaFilters.scoreBand}
                options={SCORE_BANDS.map((b) => b.id)}
                onChange={(v) => setQaFilter('scoreBand', v as QaFilters['scoreBand'])}
                compact
              />
              <MultiSelect
                label="Who contacts"
                value={qaFilters.whoContacts}
                options={filterOptions.whoContacts}
                onChange={(v) => setQaFilter('whoContacts', v)}
                compact
              />
              <MultiSelect
                label="Repeat"
                value={qaFilters.repeat}
                options={['0', '1']}
                onChange={(v) => setQaFilter('repeat', v)}
                compact
              />
              <MultiSelect
                label="QA stream"
                value={qaFilters.qaStream}
                options={QA_STREAM_OPTS.map((o) => o.id)}
                onChange={(v) => setQaFilter('qaStream', v)}
                formatOption={(id) => QA_STREAM_OPTS.find((o) => o.id === id)?.label ?? id}
                compact
              />
            </div>
            <p className="text-[10px] text-themed-muted space-y-1">
              <span>
                Tip: leave <strong className="text-themed">QA stream</strong> empty for all. Reviewer{' '}
                <code className="text-lime/80">automation</code> is split using the <strong>Comment</strong> column:{' '}
                <em>Auto · no tags</em> and <em>Auto · wrong escalation</em> match fixed opening phrases; anything else
                automated is <em>Auto · other</em>.
              </span>
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-themed-muted border-t border-themed pt-3 mt-2">
              <span className="font-medium text-themed">In file:</span>
              {QA_STREAM_OPTS.map((o) => (
                <span key={o.id}>
                  {o.label}:{' '}
                  <span className="tabular-nums text-themed">{(streamTotals as Record<string, number>)[o.id] ?? 0}</span>
                </span>
              ))}
              <span className="w-full sm:w-auto sm:ml-2">
                <span className="font-medium text-themed">In filters:</span>{' '}
                {QA_STREAM_OPTS.map((o) => (
                  <span key={`f-${o.id}`} className="mr-3">
                    {o.label}:{' '}
                    <span className="tabular-nums text-themed">
                      {(streamFiltered as Record<string, number>)[o.id] ?? 0}
                    </span>
                  </span>
                ))}
              </span>
            </div>
          </section>

          <QaTrendChart rows={filtered} passThreshold={qaPassThreshold} />

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-themed-muted mb-3">
              Headline KPIs · {filtered.length.toLocaleString()} reviews in view
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              <Kpi title="Avg score" value={fmt1(kpis.avgScore)} sub={deltaSub(kpis.avgScoreDelta)} />
              <Kpi title={`Pass ≥${qaPassThreshold}`} value={fmtPct(kpis.passRatePct)} />
              <Kpi title="Perfect 100" value={fmtPct(kpis.perfectRatePct)} />
              <Kpi title="Critical 0" value={fmtPct(kpis.criticalFailRatePct)} />
              <Kpi title="Agents" value={String(kpis.uniqueAgents)} sub="unique in view" />
              <Kpi title="Reviewers" value={String(kpis.uniqueReviewers)} sub="unique in view" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
              <Kpi title="EUC pass" value={flagRate(filtered, 'euc')} />
              <Kpi title="BC pass" value={flagRate(filtered, 'bc')} />
              <Kpi title="LC pass" value={flagRate(filtered, 'lc')} />
              <Kpi title="Soft pass" value={flagRate(filtered, 'soft')} />
            </div>
          </section>

          <div className="grid lg:grid-cols-2 gap-4">
            <Panel title="Top agents (≥3 reviews)">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-themed-muted text-left border-b border-themed">
                    <th className="py-2 pr-2">Agent</th>
                    <th className="py-2 pr-2">Reviews</th>
                    <th className="py-2">Avg</th>
                  </tr>
                </thead>
                <tbody>
                  {leaders.slice(0, 12).map((r) => (
                    <tr key={r.agentEmail} className="border-b border-themed/60">
                      <td className="py-1.5 pr-2 truncate max-w-[180px]" title={r.agentEmail}>
                        {r.agentEmail}
                      </td>
                      <td className="tabular-nums">{r.count}</td>
                      <td className="tabular-nums font-medium">{r.avgScore.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
            <Panel title="Coaching shortlist (bottom avg, ≥3 reviews)">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-themed-muted text-left border-b border-themed">
                    <th className="py-2 pr-2">Agent</th>
                    <th className="py-2 pr-2">Reviews</th>
                    <th className="py-2">Avg</th>
                  </tr>
                </thead>
                <tbody>
                  {bottom5.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-3 text-themed-muted">
                        Not enough multi-review agents in this slice.
                      </td>
                    </tr>
                  ) : (
                    bottom5.map((r) => (
                      <tr key={r.agentEmail} className="border-b border-themed/60">
                        <td className="py-1.5 pr-2 truncate max-w-[180px]" title={r.agentEmail}>
                          {r.agentEmail}
                        </td>
                        <td className="tabular-nums">{r.count}</td>
                        <td className="tabular-nums text-dsat font-medium">{r.avgScore.toFixed(1)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </Panel>
          </div>

          {zeroScoreAgents.length > 0 && (
            <div className="rounded-xl border border-dsat/30 bg-dsat/5 p-4 flex gap-2">
              <AlertTriangle size={18} className="text-dsat shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-themed">Score = 0 in period (flag)</p>
                <p className="text-xs text-themed-muted mt-1">
                  {zeroScoreAgents.join(', ')}
                </p>
              </div>
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-4">
            <Panel title="Comment template tiers">
              <div className="space-y-2 text-xs">
                {['excellent', 'good', 'good_with_notes', 'needs_attention', 'other'].map((tier) => (
                  <div key={tier} className="flex justify-between gap-2">
                    <span className="text-themed-muted">{tier.replace(/_/g, ' ')}</span>
                    <span className="font-medium tabular-nums">{commentTiers[tier] ?? 0}</span>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel title="LC compliance incidents (LC = 0, first 50)">
              {lcIncidents.length === 0 ? (
                <p className="text-xs text-themed-muted">None in current filters.</p>
              ) : (
                <div className="max-h-56 overflow-auto text-xs space-y-1">
                  {lcIncidents.map((r, i) => (
                    <div key={i} className="flex justify-between gap-2 border-b border-themed/40 py-1">
                      <span className="truncate text-themed-muted" title={r.requestId ?? ''}>
                        {r.requestId ?? '—'}
                      </span>
                      <span className="truncate max-w-[140px]" title={r.agentEmail ?? ''}>
                        {r.agentEmail}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <p className="text-[11px] text-themed-muted border-t border-themed pt-4">
            Phase 2 (next): criterion heatmaps, reviewer calibration matrix, category×reason bubble
            chart, correlation matrix, score trend by day/week, repeat vs score scatter, and
            request-close weekday pattern.
          </p>
        </>
      )}
    </div>
  );
}

function Kpi({ title, value, sub }: { title: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-themed bg-themed-surface/50 p-3">
      <p className="text-[10px] uppercase tracking-wider text-themed-muted font-semibold">{title}</p>
      <p className="text-lg font-bold text-themed tabular-nums mt-1">{value}</p>
      {sub && <p className="text-[10px] text-themed-muted mt-0.5">{sub}</p>}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-themed bg-themed-card p-4">
      <h4 className="text-xs font-semibold text-themed mb-3">{title}</h4>
      {children}
    </div>
  );
}

function fmt1(n: number | null) {
  if (n == null) return '—';
  return n.toFixed(1);
}

function fmtPct(n: number | null) {
  if (n == null) return '—';
  return `${n.toFixed(1)}%`;
}

function deltaSub(delta: number | null) {
  if (delta == null) return 'WoW · last 7d vs prior 7d (by max review date)';
  const sign = delta >= 0 ? '+' : '';
  return `WoW Δ ${sign}${delta.toFixed(2)} pts (last 7d vs prior 7d)`;
}

function flagRate(rows: QaRow[], key: 'euc' | 'bc' | 'lc' | 'soft') {
  const rel = rows.filter((r) => r[key] !== null);
  if (!rel.length) return '—';
  const ok = rel.filter((r) => r[key] === 1).length;
  return `${((100 * ok) / rel.length).toFixed(1)}%`;
}
