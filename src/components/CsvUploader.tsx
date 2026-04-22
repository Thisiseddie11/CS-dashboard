import { useCallback, useRef, useState } from 'react';
import { Upload, FileText, CheckCircle2, AlertTriangle, X, Info, ClipboardCheck } from 'lucide-react';
import { useStore } from '../store/useStore';
import { parseCsvFile } from '../utils/csvParser';
import { normalizeDataset } from '../utils/normalize';
import { REQUIRED_COLUMNS, RECOMMENDED_COLUMNS, COLUMN_MAP } from '../config/columnMapping';

export default function CsvUploader() {
  const setRawData = useStore((s) => s.setRawData);
  const setUploadState = useStore((s) => s.setUploadState);
  const uploadState = useStore((s) => s.uploadState);
  const resetAll = useStore((s) => s.resetAll);
  const setCurrentPage = useStore((s) => s.setCurrentPage);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.csv') && !file.type.includes('csv')) {
      setUploadState({
        status: 'error',
        errors: ['Please upload a valid CSV file.'],
        fileName: file.name,
      });
      return;
    }

    setUploadState({ status: 'parsing', fileName: file.name, errors: [], warnings: [] });

    try {
      const { rows, headers, errors } = await parseCsvFile(file);

      if (rows.length === 0) {
        setUploadState({ status: 'error', errors: ['CSV file is empty or could not be parsed.'] });
        return;
      }

      const { data, matched } = normalizeDataset(rows, headers);
      const warnings: string[] = [];

      const missingRequired = REQUIRED_COLUMNS.filter(c => !matched.includes(c));
      if (missingRequired.length > 0) {
        warnings.push(`Missing required columns: ${missingRequired.join(', ')}. Some metrics may be unavailable.`);
      }

      const missingRecommended = RECOMMENDED_COLUMNS.filter(c => !matched.includes(c) && !missingRequired.includes(c));
      if (missingRecommended.length > 0) {
        warnings.push(`Missing recommended columns: ${missingRecommended.join(', ')}.`);
      }

      setRawData(data);
      setUploadState({
        status: 'success',
        rowCount: data.length,
        columns: matched,
        errors,
        warnings,
      });
    } catch {
      setUploadState({ status: 'error', errors: ['Failed to parse CSV. Check the file format.'] });
    }
  }, [setRawData, setUploadState]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  }, [processFile]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    if (inputRef.current) inputRef.current.value = '';
  }, [processFile]);

  const handleReplace = () => {
    resetAll();
    inputRef.current?.click();
  };

  if (uploadState.status === 'success') {
    return (
      <div className="bg-themed-card rounded-2xl border border-themed p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-csat/10 flex items-center justify-center">
              <CheckCircle2 size={20} className="text-csat" />
            </div>
            <div>
              <p className="font-semibold text-sm text-themed">
                {uploadState.fileName}
              </p>
              <p className="text-xs text-themed-muted">
                {uploadState.rowCount.toLocaleString()} records · {uploadState.columns.length} fields mapped
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleReplace}
              className="text-xs px-3 py-1.5 rounded-lg border border-themed text-themed-secondary hover:text-themed transition"
            >
              Replace file
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".csv"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
        </div>

        {uploadState.warnings.length > 0 && (
          <div className="mt-3 space-y-1">
            {uploadState.warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-neutral-tag bg-neutral-tag/10 rounded-lg px-3 py-2">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                {w}
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 pt-4 border-t border-themed flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs text-themed-muted">
            <strong className="text-themed">QA reviews</strong> use a separate file (Excel or CSV). They do not upload here.
          </p>
          <button
            type="button"
            onClick={() => setCurrentPage('qa-dashboard')}
            className="inline-flex items-center justify-center gap-2 shrink-0 text-xs font-semibold px-4 py-2 rounded-lg border border-lime/40 bg-lime/10 text-lime hover:bg-lime/20 transition"
          >
            <ClipboardCheck size={14} />
            Open QA data page
          </button>
        </div>
      </div>
    );
  }

  if (uploadState.status === 'error') {
    return (
      <div className="bg-themed-card rounded-2xl border border-dsat/30 p-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-dsat/10 flex items-center justify-center shrink-0">
            <X size={20} className="text-dsat" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-sm text-dsat">Upload failed</p>
            {uploadState.errors.map((e, i) => (
              <p key={i} className="text-xs text-themed-muted mt-1">{e}</p>
            ))}
            <button
              onClick={() => setUploadState({ status: 'idle', errors: [] })}
              className="mt-3 text-xs px-4 py-1.5 rounded-lg accent-bg font-medium hover:opacity-90 transition"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (uploadState.status === 'parsing') {
    return (
      <div className="bg-themed-card rounded-2xl border border-themed p-12 text-center">
        <div className="inline-block w-8 h-8 border-2 border-lime border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm text-themed-secondary">Parsing {uploadState.fileName}...</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`bg-themed-card rounded-2xl border-2 border-dashed cursor-pointer transition-all p-10 text-center ${
          dragOver
            ? 'border-lime bg-lime/5 scale-[1.01]'
            : 'border-themed hover:border-lime/50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          onChange={handleFileSelect}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-3">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center transition ${
              dragOver ? 'accent-bg' : 'bg-themed-surface'
            }`}
          >
            {dragOver ? <FileText size={24} /> : <Upload size={24} className="text-themed-muted" />}
          </div>
          <div>
            <p className="font-semibold text-themed">
              {dragOver ? 'Drop your CSV here' : 'Upload your CSV file'}
            </p>
            <p className="text-xs text-themed-muted mt-1">
              Drag & drop or click to browse · CSV format only
            </p>
          </div>
          <div className="mt-4 p-3 bg-themed-surface rounded-xl max-w-md text-left">
            <div className="flex items-center gap-1.5 text-xs font-medium text-themed-secondary mb-2">
              <Info size={12} />
              Expected columns
            </div>
            <p className="text-[11px] text-themed-muted leading-relaxed">
              {Object.values(COLUMN_MAP)
                .map((variants) => variants[0])
                .slice(0, 12)
                .join(', ')}
              ...
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-themed bg-themed-surface/50 px-4 py-3">
        <p className="text-xs text-themed-muted">
          Need the <span className="text-themed font-medium">QA</span> workspace? Upload Excel/CSV there — not in this box.
        </p>
        <button
          type="button"
          onClick={() => setCurrentPage('qa-dashboard')}
          className="inline-flex items-center justify-center gap-2 shrink-0 text-xs font-semibold px-4 py-2 rounded-lg border border-lime/40 bg-lime/10 text-lime hover:bg-lime/20 transition"
        >
          <ClipboardCheck size={14} />
          Open QA data page
        </button>
      </div>
    </div>
  );
}
