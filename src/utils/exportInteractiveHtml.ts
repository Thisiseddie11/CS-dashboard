/**
 * Exports the entire dashboard as a single self-contained interactive HTML
 * file. Works against the built (`npm run build`) output.
 *
 * Why it's tricky:
 *   The production main bundle uses Vite's code splitting, so it statically
 *   imports tiny helper chunks (`./chunk-*.js`, `./preload-helper-*.js`) and
 *   dynamic-imports optional ones (`./html2canvas-*.js`, `./jspdf.es.min-*`).
 *   When the HTML is opened directly from `file://`, those relative paths can
 *   never resolve — the main script fails silently and the page stays blank.
 *
 * How it works:
 *   1. Fetch every same-origin JS chunk reachable from the main bundle (crawl
 *      both static `from "./X"` and dynamic `import("./X")` references).
 *   2. Inline each chunk's source into the HTML as a string constant.
 *   3. Ship a tiny bootstrap script that creates `Blob` URLs from those
 *      strings, builds a scoped import map so every chunk's relative imports
 *      resolve to the right Blob URL, and finally injects the main bundle as
 *      a module script pointing to its Blob URL.
 *
 *   The main CSS, favicon, and a snapshot of the current dashboard state
 *   (uploaded CSV rows, filters, granularity, theme, saved layouts, label
 *   toggle) are also inlined into the document.
 */

import type { NormalizedRow, Filters, Granularity, Theme } from '../types';

export interface DashboardSnapshot {
  version: 1;
  generatedAt: string;
  fileName: string | null;
  rows: NormalizedRow[];
  filters: Filters;
  granularity: Granularity;
  theme: Theme;
  showAllLabels: boolean;
  layoutsLocalStorage: Record<string, string>;
}

function serializeRows(rows: NormalizedRow[]): unknown[] {
  return rows.map((r) => ({
    ...r,
    date: r.date ? r.date.toISOString() : null,
    creationTime: r.creationTime ? r.creationTime.toISOString() : null,
  }));
}

export function reviveRows(serialized: unknown[]): NormalizedRow[] {
  return serialized.map((raw) => {
    const r = raw as NormalizedRow & { date: string | null; creationTime: string | null };
    return {
      ...r,
      date: r.date ? new Date(r.date) : null,
      creationTime: r.creationTime ? new Date(r.creationTime) : null,
    } as NormalizedRow;
  });
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function collectLocalStorage(): Record<string, string> {
  const snap: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith('cs-dashboard-')) {
        const v = localStorage.getItem(k);
        if (v != null) snap[k] = v;
      }
    }
  } catch { /* noop */ }
  return snap;
}

/** Finds every `./something.js` specifier used by `code`, static or dynamic. */
function findRelativeImports(code: string): string[] {
  const found = new Set<string>();
  // Match any of "…" / '…' / `…` for relative specifiers starting with `./`.
  const patterns = [
    /(?:from|import)\s*["'`](\.\/[^"'`]+\.js)["'`]/g,
    /import\s*\(\s*["'`](\.\/[^"'`]+\.js)["'`]\s*\)/g,
  ];
  for (const re of patterns) {
    for (const m of code.matchAll(re)) {
      found.add(m[1]);
    }
  }
  return Array.from(found);
}

/** Recursively fetch every JS chunk reachable from `entryUrl`. */
async function crawlChunks(entryUrl: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const queue: string[] = [entryUrl];
  while (queue.length) {
    const url = queue.shift()!;
    if (out.has(url)) continue;
    const code = await fetchText(url);
    if (code == null) continue;
    out.set(url, code);
    for (const rel of findRelativeImports(code)) {
      const resolved = new URL(rel, url).href;
      if (!out.has(resolved)) queue.push(resolved);
    }
  }
  return out;
}

function escapeBackticks(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
}

const DEV_BUILD_MESSAGE =
  'The "Save as interactive HTML" feature only works against a production build ' +
  'because it bundles the compiled JS chunks into a single file.\n\n' +
  'Stop the dev server and run:\n\n' +
  '    npm run build\n    npm run preview\n\n' +
  'Then upload your CSV again on the preview URL and use this button.';

export async function exportDashboardAsHtml(opts: {
  rows: NormalizedRow[];
  filters: Filters;
  granularity: Granularity;
  theme: Theme;
  fileName: string | null;
  showAllLabels: boolean;
}): Promise<void> {
  // Vite replaces this at build time with the literal `true` or `false`.
  if (import.meta.env.DEV) {
    throw new Error(DEV_BUILD_MESSAGE);
  }

  const snapshot: DashboardSnapshot = {
    version: 1,
    generatedAt: new Date().toISOString(),
    fileName: opts.fileName,
    rows: serializeRows(opts.rows) as NormalizedRow[],
    filters: opts.filters,
    granularity: opts.granularity,
    theme: opts.theme,
    showAllLabels: opts.showAllLabels,
    layoutsLocalStorage: collectLocalStorage(),
  };

  const pageHtml = await fetchText(window.location.origin + '/');
  if (!pageHtml) throw new Error('Could not fetch index.html from the current origin.');

  const doc = new DOMParser().parseFromString(pageHtml, 'text/html');

  // Belt-and-braces: if any dev-mode markers are present, abort with guidance
  // (covers someone editing the HTML or using a custom build).
  const allModuleScripts = Array.from(doc.querySelectorAll('script[type="module"][src]')) as HTMLScriptElement[];
  const devMarker = (s: string) => s.includes('/@vite/') || s.includes('/@react-refresh') || s.includes('/src/');
  if (allModuleScripts.some((s) => devMarker(s.getAttribute('src') ?? ''))) {
    throw new Error(DEV_BUILD_MESSAGE);
  }

  // Pick the real main bundle (the one shipped as a static asset).
  const mainScriptEl = allModuleScripts.find((s) => {
    const src = s.getAttribute('src') ?? '';
    return !devMarker(src) && !src.startsWith('http');
  }) ?? null;
  if (!mainScriptEl) throw new Error('No production main bundle found. Did you run `npm run build`?');
  const mainSrc = mainScriptEl.getAttribute('src') ?? '';
  const mainUrl = new URL(mainSrc, window.location.href).href;

  // Crawl every chunk.
  const chunks = await crawlChunks(mainUrl);
  if (chunks.size === 0) throw new Error('Could not fetch the built JavaScript bundle.');

  // Remove PWA bits that would 404 from file://.
  doc.querySelectorAll('link[rel="manifest"]').forEach((n) => n.remove());
  doc.querySelectorAll('script:not([src])').forEach((n) => {
    if ((n.textContent ?? '').includes('serviceWorker')) n.remove();
  });

  // Inline stylesheets.
  const cssLinks = Array.from(doc.querySelectorAll('link[rel="stylesheet"]')) as HTMLLinkElement[];
  for (const link of cssLinks) {
    const href = link.getAttribute('href') ?? '';
    if (!href || href.startsWith('http') || href.startsWith('//')) continue;
    const abs = new URL(href, window.location.href).href;
    const css = await fetchText(abs);
    if (css == null) continue;
    const style = doc.createElement('style');
    style.textContent = css;
    link.replaceWith(style);
  }

  // Inline favicons.
  const iconLinks = Array.from(doc.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')) as HTMLLinkElement[];
  for (const link of iconLinks) {
    const href = link.getAttribute('href') ?? '';
    if (!href || href.startsWith('http') || href.startsWith('data:')) continue;
    try {
      const res = await fetch(new URL(href, window.location.href).href);
      if (!res.ok) { link.remove(); continue; }
      const blob = await res.blob();
      const dataUrl: string = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result as string);
        r.onerror = reject;
        r.readAsDataURL(blob);
      });
      link.setAttribute('href', dataUrl);
    } catch {
      link.remove();
    }
  }

  // Remove the original external main script (we'll bootstrap it from the inlined chunks).
  mainScriptEl.remove();

  // Build the chunks map keyed by **basename** so the bootstrap can stitch them together.
  // e.g. { "chunk-DECur_0Z.js": "...source...", "index-DQzJ8LTo.js": "...", ... }
  const byName: Record<string, string> = {};
  let mainName: string | null = null;
  for (const [url, code] of chunks.entries()) {
    const name = url.substring(url.lastIndexOf('/') + 1);
    byName[name] = code;
    if (url === mainUrl) mainName = name;
  }
  if (!mainName) throw new Error('Main bundle name lookup failed.');

  const head = doc.querySelector('head');
  if (!head) throw new Error('Invalid HTML: no <head>.');

  // Snapshot script — runs before bootstrap so the store can hydrate.
  const snapScript = doc.createElement('script');
  snapScript.textContent =
    '/* Dashboard snapshot */\n' +
    'window.__DASHBOARD_SNAPSHOT__ = ' + JSON.stringify(snapshot) + ';\n' +
    'window.__DASHBOARD_IS_EXPORTED__ = true;';
  head.appendChild(snapScript);

  // Chunk sources — each inlined as a template literal in a module-level object.
  // Using template literals keeps the source readable and avoids most JSON escape quirks.
  const chunkLines: string[] = ['window.__DASHBOARD_CHUNKS__ = {};'];
  for (const [name, code] of Object.entries(byName)) {
    chunkLines.push(`window.__DASHBOARD_CHUNKS__[${JSON.stringify(name)}] = \`${escapeBackticks(code)}\`;`);
  }
  const chunksScript = doc.createElement('script');
  chunksScript.textContent = chunkLines.join('\n');
  head.appendChild(chunksScript);

  // Bootstrap: create blob URLs, scoped import map, then load main.
  const bootstrap = doc.createElement('script');
  bootstrap.textContent = `
(function () {
  var chunks = window.__DASHBOARD_CHUNKS__ || {};
  var names = Object.keys(chunks);
  var blobs = {};
  for (var i = 0; i < names.length; i++) {
    blobs[names[i]] = URL.createObjectURL(new Blob([chunks[names[i]]], { type: 'text/javascript' }));
  }

  var imports = {};
  var scopes = {};
  for (var i = 0; i < names.length; i++) {
    imports['./' + names[i]] = blobs[names[i]];
  }
  for (var i = 0; i < names.length; i++) {
    scopes[blobs[names[i]]] = {};
    for (var j = 0; j < names.length; j++) {
      scopes[blobs[names[i]]]['./' + names[j]] = blobs[names[j]];
    }
  }

  var mapEl = document.createElement('script');
  mapEl.type = 'importmap';
  mapEl.textContent = JSON.stringify({ imports: imports, scopes: scopes });
  document.head.appendChild(mapEl);

  var mainEl = document.createElement('script');
  mainEl.type = 'module';
  mainEl.src = blobs[${JSON.stringify(mainName)}];
  document.body.appendChild(mainEl);
})();
`;
  head.appendChild(bootstrap);

  // Top banner.
  const body = doc.querySelector('body');
  if (body) {
    const banner = doc.createElement('div');
    banner.id = 'exported-banner';
    banner.textContent = `Exported snapshot · ${new Date(snapshot.generatedAt).toLocaleString()}${snapshot.fileName ? ' · ' + snapshot.fileName : ''}`;
    banner.setAttribute(
      'style',
      'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;' +
      'background:rgba(193,241,29,0.9);color:#111;font-family:Inter,system-ui,sans-serif;' +
      'font-size:10px;font-weight:600;letter-spacing:0.04em;padding:4px 12px;' +
      'border-radius:999px;text-transform:uppercase;box-shadow:0 2px 8px rgba(0,0,0,0.2);' +
      'pointer-events:none;',
    );
    body.insertBefore(banner, body.firstChild);
  }

  const finalHtml = '<!doctype html>\n' + doc.documentElement.outerHTML;
  const blob = new Blob([finalHtml], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const stamp = new Date().toISOString().split('T')[0];
  a.download = `cs-ops-dashboard-${stamp}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
