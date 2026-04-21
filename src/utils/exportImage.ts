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

export async function exportElementAsPng(
  element: HTMLElement,
  filename: string,
  scale = 2,
): Promise<void> {
  const html2canvas = await loadHtml2Canvas();
  const canvas = await html2canvas(element, {
    scale,
    useCORS: true,
    backgroundColor: null,
    logging: false,
    onclone: (clonedDoc) => {
      replaceTextareasWithDivs(clonedDoc);
    },
  });
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.png`;
  a.click();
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

  const canvas = await html2canvas(el, {
    scale: 2,
    useCORS: true,
    backgroundColor: null,
    logging: false,
    onclone: (clonedDoc) => {
      replaceTextareasWithDivs(clonedDoc);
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
}

function dateStamp(): string {
  return new Date().toISOString().split('T')[0];
}
