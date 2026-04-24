import { useMemo, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { exportToCsv } from '../../utils/csvParser';

export type DeepColumn<T> = {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  render?: (row: T) => ReactNode;
  csv?: (row: T) => string | number;
};

type SortDir = 'asc' | 'desc';

export default function DeepSortableTable<T extends Record<string, unknown>>({
  title,
  rows,
  columns,
  exportFileName,
}: {
  title?: string;
  rows: T[];
  columns: DeepColumn<T>[];
  exportFileName: string;
}) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const sorted = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col || col.sortable === false) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = a[col.key as keyof T];
      const vb = b[col.key as keyof T];
      const na = typeof va === 'number' ? va : String(va ?? '');
      const nb = typeof vb === 'number' ? vb : String(vb ?? '');
      const cmp =
        typeof na === 'number' && typeof nb === 'number'
          ? na - nb
          : String(na).localeCompare(String(nb));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, columns, sortKey, sortDir]);

  const exportCsv = () => {
    const objs: Record<string, unknown>[] = sorted.map((row) => {
      const o: Record<string, unknown> = {};
      for (const c of columns) {
        const v = c.csv ? c.csv(row) : row[c.key as keyof T];
        o[c.header] = v == null ? '' : v;
      }
      return o;
    });
    exportToCsv(objs, exportFileName.endsWith('.csv') ? exportFileName : `${exportFileName}.csv`);
  };

  const toggleSort = (key: string) => {
    const col = columns.find((c) => c.key === key);
    if (col?.sortable === false) return;
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        {title && <span className="text-[10px] font-medium text-themed-muted uppercase tracking-wider">{title}</span>}
        <button
          type="button"
          onClick={exportCsv}
          className="ml-auto flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border border-themed text-themed-muted hover:text-lime hover:border-lime/40 transition"
        >
          <Download size={12} />
          CSV
        </button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-themed">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b border-themed bg-themed-surface/50">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`text-left py-1.5 px-2 font-medium text-themed-muted whitespace-nowrap ${
                    c.sortable !== false ? 'cursor-pointer hover:text-themed' : ''
                  } ${c.className ?? ''}`}
                  onClick={() => c.sortable !== false && toggleSort(c.key)}
                >
                  {c.header}
                  {sortKey === c.key && <span className="text-lime ml-0.5">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row, i) => (
              <tr key={i} className="border-b border-themed/40 hover:bg-themed-surface/30">
                {columns.map((c) => (
                  <td key={c.key} className={`py-1 px-2 text-themed ${c.className ?? ''}`}>
                    {c.render ? c.render(row) : String(row[c.key as keyof T] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
