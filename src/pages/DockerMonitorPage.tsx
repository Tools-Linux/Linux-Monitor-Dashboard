import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Loader2,
  Play,
  RefreshCw,
  RotateCw,
  ScrollText,
  Square,
  X,
} from 'lucide-react';
import {
  controlDockerContainer,
  getDockerContainerLogs,
  getDockerMonitorDetails,
  type DockerContainerInfo,
  type DockerMonitorDetails,
} from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';
import type { Route } from '../lib/router';

interface DockerMonitorPageProps {
  navigate: (r: Route) => void;
}

export function DockerMonitorPage({ navigate }: DockerMonitorPageProps) {
  const { activeNodeId } = useMonitor();
  const [data, setData] = useState<DockerMonitorDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'running' | 'stopped'>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Logs modal
  const [logsTarget, setLogsTarget] = useState<DockerContainerInfo | null>(null);
  const [logsContent, setLogsContent] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      const res = await getDockerMonitorDetails(force);
      setData(res);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors du chargement de Docker.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void load(false);
    const id = window.setInterval(() => void load(false), 6000);
    return () => window.clearInterval(id);
  }, [load, activeNodeId]);

  async function handleAction(c: DockerContainerInfo, action: 'start' | 'stop' | 'restart') {
    setBusyId(`${c.id}-${action}`);
    setFeedback(null);
    try {
      const res = await controlDockerContainer(c.id, action);
      setFeedback({ ok: res.ok, text: res.message });
      await load(false);
    } finally {
      setBusyId(null);
    }
  }

  async function openLogs(c: DockerContainerInfo) {
    setLogsTarget(c);
    setLogsContent('');
    setLoadingLogs(true);
    try {
      const res = await getDockerContainerLogs(c.id, 150);
      setLogsContent(res.logs || res.message || 'Aucun log disponible.');
    } finally {
      setLoadingLogs(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-xs text-ink-400">
        <Loader2 size={16} className="animate-spin text-brand-300" />
        Chargement du module Linux-Monitor Docker…
      </div>
    );
  }

  if (data && !data.summary.installed) {
    return (
      <div className="card p-8 text-center">
        <Box size={32} className="mx-auto text-ink-500" />
        <h2 className="mt-3 text-base font-semibold text-white">Module Docker non installé</h2>
        <p className="mt-1 text-xs text-ink-400">
          Installez le module Linux-Monitor Docker depuis l&apos;onglet Modules pour superviser vos conteneurs.
        </p>
        <button type="button" onClick={() => navigate('modules')} className="btn btn-primary mt-4 text-xs">
          Ouvrir les Modules
        </button>
      </div>
    );
  }

  const containers = (data?.containers ?? []).filter((c) => {
    const isRunning = c.state.toLowerCase() === 'running';
    if (filter === 'running' && !isRunning) return false;
    if (filter === 'stopped' && isRunning) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.image.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Conteneurs</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white">{data?.total ?? 0}</p>
        </div>
        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">En cours</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-brand-300">{data?.running ?? 0}</p>
        </div>
        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Arrêtés</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink-300">{data?.stopped ?? 0}</p>
        </div>
        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Docker Engine</p>
          <p className="mt-1 truncate font-mono text-lg font-semibold text-accent-400">
            {data?.dockerVersion ? `v${data.dockerVersion}` : 'Inactif'}
          </p>
        </div>
      </div>

      {data && !data.dockerAvailable && (
        <div className="flex items-start gap-3 rounded-xl border border-warn-500/35 bg-warn-500/10 px-4 py-3 text-xs text-warn-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn-400" />
          <div>
            <p className="font-semibold text-white">Docker indisponible sur ce serveur</p>
            <p className="mt-0.5 text-ink-200">{data.dockerError}</p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
            feedback.ok
              ? 'border-brand-500/35 bg-brand-500/10 text-brand-200'
              : 'border-err-500/35 bg-err-500/10 text-err-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-ink-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Tous (${data?.total ?? 0})` },
              { id: 'running', label: `En cours (${data?.running ?? 0})` },
              { id: 'stopped', label: `Arrêtés (${data?.stopped ?? 0})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filter === f.id
                  ? 'bg-brand-500/15 text-brand-300 ring-1 ring-inset ring-brand-500/40'
                  : 'bg-ink-900 text-ink-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer par nom ou image…"
            className="input w-56 py-1.5 text-xs"
          />
          <button type="button" onClick={() => void load(true)} className="btn btn-ghost text-xs">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Container list */}
      <div className="card overflow-hidden">
        {containers.length === 0 ? (
          <p className="py-10 text-center text-xs text-ink-400">
            Aucun conteneur Docker correspondant.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-ink-800 bg-ink-950/50 text-[11px] uppercase text-ink-400">
                <tr>
                  <th className="px-4 py-3">Conteneur</th>
                  <th className="px-4 py-3">État</th>
                  <th className="px-4 py-3">CPU / RAM</th>
                  <th className="px-4 py-3">Ports</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-800/70">
                {containers.map((c) => {
                  const running = c.state.toLowerCase() === 'running';
                  return (
                    <tr key={c.id} className="hover:bg-ink-900/50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{c.name}</p>
                        <p className="font-mono text-[11px] text-ink-400">
                          {c.image} · <span className="text-ink-500">{c.id}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            running
                              ? 'bg-brand-500/15 text-brand-300'
                              : 'bg-ink-800 text-ink-400'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${running ? 'bg-brand-400' : 'bg-ink-500'}`} />
                          {c.state}
                        </span>
                        <p className="mt-0.5 text-[10px] text-ink-500">{c.status}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {running ? (
                          <>
                            <p className="text-brand-300">CPU {c.cpuPerc}</p>
                            <p className="text-ink-400">{c.memUsage}</p>
                          </>
                        ) : (
                          <span className="text-ink-500">—</span>
                        )}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 font-mono text-[11px] text-ink-400" title={c.ports}>
                        {c.ports || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {!running ? (
                            <button
                              type="button"
                              disabled={busyId !== null}
                              onClick={() => void handleAction(c, 'start')}
                              className="rounded-lg p-1.5 text-brand-300 hover:bg-brand-500/15"
                              title="Démarrer"
                            >
                              {busyId === `${c.id}-start` ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() => void handleAction(c, 'restart')}
                                className="rounded-lg p-1.5 text-warn-300 hover:bg-warn-500/15"
                                title="Redémarrer"
                              >
                                {busyId === `${c.id}-restart` ? <Loader2 size={14} className="animate-spin" /> : <RotateCw size={14} />}
                              </button>
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() => void handleAction(c, 'stop')}
                                className="rounded-lg p-1.5 text-err-300 hover:bg-err-500/15"
                                title="Arrêter"
                              >
                                {busyId === `${c.id}-stop` ? <Loader2 size={14} className="animate-spin" /> : <Square size={14} />}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => void openLogs(c)}
                            className="rounded-lg p-1.5 text-ink-300 hover:bg-ink-800 hover:text-white"
                            title="Voir les logs (150 dernières lignes)"
                          >
                            <ScrollText size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Logs Modal */}
      {logsTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="card flex max-h-[82vh] w-full max-w-4xl flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-800 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-white">Logs — {logsTarget.name}</h3>
                <p className="font-mono text-[11px] text-ink-400">{logsTarget.image} · {logsTarget.id}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void openLogs(logsTarget)}
                  className="btn btn-ghost py-1 text-xs"
                >
                  <RefreshCw size={13} className={loadingLogs ? 'animate-spin' : ''} /> Actualiser
                </button>
                <button type="button" onClick={() => setLogsTarget(null)} className="text-ink-400 hover:text-white">
                  <X size={18} />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto bg-ink-950 p-4 font-mono text-[11px] leading-relaxed text-ink-200">
              {loadingLogs ? 'Chargement des logs Docker…' : logsContent}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
