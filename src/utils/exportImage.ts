/**
 * html2canvas-pro and jspdf are heavy and only needed when the user actually
 * clicks an export button. They are dynamically imported below so they get
 * code-split into their own chunks instead of bloating the main bundle — and,
 * crucially, so the main bundle can boot without them (required for the
 * self-contained HTML export to work from `file://`).
 */

async function loadHtml2Canvas() {
  const mod = await import('html2canvas-pro');
  return mod.default;
}

async function loadJsPdf() {
  const mod = await import('jspdf');
  return mod.jsPDF;
}

/**
 * html2canvas does not reliably render `<textarea>` content — in particular,
 * newlines and wrapped lines are collapsed so long notes appear on a single
 * line, with a large part truncated. To work around that we walk the cloned
 * DOM right before rasterising and swap every textarea for a styled `<div>`
 * that inherits the same look but uses `white-space: pre-wrap`, so every
 * newline and soft-wrap is preserved in the PNG.
 */
function replaceTextareasWithDivs(clonedDoc: Document) {
  const textareas = Array.from(clonedDoc.querySelectorAll('textarea'));
  for (const ta of textareas) {
    const value = ta.value ?? '';
    const cs = clonedDoc.defaultView?.getComputedStyle(ta);
    const div = clonedDoc.createElement('div');
    div.textContent = value;
    // Copy the textarea's visual styling so the replacement looks identical.
    if (cs) {
      const propsToCopy = [
        'font', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle',
        'lineHeight', 'letterSpacing', 'color', 'backgroundColor',
        'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
        'border', 'borderRadius', 'boxSizing', 'textAlign',
        'width', 'minHeight',
      ] as const;
      for (const p of propsToCopy) {
        const v = cs.getPropertyValue(p as string);
        if (v) div.style.setProperty(p as string, v);
      }
    }
    div.style.whiteSpace = 'pre-wrap';
    div.style.wordBreak = 'break-word';
    div.style.overflow = 'visible';
    // Reserve at least one line so empty notes keep the same footprint.
    if (!value) div.textContent = '\u00A0';
    ta.replaceWith(div);
  }
}

/**
 * Cards in this app use `overflow-hidden` + `h-full` so they tile cleanly in
 * the responsive grid, and the fullscreen modal wraps its body in an
 * `overflow-auto` flex child. That is correct for the live UI but crops
 * screenshots: html2canvas only paints what is inside the target's box, so
 * any content a parent was scroll-hiding is lost.
 *
 * We only mutate the clone (never the live DOM). The fix is deliberately
 * conservative:
 *   - The target gets `height: auto` + `overflow: visible` so it grows to its
 *     intrinsic content height instead of staying locked to `h-full`.
 *   - Ancestors get `overflow: visible` + `maxHeight: none` only, so they stop
 *     clipping / scrolling — we don't touch their heights, which would
 *     collapse flex chains and fixed modal shells.
 *   - Descendants are left alone: their internal overflow / max-height is a
 *     design choice (e.g. the 72 px agent pill scroller) and must appear in
 *     the screenshot exactly like the user sees it on screen.
 */
const EXPORT_TARGET_ATTR = 'data-export-target';

function unclipForCapture(clonedDoc: Document, marker: string) {
  const target = clonedDoc.querySelector<HTMLElement>(
    `[${EXPORT_TARGET_ATTR}="${marker}"]`,
  );
  if (!target) return;

  // Ancestors: stop clipping only. Do NOT rewrite their height — a
  // `height: auto` on a fixed modal shell would collapse the whole chain.
  let walker: HTMLElement | null = target.parentElement;
  while (walker && walker !== clonedDoc.body) {
    walker.style.overflow = 'visible';
    walker.style.overflowX = 'visible';
    walker.style.overflowY = 'visible';
    walker.style.maxHeight = 'none';
    walker = walker.parentElement;
  }

  // Target: let it grow to its intrinsic content height + no clipping.
  target.style.overflow = 'visible';
  target.style.overflowX = 'visible';
  target.style.overflowY = 'visible';
  target.style.maxHeight = 'none';
  target.style.height = 'auto';
}

/**
 * html2canvas defaults windowWidth/Height to the live viewport, which crops
 * anything below the fold on page-wide exports. We inflate the virtual window
 * to the full document (or the element, if larger) so the cloned layout has
 * room to paint everything.
 */
function measureVirtualWindow(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const elW = Math.max(element.scrollWidth, element.offsetWidth, Math.ceil(rect.width));
  const elH = Math.max(element.scrollHeight, element.offsetHeight, Math.ceil(rect.height));
  const docW = Math.max(
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
    elW,
  );
  const docH = Math.max(
    document.documentElement.scrollHeight,
    document.documentElement.clientHeight,
    elH,
  );
  return { windowWidth: Math.max(1, docW), windowHeight: Math.max(1, docH) };
}

export async function exportElementAsPng(
  element: HTMLElement,
  filename: string,
  scale = 2,
): Promise<void> {
  const html2canvas = await loadHtml2Canvas();
  const marker = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  element.setAttribute(EXPORT_TARGET_ATTR, marker);

  const { windowWidth, windowHeight } = measureVirtualWindow(element);

  try {
    // No `width` / `height` here on purpose — after `unclipForCapture` sets
    // the cloned target to `height: auto` / overflow visible, the element's
    // natural rendered size already equals its full content, and
    // html2canvas will size the output canvas to match it automatically.
    const canvas = await html2canvas(element, {
      scale,
      useCORS: true,
      backgroundColor: null,
      logging: false,
      windowWidth,
      windowHeight,
      onclone: (clonedDoc) => {
        replaceTextareasWithDivs(clonedDoc);
        unclipForCapture(clonedDoc, marker);
      },
    });
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.png`;
    a.click();
  } finally {
    element.removeAttribute(EXPORT_TARGET_ATTR);
  }
}

export async function exportPageAsPng(scale = 2): Promise<void> {
  const el = document.getElementById('dashboard-content');
  if (!el) return;
  await exportElementAsPng(el, `cs-ops-dashboard-${dateStamp()}`, scale);
}

export async function exportPageAsPdf(): Promise<void> {
  const el = document.getElementById('dashboard-content');
  if (!el) return;

  const html2canvas = await loadHtml2Canvas();
  const jsPDF = await loadJsPdf();

  const marker = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  el.setAttribute(EXPORT_TARGET_ATTR, marker);
  const { windowWidth, windowHeight } = measureVirtualWindow(el);

  try {
    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: null,
      logging: false,
      windowWidth,
      windowHeight,
      onclone: (clonedDoc) => {
        replaceTextareasWithDivs(clonedDoc);
        unclipForCapture(clonedDoc, marker);
      },
    });

    const imgData = canvas.toDataURL('image/png');
    const imgW = canvas.width;
    const imgH = canvas.height;

    const landscape = imgW > imgH;
    const pdf = new jsPDF({
      orientation: landscape ? 'landscape' : 'portrait',
      unit: 'px',
      format: [imgW, imgH],
    });

    pdf.addImage(imgData, 'PNG', 0, 0, imgW, imgH);
    pdf.save(`cs-ops-dashboard-${dateStamp()}.pdf`);
  } finally {
    el.removeAttribute(EXPORT_TARGET_ATTR);
  }
}

function dateStamp(): string {
  return new Date().toISOString().split('T')[0];
}
