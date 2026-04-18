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
