import { useState } from 'react';
import { Play, RotateCw, Square } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { controlService } from '../lib/apiService';

const stateMeta = {
  active: {
    label: 'Actif',
    cls: 'bg-brand-500/10 text-brand-300 ring-brand-500/30',
    dot: 'bg-brand-500',
  },
  inactive: {
    label: 'Inactif',
    cls: 'bg-ink-700/60 text-ink-300 ring-ink-600',
    dot: 'bg-ink-400',
  },
  failed: {
    label: 'Échec',
    cls: 'bg-err-500/10 text-err-400 ring-err-500/30',
    dot: 'bg-err-500',
  },
} as const;

type Filter = 'all' | 'active' | 'inactive' | 'failed';

function describeState(state: string) {
  return (
    stateMeta[state as keyof typeof stateMeta] ?? {
      label: state,
      cls: 'bg-ink-700/60 text-ink-300 ring-ink-600',
      dot: 'bg-ink-500',
    }
  );
}

export function ServicesPage() {
  const { services, refreshNow } = useMonitor();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [busyUnit, setBusyUnit] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const list = services?.list ?? [];
  const total = services?.total ?? list.length;
  const active = services?.active ?? list.filter((s) => s.state === 'active').length;
  const inactive = services?.inactive ?? list.filter((s) => s.state === 'inactive').length;
  const failed = services?.failed ?? list.filter((s) => s.state === 'failed').length;
  const canControl = Boolean(services?.canControl);

  const filtered = list.filter((service) => {
    if (filter !== 'all' && service.state !== filter) return false;
    if (
      query &&
      !`${service.name} ${service.description ?? ''}`.toLowerCase().includes(query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const counts: Record<Filter, number> = {
    all: total,
    active,
    inactive,
    failed,
  };

  async function handleAction(name: string, action: 'start' | 'stop' | 'restart') {
    setBusyUnit(`${name}:${action}`);
    setFeedback(null);
    try {
      const res = await controlService(name, action);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) await refreshNow();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Erreur réseau' });
    } finally {
      setBusyUnit(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'active', 'inactive', 'failed'] as Filter[]).map((f) => {
          const isActive = filter === f;
          const meta = f === 'all' ? null : stateMeta[f];

          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`chip ring-1 ring-inset transition ${
                isActive
                  ? 'bg-ink-700 text-white ring-ink-500'
                  : 'bg-ink-850/50 text-ink-300 ring-ink-700 hover:text-white'
              }`}
            >
              {meta && <span className={`dot ${meta.dot}`} />}
              {f === 'all' ? 'Tous' : meta!.label}
              <span className="ml-1 rounded-full bg-ink-900/80 px-1.5 text-[10px] text-ink-400">
                {counts[f]}
              </span>
            </button>
          );
        })}

        {services?.source && (
          <span className="chip bg-ink-850/70 text-[11px] text-ink-400 ring-1 ring-inset ring-ink-700">
            Source : {services.source}
          </span>
        )}

        <div className="relative ml-auto">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer un service…"
            className="input w-56 py-1.5"
          />
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.ok
              ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
              : 'border-err-500/30 bg-err-500/10 text-err-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="Total" value={total} />
        <MetricCard label="Actifs" value={active} tone="text-brand-300" />
        <MetricCard label="Inactifs" value={inactive} tone="text-ink-300" />
        <MetricCard label="Échoués" value={failed} tone="text-err-400" />
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase tracking-wider text-ink-400">
                <th className="px-4 py-3 font-medium">Service</th>
                <th className="px-4 py-3 font-medium">État</th>
                <th className="px-4 py-3 font-medium">Sous-état</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Description</th>
                {canControl && <th className="px-4 py-3 text-right font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((service, index) => {
                const meta = describeState(service.state);

                return (
                  <tr
                    key={`${service.name}-${index}`}
                    className="table-row-hover border-b border-ink-800/60"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`dot shrink-0 ${meta.dot}`} />
                        <p className="font-mono text-xs font-medium text-ink-100">{service.name}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`chip ring-1 ring-inset ${meta.cls}`}>{meta.label}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-300">
                      {service.sub || '—'}
                    </td>
                    <td className="hidden max-w-md truncate px-4 py-3 text-xs text-ink-400 md:table-cell">
                      {service.description || '—'}
                    </td>
                    {canControl && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            disabled={busyUnit !== null}
                            onClick={() => void handleAction(service.name, 'start')}
                            className="rounded-lg p-1.5 text-brand-300 hover:bg-ink-700/60 disabled:opacity-40"
                            title="Démarrer"
                          >
                            <Play size={14} />
                          </button>
                          <button
                            disabled={busyUnit !== null}
                            onClick={() => void handleAction(service.name, 'restart')}
                            className="rounded-lg p-1.5 text-accent-400 hover:bg-ink-700/60 disabled:opacity-40"
                            title="Redémarrer"
                          >
                            <RotateCw size={14} />
                          </button>
                          <button
                            disabled={busyUnit !== null}
                            onClick={() => void handleAction(service.name, 'stop')}
                            className="rounded-lg p-1.5 text-err-400 hover:bg-ink-700/60 disabled:opacity-40"
                            title="Arrêter"
                          >
                            <Square size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-ink-400">
            {list.length === 0 ? 'Chargement des services…' : 'Aucun service ne correspond.'}
          </p>
        )}
      </div>
    </div>
  );
}

function MetricCard({ label, value, tone = 'text-white' }: { label: string; value: number; tone?: string }) {
  return (
    <div className="card card-pad">
      <p className="text-xs uppercase tracking-wider text-ink-400">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}
