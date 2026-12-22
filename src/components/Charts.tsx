import { useId, useMemo, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface SparklineProps {
  data: number[];
  color?: string;
  height?: number;
  fill?: boolean;
  max?: number;
}

export function Sparkline({ data, color = '#10b981', height = 40, fill = true, max }: SparklineProps) {
  const safeData = data.length >= 2 ? data : data.length === 1 ? [data[0], data[0]] : [0, 0];
  const w = 100;
  const h = height;
  const maxV = max ?? Math.max(...safeData, 1);
  const minV = Math.min(...safeData, 0);
  const range = maxV - minV || 1;
  const pts = safeData.map((v, i) => {
    const x = (i / (safeData.length - 1)) * w;
    const y = h - ((v - minV) / range) * (h - 4) - 2;
    return [x, y] as const;
  });
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  const area = `${line} L${w},${h} L0,${h} Z`;
  const id = `spark-${color.replace('#', '')}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full" style={{ height }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#${id})`} />}
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export type InteractiveSeries = {
  id: string;
  label: string;
  color: string;
  values: (number | null)[];
  unit?: string;
  fill?: boolean;
};

interface InteractiveChartProps {
  labels: string[];
  series: InteractiveSeries[];
  height?: number;
  max?: number;
  min?: number;
  unit?: string;
  emptyText?: string;
}

export function InteractiveChart({
  labels,
  series,
  height = 176,
  max,
  min = 0,
  unit = '',
  emptyText = 'Aucune donnée disponible pour cette période.',
}: InteractiveChartProps) {
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement>(null);

  const totalCount = labels.length;
  const [zoomRange, setZoomRange] = useState<[number, number] | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [dragStart, setDragStart] = useState<number | null>(null);
  const [dragEnd, setDragEnd] = useState<number | null>(null);

  const [startIdx, endIdx] = useMemo(() => {
    if (totalCount <= 1) return [0, Math.max(0, totalCount - 1)];
    if (!zoomRange) return [0, totalCount - 1];
    const s = Math.max(0, Math.min(zoomRange[0], totalCount - 2));
    const e = Math.max(s + 1, Math.min(zoomRange[1], totalCount - 1));
    return [s, e];
  }, [zoomRange, totalCount]);

  const visibleLabels = useMemo(() => labels.slice(startIdx, endIdx + 1), [labels, startIdx, endIdx]);
  const visibleSeries = useMemo(
    () => series.map((s) => ({ ...s, values: s.values.slice(startIdx, endIdx + 1) })),
    [series, startIdx, endIdx]
  );

  const n = visibleLabels.length;

  const { maxV, minV } = useMemo(() => {
    const nums: number[] = [];
    for (const s of visibleSeries) {
      for (const v of s.values) {
        if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
      }
    }
    const rawMax = max ?? (nums.length > 0 ? Math.max(...nums) * 1.15 : 10);
    const computedMax = Math.max(rawMax, min + 1);
    return { maxV: computedMax, minV: min };
  }, [visibleSeries, max, min]);

  const isZoomed = zoomRange !== null;

  function zoomIn() {
    if (totalCount < 4) return;
    const span = endIdx - startIdx;
    if (span <= 3) return;
    const cut = Math.max(1, Math.floor(span * 0.2));
    setZoomRange([startIdx + cut, endIdx - cut]);
  }

  function zoomOut() {
    if (!zoomRange) return;
    const span = endIdx - startIdx;
    const grow = Math.max(2, Math.floor(span * 0.35));
    const nextStart = Math.max(0, startIdx - grow);
    const nextEnd = Math.min(totalCount - 1, endIdx + grow);
    if (nextStart === 0 && nextEnd === totalCount - 1) setZoomRange(null);
    else setZoomRange([nextStart, nextEnd]);
  }

  function resetZoom() {
    setZoomRange(null);
  }

  function idxFromClientX(clientX: number): number {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || n <= 1) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * (n - 1));
  }

  if (n === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-ink-700/50 bg-ink-900/40 text-xs text-ink-400"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  const W = 600;
  const H = 160;
  const padTop = 8;
  const padBottom = 8;
  const plotH = H - padTop - padBottom;
  const range = maxV - minV || 1;

  const getX = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const getY = (v: number) => padTop + plotH - ((Math.max(minV, Math.min(maxV, v)) - minV) / range) * plotH;

  const gridVals = [maxV, minV + range * 0.5, minV];

  const selMin = dragStart != null && dragEnd != null ? Math.min(dragStart, dragEnd) : null;
  const selMax = dragStart != null && dragEnd != null ? Math.max(dragStart, dragEnd) : null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-400">
        <div className="flex flex-wrap items-center gap-3">
          {visibleSeries.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5 text-ink-300">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <span className="mr-1 hidden text-[10px] text-ink-500 sm:inline">Glisser pour zoomer</span>
          <button
            type="button"
            onClick={zoomIn}
            disabled={n <= 3}
            className="rounded-md border border-ink-700/70 bg-ink-900/70 p-1 text-ink-300 transition hover:border-ink-600 hover:text-white disabled:opacity-35"
            title="Zoom avant"
          >
            <ZoomIn size={12} />
          </button>
          <button
            type="button"
            onClick={zoomOut}
            disabled={!isZoomed}
            className="rounded-md border border-ink-700/70 bg-ink-900/70 p-1 text-ink-300 transition hover:border-ink-600 hover:text-white disabled:opacity-35"
            title="Zoom arrière"
          >
            <ZoomOut size={12} />
          </button>
          {isZoomed && (
            <button
              type="button"
              onClick={resetZoom}
              className="inline-flex items-center gap-1 rounded-md border border-brand-500/40 bg-brand-500/10 px-1.5 py-0.5 text-[10px] text-brand-300 hover:bg-brand-500/20"
              title="Réinitialiser le zoom"
            >
              <RotateCcw size={10} /> 100%
            </button>
          )}
        </div>
      </div>

      <div className="relative flex items-stretch gap-2">
        {/* Y-axis ticks */}
        <div
          className="flex w-10 shrink-0 flex-col justify-between py-1 text-right font-mono text-[10px] text-ink-500 select-none"
          style={{ height }}
        >
          {gridVals.map((gv, i) => (
            <span key={i}>
              {gv >= 100 ? gv.toFixed(0) : gv.toFixed(1)}
              {unit}
            </span>
          ))}
        </div>

        {/* Interactive SVG Canvas */}
        <div
          ref={containerRef}
          className="relative flex-1 cursor-crosshair select-none rounded-xl border border-ink-700/50 bg-ink-900/45 overflow-hidden"
          style={{ height }}
          onMouseMove={(e) => {
            const idx = idxFromClientX(e.clientX);
            setHoverIdx(idx);
            if (dragStart !== null) setDragEnd(idx);
          }}
          onMouseLeave={() => {
            setHoverIdx(null);
            setDragStart(null);
            setDragEnd(null);
          }}
          onMouseDown={(e) => {
            if (e.button !== 0 || n < 4) return;
            const idx = idxFromClientX(e.clientX);
            setDragStart(idx);
            setDragEnd(idx);
          }}
          onMouseUp={() => {
            if (dragStart !== null && dragEnd !== null) {
              const lo = Math.min(dragStart, dragEnd);
              const hi = Math.max(dragStart, dragEnd);
              if (hi - lo >= 2) {
                setZoomRange([startIdx + lo, startIdx + hi]);
              }
            }
            setDragStart(null);
            setDragEnd(null);
          }}
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full">
            <defs>
              {visibleSeries.map((s) => (
                <linearGradient key={s.id} id={`ic-${uid}-${s.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>

            {/* Horizontal grid lines */}
            {gridVals.map((gv, i) => {
              const y = getY(gv);
              return (
                <line
                  key={i}
                  x1={0}
                  x2={W}
                  y1={y}
                  y2={y}
                  stroke="#1e293b"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            {/* Brush selection box */}
            {selMin != null && selMax != null && selMax > selMin && (
              <rect
                x={getX(selMin)}
                y={0}
                width={getX(selMax) - getX(selMin)}
                height={H}
                fill="#10b981"
                fillOpacity="0.14"
              />
            )}

            {/* Series paths */}
            {visibleSeries.map((s) => {
              const validPts: Array<{ x: number; y: number; v: number; i: number }> = [];
              s.values.forEach((v, i) => {
                if (typeof v === 'number' && Number.isFinite(v)) {
                  validPts.push({ x: getX(i), y: getY(v), v, i });
                }
              });
              if (validPts.length === 0) return null;

              const lineD = validPts
                .map((p, k) => `${k === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                .join(' ');
              const areaD = `${lineD} L${validPts[validPts.length - 1].x.toFixed(1)},${H} L${validPts[0].x.toFixed(1)},${H} Z`;

              return (
                <g key={s.id}>
                  {s.fill !== false && validPts.length >= 2 && (
                    <path d={areaD} fill={`url(#ic-${uid}-${s.id})`} />
                  )}
                  <path
                    d={lineD}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              );
            })}

            {/* Hover crosshair */}
            {hoverIdx !== null && hoverIdx >= 0 && hoverIdx < n && (
              <line
                x1={getX(hoverIdx)}
                x2={getX(hoverIdx)}
                y1={0}
                y2={H}
                stroke="#94a3b8"
                strokeWidth="1"
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Hover points overlay (crisp non-stretched circles) */}
          {hoverIdx !== null && hoverIdx >= 0 && hoverIdx < n && (
            <>
              {visibleSeries.map((s) => {
                const v = s.values[hoverIdx];
                if (typeof v !== 'number' || !Number.isFinite(v)) return null;
                const leftPct = n <= 1 ? 50 : (hoverIdx / (n - 1)) * 100;
                const topPct = (getY(v) / H) * 100;
                return (
                  <span
                    key={s.id}
                    className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-ink-950"
                    style={{ left: `${leftPct}%`, top: `${topPct}%`, backgroundColor: s.color }}
                  />
                );
              })}

              {/* Floating tooltip */}
              <div
                className="pointer-events-none absolute top-2 z-10 min-w-[140px] rounded-lg border border-ink-700/80 bg-ink-950/95 px-2.5 py-2 text-[11px] shadow-xl backdrop-blur"
                style={{
                  left: hoverIdx > n * 0.62 ? undefined : `${Math.min(72, (hoverIdx / Math.max(1, n - 1)) * 100 + 2)}%`,
                  right: hoverIdx > n * 0.62 ? `${Math.min(72, ((n - 1 - hoverIdx) / Math.max(1, n - 1)) * 100 + 2)}%` : undefined,
                }}
              >
                <p className="mb-1 border-b border-ink-800 pb-1 font-mono text-[10px] text-ink-400">
                  {visibleLabels[hoverIdx]}
                </p>
                <div className="space-y-0.5">
                  {visibleSeries.map((s) => {
                    const v = s.values[hoverIdx];
                    return (
                      <div key={s.id} className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-1.5 text-ink-300">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                          {s.label}
                        </span>
                        <span className="font-mono font-semibold text-white">
                          {typeof v === 'number' && Number.isFinite(v)
                            ? `${v.toFixed(v >= 100 ? 0 : 2)}${s.unit ?? unit}`
                            : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* X-axis ticks */}
      <div className="flex justify-between pl-12 font-mono text-[10px] text-ink-500">
        <span>{visibleLabels[0] ?? ''}</span>
        {n > 2 && <span>{visibleLabels[Math.floor(n / 2)] ?? ''}</span>}
        <span>{visibleLabels[n - 1] ?? ''}</span>
      </div>
    </div>
  );
}

interface RingProps {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
  sublabel?: string;
}

export function Ring({
  value,
  size = 120,
  stroke = 10,
  color = '#10b981',
  label,
  sublabel,
}: RingProps) {
  const safeVal = Number.isFinite(value) ? value : 0;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, safeVal)) / 100) * c;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1c2740" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-xl font-semibold text-white">{label ?? `${Math.round(safeVal)}%`}</span>
        {sublabel && <span className="text-[10px] uppercase tracking-wider text-ink-400">{sublabel}</span>}
      </div>
    </div>
  );
}

interface BarProps {
  value: number;
  className?: string;
  barClassName?: string;
}

export function Bar({ value, className = '', barClassName = 'bg-brand-500' }: BarProps) {
  const safeVal = Number.isFinite(value) ? value : 0;
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-ink-700 ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${barClassName}`}
        style={{ width: `${Math.min(100, Math.max(0, safeVal))}%` }}
      />
    </div>
  );
}
