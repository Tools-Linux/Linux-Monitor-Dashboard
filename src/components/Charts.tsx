import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Loader2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { t } from '../lib/i18n';

type Point = readonly [number, number];

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

function curve(points: Point[]): string {
  const n = points.length;
  if (n === 0) return '';
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  if (n === 1) return d;

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1][0] - points[i][0]);
    slope.push(dx[i] === 0 ? 0 : (points[i + 1][1] - points[i][1]) / dx[i]);
  }
  const tangent: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    const [a, b] = [slope[i - 1], slope[i]];
    if (a * b <= 0) tangent.push(0);
    else {
      const [w1, w2] = [2 * dx[i] + dx[i - 1], dx[i] + 2 * dx[i - 1]];
      tangent.push((w1 + w2) / (w1 / a + w2 / b));
    }
  }
  tangent.push(slope[n - 2]);

  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const h = dx[i] / 3;
    d += `C${(x0 + h).toFixed(1)},${(y0 + tangent[i] * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - tangent[i + 1] * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

function niceTicks(min: number, max: number, count: number): number[] {
  const raw = (max - min) / Math.max(1, count);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw * 0.999) ?? raw;
  const ticks: number[] = [];
  for (let v = min; ; v += step) {
    ticks.push(Number(v.toFixed(6)));
    if (v >= max - step * 0.001 || ticks.length > 12) break;
  }
  return ticks;
}

const isNumber = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

const formatValue = (v: number, unit: string) => `${v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)}${unit}`;

interface SparklineProps {
  lines: Array<{ values: number[]; color: string; area?: boolean }>;
  height?: number;
  max?: number;
}

const SPARK_SLOTS = 46;

export function Sparkline({ lines, height = 72, max }: SparklineProps) {
  const uid = useId().replace(/:/g, '');
  const [ref, { width }] = useSize<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const lastUpdate = useRef(0);

  const step = width / (SPARK_SLOTS - 1);
  const newest = lines[0]?.values;

  useLayoutEffect(() => {
    const now = performance.now();
    const elapsed = now - lastUpdate.current;
    lastUpdate.current = now;
    if (!step || elapsed < 250 || elapsed > 5000) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const slide = svgRef.current?.animate(
      [{ transform: `translateX(${step}px)` }, { transform: 'translateX(0)' }],
      { duration: elapsed, easing: 'linear' }
    );
    return () => slide?.cancel();
  }, [newest, step]);

  const top = max ?? Math.max(1, ...lines.flatMap((l) => l.values)) * 1.15;

  return (
    <div ref={ref} className="overflow-hidden" style={{ height }} aria-hidden>
      {width > 0 && (
        <svg ref={svgRef} width={width} height={height} className="block overflow-visible">
          {lines.map((line, k) => {
            if (line.values.length < 2) return null;
            const n = line.values.length;
            const points = line.values.map(
              (v, i): Point => [
                width - (n - 1 - i) * step,
                height - (Math.min(top, Math.max(0, v)) / top) * (height - 4) - 1,
              ]
            );
            const path = curve(points);
            return (
              <g key={k}>
                {line.area !== false && (
                  <>
                    <defs>
                      <linearGradient id={`${uid}-${k}`} x1="0" y1="0" x2="0" y2={height} gradientUnits="userSpaceOnUse">
                        <stop offset="0%" style={{ stopColor: line.color, stopOpacity: 0.5 }} />
                        <stop offset="100%" style={{ stopColor: line.color, stopOpacity: 0.04 }} />
                      </linearGradient>
                    </defs>
                    <path d={`${path}L${width},${height}L${points[0][0].toFixed(1)},${height}Z`} fill={`url(#${uid}-${k})`} />
                  </>
                )}
                <path d={path} fill="none" strokeWidth="2" strokeLinejoin="round" style={{ stroke: line.color }} />
              </g>
            );
          })}
        </svg>
      )}
    </div>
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
  height?: number | 'fill';
  minHeight?: number;
  max?: number;
  min?: number;
  unit?: string;
  emptyText?: string;
  loading?: boolean;
  bleed?: boolean;
}

const PAD_TOP = 14;
const AXIS_HEIGHT = 30;

export function InteractiveChart({
  labels,
  series,
  height: wantedHeight = 260,
  minHeight = 176,
  max,
  min = 0,
  unit = '',
  emptyText = t('charts.noDataAvailableForThis'),
  loading = false,
  bleed = false,
}: InteractiveChartProps) {
  const uid = useId().replace(/:/g, '');
  const [ref, size] = useSize<HTMLDivElement>();
  const fills = wantedHeight === 'fill';
  const width = size.width;
  const height = fills ? size.height : wantedHeight;

  const total = labels.length;
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);

  const [start, end] = useMemo(() => {
    if (total <= 1 || !zoom) return [0, Math.max(0, total - 1)];
    const s = Math.max(0, Math.min(zoom[0], total - 2));
    return [s, Math.max(s + 1, Math.min(zoom[1], total - 1))];
  }, [zoom, total]);

  const shownLabels = useMemo(() => labels.slice(start, end + 1), [labels, start, end]);
  const shown = useMemo(
    () => series.map((s) => ({ ...s, values: s.values.slice(start, end + 1) })),
    [series, start, end]
  );
  const n = shownLabels.length;

  const plotHeight = height - AXIS_HEIGHT;
  const ticks = useMemo(() => {
    const peak = Math.max(0, ...shown.flatMap((s) => s.values.filter(isNumber)));
    return niceTicks(min, Math.max(max ?? peak * 1.1, min + 1), plotHeight > 190 ? 4 : 2);
  }, [shown, max, min, plotHeight]);
  const top = ticks[ticks.length - 1];

  const gutter = bleed ? (width >= 640 ? 28 : 18) : 0;
  const plotWidth = Math.max(1, width - (bleed ? gutter : 8));
  const x = (i: number) => (n <= 1 ? plotWidth : (i / (n - 1)) * plotWidth);
  const y = (v: number) =>
    PAD_TOP + (1 - (Math.max(min, Math.min(top, v)) - min) / (top - min || 1)) * (plotHeight - PAD_TOP);

  const indexAt = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || n <= 1) return 0;
    return Math.round(Math.max(0, Math.min(1, (clientX - rect.left) / plotWidth)) * (n - 1));
  };

  const zoomIn = () => {
    const span = end - start;
    const cut = Math.max(1, Math.floor(span * 0.2));
    if (span > 3) setZoom([start + cut, end - cut]);
  };
  const zoomOut = () => {
    const grow = Math.max(2, Math.floor((end - start) * 0.35));
    const next: [number, number] = [Math.max(0, start - grow), Math.min(total - 1, end + grow)];
    setZoom(next[0] === 0 && next[1] === total - 1 ? null : next);
  };

  const active = hover !== null && hover < n ? hover : null;
  const tickCount = Math.min(n, Math.max(2, Math.min(7, Math.floor(plotWidth / 130))));
  const timeTicks = Array.from({ length: tickCount }, (_, k) => Math.round((k / Math.max(1, tickCount - 1)) * (n - 1)));
  const tooltipOnLeft = active !== null && x(active) > plotWidth * 0.6;

  return (
    <div className={fills ? 'flex min-h-0 flex-1 flex-col' : ''}>
      <div className={`mb-3 flex items-center justify-between gap-4 ${bleed ? 'gutter' : ''}`}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          {shown.map((s) => {
            const last = [...s.values].reverse().find(isNumber);
            return (
              <span key={s.id} className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="h-[3px] w-3.5 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="text-fg-2">{s.label}</span>
                {last !== undefined && (
                  <span className="min-w-12 font-semibold">{formatValue(last, s.unit ?? unit)}</span>
                )}
              </span>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {zoom && (
            <button type="button" onClick={() => setZoom(null)} className="btn btn-ghost btn-sm">
              <RotateCcw size={14} /> {t('charts.showAll')}
            </button>
          )}
          <button
            type="button"
            onClick={zoomIn}
            disabled={n <= 4}
            className="btn btn-ghost btn-icon btn-sm"
            aria-label={t('charts.zoomIn')}
            title={t('charts.zoomInOrDragAcross')}
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            onClick={zoomOut}
            disabled={!zoom}
            className="btn btn-ghost btn-icon btn-sm"
            aria-label={t('charts.zoomOut')}
            title={t('charts.zoomOut')}
          >
            <ZoomOut size={15} />
          </button>
        </div>
      </div>

      <div
        ref={ref}
        className={`relative select-none ${n > 0 ? 'cursor-crosshair' : ''} ${fills ? 'flex-1' : ''}`}
        style={{ height: fills ? undefined : height, minHeight: fills ? minHeight : undefined, touchAction: 'pan-y' }}
        tabIndex={n > 1 ? 0 : undefined}
        role="img"
        aria-label={t('charts.chartUseTheLeftAnd', { series: series.map((s) => s.label).join(', ') })}
        onPointerMove={(e) => {
          const i = indexAt(e.clientX);
          setHover(i);
          if (drag) setDrag({ ...drag, to: i });
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button !== 0 || n < 4) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const i = indexAt(e.clientX);
          setDrag({ from: i, to: i });
        }}
        onPointerUp={() => {
          if (drag && Math.abs(drag.to - drag.from) >= 2) {
            setZoom([start + Math.min(drag.from, drag.to), start + Math.max(drag.from, drag.to)]);
            setHover(null);
          }
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        onPointerLeave={() => setHover(null)}
        onDoubleClick={() => setZoom(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          const from = active ?? n - 1;
          const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: n - 1 }[e.key];
          if (next !== undefined) {
            e.preventDefault();
            setHover(Math.max(0, Math.min(n - 1, next)));
          } else if (e.key === 'Escape') setHover(null);
        }}
      >
        {n === 0 && (
          <div className="absolute inset-0 flex items-center justify-center gap-2.5 px-6 text-center text-fg-2">
            {loading && <Loader2 size={17} className="animate-spin" />}
            {loading ? t('charts.loadingHistory') : emptyText}
          </div>
        )}

        {n > 0 && width > 0 && (
          <svg width={width} height={height} className="absolute inset-0">
            {ticks.map((t) => (
              <line key={t} x1={0} x2={width} y1={y(t)} y2={y(t)} strokeWidth="1" className="stroke-line" />
            ))}

            {timeTicks.map((i, k) => (
              <text
                key={k}
                x={k === 0 ? gutter : x(i)}
                y={height - 8}
                textAnchor={k === 0 ? 'start' : k === timeTicks.length - 1 ? 'end' : 'middle'}
                className="fill-fg-3 text-xs"
              >
                {shownLabels[i]}
              </text>
            ))}

            {drag && drag.to !== drag.from && (
              <rect
                x={x(Math.min(drag.from, drag.to))}
                y={PAD_TOP}
                width={Math.abs(x(drag.to) - x(drag.from))}
                height={plotHeight - PAD_TOP}
                className="fill-fg/10"
              />
            )}

            {shown.map((s) => {
              const runs: Point[][] = [];
              s.values.forEach((v, i) => {
                if (!isNumber(v)) return;
                if (i === 0 || !isNumber(s.values[i - 1])) runs.push([]);
                runs[runs.length - 1].push([x(i), y(v)]);
              });
              const last = runs.length > 0 && isNumber(s.values[n - 1]) ? runs[runs.length - 1].slice(-1)[0] : null;
              return (
                <g key={s.id}>
                  <defs>
                    <linearGradient id={`${uid}-${s.id}`} x1="0" y1={PAD_TOP} x2="0" y2={plotHeight} gradientUnits="userSpaceOnUse">
                      <stop offset="0%" style={{ stopColor: s.color, stopOpacity: 0.34 }} />
                      <stop offset="100%" style={{ stopColor: s.color, stopOpacity: 0.02 }} />
                    </linearGradient>
                  </defs>
                  {runs.map((run, k) => (
                    <g key={k}>
                      {s.fill !== false && run.length > 1 && (
                        <path
                          d={`${curve(run)}L${run[run.length - 1][0].toFixed(1)},${plotHeight}L${run[0][0].toFixed(1)},${plotHeight}Z`}
                          fill={`url(#${uid}-${s.id})`}
                        />
                      )}
                      {run.length > 1 && (
                        <path d={curve(run)} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" style={{ stroke: s.color }} />
                      )}
                      {run.length === 1 && <circle cx={run[0][0]} cy={run[0][1]} r="3" style={{ fill: s.color }} />}
                    </g>
                  ))}
                  {last && <circle cx={last[0]} cy={last[1]} r="4" strokeWidth="2" className="stroke-sheet" style={{ fill: s.color }} />}
                </g>
              );
            })}

            {ticks.slice(1).map((t) => (
              <text
                key={t}
                x={gutter}
                y={y(t) + 14}
                strokeWidth="5"
                strokeLinejoin="round"
                className="fill-fg-2 stroke-sheet/80 text-xs [paint-order:stroke]"
              >
                {t}
                {unit}
              </text>
            ))}

            {active !== null && (
              <>
                <line x1={x(active)} x2={x(active)} y1={PAD_TOP} y2={plotHeight} strokeWidth="1" className="stroke-fg-3" />
                {shown.map((s) => {
                  const v = s.values[active];
                  return isNumber(v) ? (
                    <circle key={s.id} cx={x(active)} cy={y(v)} r="5" strokeWidth="2" className="stroke-sheet" style={{ fill: s.color }} />
                  ) : null;
                })}
              </>
            )}
          </svg>
        )}

        {active !== null && (
          <div
            className="pointer-events-none absolute top-3 z-10 min-w-36 rounded-lg border border-line-strong bg-raised px-3 py-2.5 shadow-pop"
            style={{
              left: x(active),
              transform: tooltipOnLeft ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)',
            }}
          >
            <p className="mb-1.5 whitespace-nowrap text-xs text-fg-2">{shownLabels[active]}</p>
            {shown.map((s) => {
              const v = s.values[active];
              return (
                <p key={s.id} className="flex items-center gap-2 whitespace-nowrap text-sm leading-6">
                  <span className="h-[3px] w-3 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="font-semibold">{isNumber(v) ? formatValue(v, s.unit ?? unit) : '—'}</span>
                  <span className="text-fg-2">{s.label}</span>
                </p>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
