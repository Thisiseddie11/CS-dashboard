interface Props {
  values: (number | null)[];
  width?: number;
  height?: number;
  color?: string;
  fill?: boolean;
  highlightLast?: boolean;
  title?: string;
  /** Render a small numeric label at each point. */
  showLabels?: boolean;
  /** Format a single value into the label string. */
  formatValue?: (v: number) => string;
  /** Max number of labels to show (others are skipped with a stride). */
  maxLabels?: number;
  /** If true, the SVG stretches horizontally to fill its parent (viewBox preserved). */
  stretch?: boolean;
}

const LABEL_BAND_HEIGHT = 12;

export default function Sparkline({
  values,
  width = 72,
  height = 24,
  color = 'var(--color-lime)',
  fill = true,
  highlightLast = true,
  title,
  showLabels = false,
  formatValue,
  maxLabels = 8,
  stretch = false,
}: Props) {
  const clean = values.filter((v): v is number => v != null && !isNaN(v));
  if (clean.length < 2) {
    return (
      <span
        className="inline-block text-[10px] text-themed-muted"
        style={{ width, height, lineHeight: `${height}px` }}
        title={title}
      >
        —
      </span>
    );
  }

  const pad = 2;
  const labelBand = showLabels ? LABEL_BAND_HEIGHT : 0;
  const w = width - pad * 2;
  const chartTop = pad + labelBand;
  const chartBottom = height - pad;
  const h = chartBottom - chartTop;

  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const range = max - min || 1;

  const step = clean.length > 1 ? w / (clean.length - 1) : w;

  const points = clean.map((v, i) => {
    const x = pad + i * step;
    const y = chartTop + h - ((v - min) / range) * h;
    return { x, y, v, i } as const;
  });

  const linePath = points
    .map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    fill
      ? `${linePath} L${(pad + w).toFixed(1)} ${chartBottom.toFixed(1)} L${pad.toFixed(1)} ${chartBottom.toFixed(1)} Z`
      : '';

  const last = points[points.length - 1];

  // Stride so we never render more than maxLabels labels; always keep first + last.
  const stride = Math.max(1, Math.ceil(points.length / maxLabels));
  const labelPoints = showLabels
    ? points.filter((_, i) => i === 0 || i === points.length - 1 || i % stride === 0)
    : [];

  const fmt = formatValue ?? ((v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1)));

  return (
    <svg
      width={stretch ? '100%' : width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'}
      className={`${stretch ? 'block w-full' : 'shrink-0'} overflow-visible`}
      aria-hidden="true"
    >
      {title && <title>{title}</title>}
      {fill && <path d={areaPath} fill={color} opacity={0.12} />}
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {highlightLast && <circle cx={last.x} cy={last.y} r={2} fill={color} />}
      {showLabels &&
        labelPoints.map((p) => {
          const isLast = p.i === points.length - 1;
          const isFirst = p.i === 0;
          // Anchor first/last to the edges so they don't get clipped.
          const anchor = isFirst ? 'start' : isLast ? 'end' : 'middle';
          return (
            <text
              key={p.i}
              x={p.x}
              y={chartTop - 3}
              fontSize={9}
              fontWeight={600}
              textAnchor={anchor}
              fill={isLast ? color : 'var(--text-muted)'}
              style={{ pointerEvents: 'none' }}
            >
              {fmt(p.v)}
            </text>
          );
        })}
    </svg>
  );
}
