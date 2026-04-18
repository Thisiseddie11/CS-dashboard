import Papa from 'papaparse';
import type { RawRow } from '../types';

export interface ParseResult {
  rows: RawRow[];
  headers: string[];
  errors: string[];
}

export function parseCsvFile(file: File): Promise<ParseResult> {
  return new Promise((resolve) => {
    const errors: string[] = [];

    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
      complete(results) {
        if (results.errors.length > 0) {
          const unique = new Set(results.errors.map(e => e.message));
          unique.forEach(msg => errors.push(msg));
        }
        const headers = results.meta.fields ?? [];
        resolve({ rows: results.data, headers, errors });
      },
      error(err: Error) {
        errors.push(err.message);
        resolve({ rows: [], headers: [], errors });
      },
    });
  });
}

export function exportToCsv(rows: Record<string, unknown>[], filename: string): void {
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
