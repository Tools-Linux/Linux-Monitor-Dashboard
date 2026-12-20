import { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';

type SortKey = 'cpu' | 'memMB' | 'pid';
type StateFilter = 'all' | 'R' | 'S' | 'D' | 'Z';

const stateBadge: Record<string, { label: string; cls: string }> = {
  R: { label: 'Actif (R)', cls: 'bg-brand-500/10 text-brand-300 ring-brand-500/30' },
  S: { label: 'Veille (S)', cls: 'bg-ink-700/60 text-ink-300 ring-ink-600' },
  D: { label: 'I/O (D)', cls: 'bg-warn-500/10 text-warn-300 ring-warn-500/30' },
  Z: { label: 'Zombie (Z)', cls: 'bg-err-500/10 text-err-400 ring-err-500/30' },
  T: { label: 'Stoppé (T)', cls: 'bg-ink-700/60 text-ink-400 ring-ink-600' },
};

export function ProcessesPage() {
  const { processes, cpu } = useMonitor();
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('cpu');
  const [sortDesc, setSortDesc] = useState(true);

  const list = processes?.processes ?? [];
  const total = processes?.total ?? cpu?.processes ?? list.length;
  const running = processes?.running ?? list.filter((p) => p.state === 'R').length;
  const totalThreads = cpu?.threads ?? 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list
      .filter((p) => {
        if (stateFilter !== 'all' && p.state !== stateFilter) return false;
        if (q && !`${p.pid} ${p.user} ${p.command}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const diff = a[sortKey] - b[sortKey];
        return sortDesc ? -diff : diff;
      });
  }, [list, query, stateFilter, sortKey, sortDesc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDesc((d) => !d);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  }

  const topCpu = list[0];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Processus total" value={String(total)} />
        <StatCard label="En exécution (R)" value={String(running)} tone="text-brand-300" />
        <StatCard label="Threads actifs" value={String(totalThreads)} tone="text-accent-400" />
        <StatCard
          label="Top CPU"
          value={topCpu ? `${topCpu.cpu.toFixed(1)}%` : '—'}
          sub={topCpu ? `PID ${topCpu.pid} · ${topCpu.user}` : undefined}
          tone="text-warn-400"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'R', 'S', 'D', 'Z'] as StateFilter[]).map((f) => {
          const active = stateFilter === f;
          return (
            <button
              key={f}
              onClick={() => setStateFilter(f)}
              className={`chip ring-1 ring-inset transition ${
                active
                  ? 'bg-ink-700 text-white ring-ink-500'
                  : 'bg-ink-850/50 text-ink-300 ring-ink-700 hover:text-white'
              }`}
            >
              {f === 'all' ? 'Tous' : stateBadge[f]?.label ?? f}
            </button>
          );
        })}

        <div className="ml-auto">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer PID, utilisateur, commande…"
            className="input w-64 py-1.5"
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase tracking-wider text-ink-400">
                <th className="px-4 py-3">
                  <button
                    onClick={() => toggleSort('pid')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    PID <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="px-4 py-3">Utilisateur</th>
                <th className="px-4 py-3">État</th>
                <th className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleSort('cpu')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    CPU % <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleSort('memMB')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Mémoire <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="hidden px-4 py-3 md:table-cell">Démarré</th>
                <th className="px-4 py-3">Commande</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const badge = stateBadge[p.state] ?? {
                  label: p.state,
                  cls: 'bg-ink-700/60 text-ink-300 ring-ink-600',
                };
                return (
                  <tr key={p.pid} className="table-row-hover border-b border-ink-800/60">
                    <td className="px-4 py-2.5 font-mono text-xs text-ink-200">{p.pid}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-300">{p.user}</td>
                    <td className="px-4 py-2.5">
                      <span className={`chip px-2 py-0.5 text-[10px] ring-1 ring-inset ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-brand-300">
                      {p.cpu.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-accent-400">
                      {p.memMB >= 1024
                        ? `${(p.memMB / 1024).toFixed(2)} GB`
                        : `${p.memMB.toFixed(1)} MB`}
                    </td>
                    <td className="hidden px-4 py-2.5 font-mono text-xs text-ink-400 md:table-cell">
                      {p.started}
                    </td>
                    <td
                      className="max-w-md truncate px-4 py-2.5 font-mono text-xs text-ink-100"
                      title={p.command}
                    >
                      {p.command}
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-ink-400">
                    {list.length === 0 ? 'Chargement des processus…' : 'Aucun processus ne correspond.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  tone = 'text-white',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <div className="card card-pad">
      <p className="text-xs uppercase tracking-wider text-ink-400">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-semibold ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-ink-500">{sub}</p>}
    </div>
  );
}
