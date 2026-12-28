import type { ReactNode } from 'react';
import { t } from '../lib/i18n';
import { HUE_BG, usageHue, type Hue } from '../lib/palette';

const clampPct = (value: number) => (Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0);

interface TickMeterProps {
  value: number;
  hue: Hue;
  severity?: boolean;
  className?: string;
  label?: string;
}

export function TickMeter({ value, hue, severity = true, className = 'h-3', label }: TickMeterProps) {
  const v = clampPct(value);
  const fill = HUE_BG[severity ? usageHue(v, hue) : hue];
  const a11y = label
    ? { role: 'meter', 'aria-label': label, 'aria-valuenow': Math.round(v), 'aria-valuemin': 0, 'aria-valuemax': 100 }
    : { 'aria-hidden': true };

  return (
    <div className={`ticks w-full bg-line-strong/75 ${className}`} {...a11y}>
      <div
        className={`h-full transition-[width] duration-500 ease-out ${fill}`}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

export interface MeterPart {
  id: string;
  label: string;
  value: number;
  className: string;
}

export function SplitMeter({
  parts,
  total,
  className = 'h-6',
  label,
}: {
  parts: MeterPart[];
  total: number;
  className?: string;
  label: string;
}) {
  return (
    <div className={`ticks flex w-full bg-line-strong/75 ${className}`} role="img" aria-label={label}>
      {parts.map((p) => (
        <div
          key={p.id}
          title={p.label}
          className={`h-full transition-[width] duration-500 ease-out ${p.className}`}
          style={{ width: `${total > 0 ? clampPct((p.value / total) * 100) : 0}%` }}
        />
      ))}
    </div>
  );
}

export function Swatch({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${className}`} />
      {children}
    </span>
  );
}

export function CoreBars({
  cores,
  className = 'h-40',
}: {
  cores: Array<{ core: string; usage: number; freqGHz?: number | null }>;
  className?: string;
}) {
  const numbered = cores.length <= 24;
  return (
    <div className={`flex items-stretch ${cores.length > 32 ? 'gap-px' : 'gap-1 sm:gap-1.5'} ${className}`}>
      {cores.map((c, i) => {
        const v = clampPct(c.usage);
        const text = t('cpu.core', { i, v: v.toFixed(1), freqGHz: c.freqGHz ? `, ${c.freqGHz.toFixed(2)} GHz` : '' });
        return (
          <div key={c.core} title={text} className="flex min-w-0 max-w-11 flex-1 flex-col gap-1.5">
            <div
              className="ticks-v relative min-h-0 flex-1 bg-line-strong/75"
              role="meter"
              aria-label={text}
              aria-valuenow={Math.round(v)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`absolute inset-x-0 bottom-0 transition-[height] duration-500 ease-out ${HUE_BG[usageHue(v, 'cpu')]}`}
                style={{ height: `${v}%` }}
              />
            </div>
            {numbered && (
              <span className="text-center text-xs text-fg-3" aria-hidden>
                {i}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
