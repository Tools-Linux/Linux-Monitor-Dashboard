import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  Play,
  Save,
} from 'lucide-react';
import {
  getUpdateSchedulerDetails,
  runSystemUpdateScheduler,
  saveUpdateSchedulerConfig,
  type UpdateSchedulerDetails,
} from '../lib/apiService';
import type { Route } from '../lib/router';

export function SystemUpdatesPage({ navigate }: { navigate: (route: Route) => void }) {
  const [details, setDetails] = useState<UpdateSchedulerDetails | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [schedule, setSchedule] = useState<'daily' | 'weekly'>('daily');
  const [time, setTime] = useState('03:00');
  const [rebootIfRequired, setRebootIfRequired] = useState(true);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const initialized = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const next = await getUpdateSchedulerDetails();
      setDetails(next);
      if (!initialized.current && next.summary.installed) {
        setEnabled(next.config.enabled);
        setSchedule(next.config.schedule === 'weekly' ? 'weekly' : 'daily');
        setTime(next.config.time);
        setRebootIfRequired(next.config.rebootIfRequired);
        initialized.current = true;
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de charger le planificateur système.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), details?.summary.busy ? 2000 : 15000);
    return () => window.clearInterval(timer);
  }, [details?.summary.busy, refresh]);

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveUpdateSchedulerConfig({
        enabled,
        schedule,
        time,
        rebootIfRequired,
      });
      setFeedback({ ok: result.ok, message: result.message });
      if (result.ok && result.config) {
        setDetails((current) => current
          ? { ...current, config: result.config! }
          : current);
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible d’enregistrer la planification.',
      });
    } finally {
      setSaving(false);
      await refresh();
    }
  }

  async function handleRun() {
    setFeedback(null);
    try {
      const result = await runSystemUpdateScheduler();
      setFeedback({ ok: result.ok, message: result.message });
      await refresh();
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de lancer les mises à jour système.',
      });
    }
  }

  const busy = Boolean(details?.summary.busy);

  if (loading && !details) {
    return (
      <div className="card flex items-center justify-center gap-2 px-6 py-16 text-sm text-ink-300">
        <Loader2 size={18} className="animate-spin text-brand-400" /> Chargement du planificateur…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${
          feedback.ok
            ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
            : 'border-err-500/30 bg-err-500/10 text-err-300'
        }`}>
          {feedback.message}
        </div>
      )}

      {!details?.summary.installed ? (
        <div className="card card-pad flex flex-col items-center gap-3 py-14 text-center">
          <Clock3 size={28} className="text-ink-500" />
          <h2 className="text-sm font-semibold text-white">Planificateur système non installé</h2>
          <p className="max-w-lg text-xs text-ink-400">
            Installez Linux-Monitor System Updates depuis le catalogue pour programmer les mises à jour APT.
          </p>
          <button onClick={() => navigate('modules')} className="btn btn-primary py-2 text-xs">
            Ouvrir le catalogue Modules
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="card card-pad">
              <p className="text-xs uppercase tracking-wider text-ink-400">Minuteur systemd</p>
              <p className={`mt-1 text-lg font-semibold ${
                details.timerStatus === 'active' ? 'text-brand-300' : 'text-warn-300'
              }`}>
                {details.timerStatus === 'active' ? 'Actif' : details.timerStatus}
              </p>
            </div>
            <div className="card card-pad">
              <p className="text-xs uppercase tracking-wider text-ink-400">Planification</p>
              <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-white">
                <Clock3 size={17} className="text-brand-300" />
                {details.config.schedule === 'weekly' ? 'Hebdomadaire' : 'Quotidienne'} · {details.config.time}
              </p>
            </div>
            <div className="card card-pad">
              <p className="text-xs uppercase tracking-wider text-ink-400">Version installée</p>
              <p className="mt-1 text-lg font-semibold text-white">
                {details.summary.installedVersion ?? 'inconnue'}
              </p>
              {details.summary.latestVersion && (
                <a
                  href={details.summary.releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-xs text-brand-300 hover:underline"
                >
                  Release publiée : {details.summary.latestVersion}
                </a>
              )}
            </div>
          </div>

          <section className="card card-pad space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Mises à jour planifiées</h2>
                <p className="mt-1 text-xs text-ink-400">
                  Debian/Ubuntu · APT · les mises à jour manuelles n’entraînent pas de redémarrage automatique.
                </p>
              </div>
              <button
                onClick={() => void handleRun()}
                disabled={busy}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {busy && details.summary.busyAction === 'run'
                  ? <Loader2 size={14} className="animate-spin" />
                  : <Play size={14} />}
                Lancer maintenant
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-ink-200">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-400"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
                disabled={busy}
              />
              Activer les mises à jour automatiques planifiées
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs text-ink-300">
                Fréquence
                <select
                  className="input mt-1.5"
                  value={schedule}
                  onChange={(event) => setSchedule(event.target.value as 'daily' | 'weekly')}
                  disabled={busy}
                >
                  <option value="daily">Tous les jours</option>
                  <option value="weekly">Chaque lundi</option>
                </select>
              </label>
              <label className="block text-xs text-ink-300">
                Heure locale du serveur
                <input
                  className="input mt-1.5"
                  type="time"
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                  disabled={busy}
                />
              </label>
            </div>

            <label className="flex items-start gap-2 rounded-lg border border-warn-500/20 bg-warn-500/5 p-3 text-xs text-ink-200">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-brand-400"
                checked={rebootIfRequired}
                onChange={(event) => setRebootIfRequired(event.target.checked)}
                disabled={busy}
              />
              <span>
                Redémarrer uniquement si le système le demande après une mise à jour planifiée.
                <span className="mt-1 flex items-center gap-1 text-warn-300">
                  <AlertTriangle size={13} /> Un redémarrage peut interrompre les services hébergés.
                </span>
              </span>
            </label>

            <button
              onClick={() => void handleSave()}
              disabled={saving || busy}
              className="btn btn-ghost border border-ink-700 py-2 text-xs disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Enregistrer la planification
            </button>
          </section>

          {busy && (
            <div className="card flex items-center gap-2 p-3 text-xs text-ink-200">
              <Loader2 size={14} className="animate-spin text-brand-400" />
              {details.summary.lastTaskMessage}
            </div>
          )}

          {details.summary.lastTaskLog && (
            <section className="card card-pad">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
                <CheckCircle2 size={15} className="text-brand-300" />
                Journaux de la dernière opération
              </div>
              <pre className="max-h-72 overflow-auto rounded bg-ink-950 p-3 font-mono text-[11px] text-ink-300">
                {details.summary.lastTaskLog}
              </pre>
            </section>
          )}
        </>
      )}
    </div>
  );
}
