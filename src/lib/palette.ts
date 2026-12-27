import { usageLevel, type Level } from './format';

export type Hue = 'cpu' | 'mem' | 'disk' | 'net' | 'alt' | Level;

export const hue = (name: Hue): string => `rgb(var(--${name}))`;

/** Classes écrites en entier : Tailwind ne garde que celles qu'il trouve telles quelles. */
export const HUE_BG: Record<Hue, string> = {
  cpu: 'bg-cpu',
  mem: 'bg-mem',
  disk: 'bg-disk',
  net: 'bg-net',
  alt: 'bg-alt',
  ok: 'bg-ok',
  warn: 'bg-warn',
  crit: 'bg-crit',
};

export const LEVEL_INK: Record<Level, string> = { ok: '', warn: 'text-warn-ink', crit: 'text-crit-ink' };

export function usageHue(percent: number, resource: Hue): Hue {
  const level = usageLevel(percent);
  return level === 'ok' ? resource : level;
}
