import { Bar } from './Charts';
import { pct, usageTone } from '../lib/format';

interface StatTileProps {
  label: string;
  value: string;
  sub?: string;
  used?: number;
  total?: number;
  unit?: string;
  icon?: React.ReactNode;
  accent?: string;
}

export function StatTile({
  label,
  value,
  sub,
  used,
  total,
  unit = 'GB',
  icon,
  accent = 'bg-brand-500',
}: StatTileProps) {
  const p = used != null && total != null && total > 0 ? pct(used, total) : null;
  const tone = p != null ? usageTone(p) : null;
  return (
    <div className="stat-tile">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-400">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-white">{value}</p>
          {sub && <p className="mt-0.5 truncate text-xs text-ink-300">{sub}</p>}
        </div>
        {icon && (
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-800 text-ink-200 ring-1 ring-inset ring-ink-700">
            {icon}
          </div>
        )}
      </div>
      {p != null && tone && (
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-ink-300">{p.toFixed(0)}% utilisé</span>
            <span className={`font-mono ${tone.text}`}>
              {used!.toFixed(1)} / {total!.toFixed(1)} {unit}
            </span>
          </div>
          <Bar value={p} barClassName={tone.bar} />
        </div>
      )}
      <div className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full ${accent} opacity-[0.06] blur-2xl`} />
    </div>
  );
}
