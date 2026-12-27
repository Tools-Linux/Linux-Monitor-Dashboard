import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Clock3,
  Gauge,
  Loader2,
  Play,
  RefreshCw,
  X,
} from 'lucide-react';
import { InteractiveChart } from '../components/Charts';
import {
  getSpeedtestDetails,
  runSpeedtestNow,
  updateSpeedtestConfig,
  type SpeedtestDetails,
} from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';
import type { Route } from '../lib/router';

interface SpeedtestPageProps {
  navigate: (r: Route) => void;
}

export function SpeedtestPage({ navigate }: SpeedtestPageProps) {
  const { activeNodeId } = useMonitor();
  const [data, setData] = useState<SpeedtestDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingCfg, setSavingCfg] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async (force = false) => {
    try {
      const res = await getSpeedtestDetails(force);
      setData(res);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors du chargement de Speedtest.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void load(false);
  }, [load, activeNodeId]);

  // Poll every 2.5s while a speedtest is actively running
  useEffect(() => {
    if (!data?.testRunning) return;
    const id = window.setInterval(() => void load(false), 2500);
    return () => window.clearInterval(id);
  }, [data?.testRunning, load]);

  async function handleRun() {
    setFeedback(null);
    const res = await runSpeedtestNow();
    setFeedback({ ok: res.ok, text: res.message });
    await load(false);
  }

  async function handleConfig(scheduleEnabled: boolean, intervalHours: number) {
    setSavingCfg(true);
    setFeedback(null);
    try {
      const res = await updateSpeedtestConfig({ scheduleEnabled, intervalHours });
      setFeedback({ ok: res.ok, text: res.message });
      await load(false);
    } finally {
      setSavingCfg(false);
    }
  }

  const chartData = useMemo(() => {
    const hist = (data?.history ?? []).slice(-30);
    const maxVal = Math.max(10, ...hist.flatMap((h) => [h.downloadMbps, h.uploadMbps])) * 1.15;
    return {
      labels: hist.map((h) =>
        new Date(h.timestamp).toLocaleString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      ),
      series: [
        { id: 'dl', label: 'Download', color: '#34d399', values: hist.map((h) => h.downloadMbps) },
        { id: 'ul', label: 'Upload', color: '#38bdf8', values: hist.map((h) => h.uploadMbps) },
      ],
      max: Number(maxVal.toFixed(1)),
    };
  }, [data?.history]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-xs text-ink-400">
        <Loader2 size={16} className="animate-spin text-brand-300" />
        Chargement de Linux-Monitor Speedtest…
      </div>
    );
  }

  if (data && !data.summary.installed) {
    return (
      <div className="card p-8 text-center">
        <Gauge size={32} className="mx-auto text-ink-500" />
        <h2 className="mt-3 text-base font-semibold text-white">Module Speedtest non installé</h2>
        <p className="mt-1 text-xs text-ink-400">
          Installez Linux-Monitor Speedtest depuis l&apos;onglet Modules pour mesurer votre bande passante.
        </p>
        <button type="button" onClick={() => navigate('modules')} className="btn btn-primary mt-4 text-xs">
          Ouvrir les Modules
        </button>
      </div>
    );
  }

  const latest = data?.latest;

  return (
    <div className="space-y-5">
      {/* Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-ink-400">
            Mesure Download / Upload / Ping / Jitter via Cloudflare Edge (sans dépendance CLI externe).
          </p>
          {latest && (
            <p className="mt-1 font-mono text-[11px] text-ink-500">
              Dernier test : {new Date(latest.timestamp).toLocaleString('fr-FR')} ({latest.trigger === 'scheduled' ? 'planifié' : 'manuel'})
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void load(true)} className="btn btn-ghost text-xs">
            <RefreshCw size={14} />
          </button>
          <button
            type="button"
            disabled={Boolean(data?.testRunning)}
            onClick={() => void handleRun()}
            className="btn btn-primary text-xs disabled:opacity-50"
          >
            {data?.testRunning ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
            {data?.testRunning ? 'Test en cours (~12s)…' : 'Lancer un test maintenant'}
          </button>
        </div>
      </div>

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

      {data?.lastError && (
        <div className="rounded-xl border border-err-500/35 bg-err-500/10 px-4 py-3 text-xs text-err-300">
          Dernière erreur Speedtest : {data.lastError}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card card-pad">
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-400">
            <ArrowDown size={13} className="text-brand-300" /> Download
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-brand-300">
            {latest ? `${latest.downloadMbps.toFixed(1)} Mbps` : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-ink-500">
            Moy. {data?.avgDownloadMbps.toFixed(1) ?? 0} Mbps
          </p>
        </div>

        <div className="card card-pad">
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-400">
            <ArrowUp size={13} className="text-accent-400" /> Upload
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-accent-400">
            {latest ? `${latest.uploadMbps.toFixed(1)} Mbps` : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-ink-500">
            Moy. {data?.avgUploadMbps.toFixed(1) ?? 0} Mbps
          </p>
        </div>

        <div className="card card-pad">
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-400">
            <Activity size={13} className="text-warn-300" /> Ping moyen
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-white">
            {latest ? `${latest.pingMs.toFixed(1)} ms` : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-ink-500">
            Moy. {data?.avgPingMs.toFixed(1) ?? 0} ms
          </p>
        </div>

        <div className="card card-pad">
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-400">
            <Gauge size={13} className="text-ink-300" /> Jitter
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-white">
            {latest ? `${latest.jitterMs.toFixed(1)} ms` : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-ink-500">
            {data?.history.length ?? 0} mesure(s) enregistrée(s)
          </p>
        </div>
      </div>

      {/* History Chart */}
      <section className="card card-pad space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Évolution Download / Upload</h2>
            <p className="text-xs text-ink-400">30 dernières mesures (survol interactif)</p>
          </div>
          <div className="flex gap-3 font-mono text-xs">
            <span className="text-brand-300">● Download</span>
            <span className="text-accent-400">● Upload</span>
          </div>
        </div>
        {chartData.labels.length > 0 ? (
          <InteractiveChart
            labels={chartData.labels}
            series={chartData.series}
            max={chartData.max}
            unit=" Mbps"
            height={200}
          />
        ) : (
          <p className="py-10 text-center text-xs text-ink-400">
            Lancez votre premier test pour afficher la courbe d&apos;historique.
          </p>
        )}
      </section>

      {/* Schedule Config */}
      <section className="card card-pad flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/10 text-brand-300 ring-1 ring-brand-500/30">
            <Clock3 size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Planification automatique</h3>
            <p className="text-xs text-ink-400">
              Exécute automatiquement un test de débit à intervalle régulier pour surveiller la stabilité de votre hébergeur.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-200">
            <input
              type="checkbox"
              disabled={savingCfg}
              checked={Boolean(data?.config.scheduleEnabled)}
              onChange={(e) => void handleConfig(e.target.checked, data?.config.intervalHours ?? 24)}
              className="h-4 w-4 accent-brand-500"
            />
            Activer
          </label>

          <select
            disabled={savingCfg}
            value={data?.config.intervalHours ?? 24}
            onChange={(e) => void handleConfig(Boolean(data?.config.scheduleEnabled), Number(e.target.value))}
            className="input py-1.5 text-xs"
          >
            <option value={6}>Toutes les 6 heures</option>
            <option value={12}>Toutes les 12 heures</option>
            <option value={24}>1 fois par jour (24h)</option>
          </select>
        </div>
      </section>

      {/* History Table */}
      {(data?.history.length ?? 0) > 0 && (
        <section className="card overflow-hidden">
          <div className="border-b border-ink-800 px-4 py-3 text-xs font-semibold text-white">
            Historique récent
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-ink-800 bg-ink-950/50 text-[10px] uppercase text-ink-400">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Download</th>
                  <th className="px-4 py-2.5">Upload</th>
                  <th className="px-4 py-2.5">Ping / Jitter</th>
                  <th className="px-4 py-2.5">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-800/60">
                {[...(data?.history ?? [])].reverse().slice(0, 15).map((h) => (
                  <tr key={h.timestamp} className="hover:bg-ink-900/50">
                    <td className="px-4 py-2 text-ink-300">{new Date(h.timestamp).toLocaleString('fr-FR')}</td>
                    <td className="px-4 py-2 font-semibold text-brand-300">{h.downloadMbps.toFixed(1)} Mbps</td>
                    <td className="px-4 py-2 font-semibold text-accent-400">{h.uploadMbps.toFixed(1)} Mbps</td>
                    <td className="px-4 py-2 text-ink-300">{h.pingMs.toFixed(1)} ms / {h.jitterMs.toFixed(1)} ms</td>
                    <td className="px-4 py-2 text-ink-400">{h.trigger === 'scheduled' ? 'Planifié' : 'Manuel'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
