import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock3,
  Download,
  HardDrive,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import {
  createBackup,
  exportBackup,
  getBackupRestoreDetails,
  restoreBackup,
  saveBackupRestoreConfig,
  type BackupRestoreDetails,
} from '../lib/apiService';

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

export function BackupRestorePage() {
  const [details, setDetails] = useState<BackupRestoreDetails | null>(null);
  const [sourcesText, setSourcesText] = useState('');
  const [destination, setDestination] = useState('/var/backups/linux-monitor');
  const [automaticEnabled, setAutomaticEnabled] = useState(true);
  const [retention, setRetention] = useState(7);
  const [schedule, setSchedule] = useState<'daily' | 'weekly'>('daily');
  const [confirmRestore, setConfirmRestore] = useState<string | null>(null);
  const [exportingBackupId, setExportingBackupId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const initialized = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const next = await getBackupRestoreDetails();
      setDetails(next);
      if (!initialized.current && next.summary.installed) {
        setSourcesText(next.config.sources.join('\n'));
        setDestination(next.config.destination);
        setAutomaticEnabled(next.config.enabled ?? true);
        setRetention(next.config.retention);
        setSchedule(next.config.schedule === 'weekly' ? 'weekly' : 'daily');
        initialized.current = true;
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de charger le module de sauvegarde.',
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

  async function handleBackup() {
    setFeedback(null);
    try {
      const result = await createBackup();
      setFeedback({ ok: result.ok, message: result.message });
      await refresh();
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de lancer la sauvegarde.',
      });
    }
  }

  async function handleRestore(backupId: string) {
    setConfirmRestore(null);
    setFeedback(null);
    try {
      const result = await restoreBackup(backupId);
      setFeedback({ ok: result.ok, message: result.message });
      await refresh();
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de lancer la restauration.',
      });
    }
  }

  async function handleExport(backupId: string) {
    setExportingBackupId(backupId);
    setFeedback(null);
    try {
      await exportBackup(backupId);
      setFeedback({ ok: true, message: `Archive ${backupId} téléchargée.` });
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible d’exporter cette archive.',
      });
    } finally {
      setExportingBackupId(null);
    }
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveBackupRestoreConfig({
        enabled: automaticEnabled,
        sources: sourcesText.split(/\r?\n/).map((path) => path.trim()).filter(Boolean),
        destination,
        retention,
        schedule,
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
        message: error instanceof Error ? error.message : 'Impossible d’enregistrer la configuration.',
      });
    } finally {
      setSaving(false);
      await refresh();
    }
  }

  const busy = Boolean(details?.summary.busy);
  const configuredAutomaticEnabled = details?.config.enabled ?? true;

  if (loading && !details) {
    return (
      <div className="card flex items-center justify-center gap-2 px-6 py-16 text-sm text-ink-300">
        <Loader2 size={18} className="animate-spin text-brand-400" /> Chargement des sauvegardes…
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
          <HardDrive size={28} className="text-ink-500" />
          <h2 className="text-sm font-semibold text-white">Module de sauvegarde non installé</h2>
          <p className="max-w-lg text-xs text-ink-400">
            Ouvrez le catalogue Modules pour installer Linux-Monitor Backup et activer les sauvegardes planifiées.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="card card-pad">
              <p className="text-xs uppercase tracking-wider text-ink-400">Archives disponibles</p>
              <p className="mt-1 text-2xl font-semibold text-white">{details.backups.length}</p>
            </div>
            <div className="card card-pad">
              <p className="text-xs uppercase tracking-wider text-ink-400">Fréquence</p>
              <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-white">
                <Clock3 size={17} className={configuredAutomaticEnabled ? 'text-brand-300' : 'text-ink-500'} />
                {configuredAutomaticEnabled
                  ? details.config.schedule === 'weekly' ? 'Hebdomadaire · lundi 02:00' : 'Quotidienne · 02:00'
                  : 'Automatique désactivée'}
              </p>
            </div>
            <div className="card card-pad">
              <p className="text-xs uppercase tracking-wider text-ink-400">Minuteur systemd</p>
              <p className={`mt-1 text-lg font-semibold ${
                !configuredAutomaticEnabled || details.timerStatus === 'active' ? 'text-brand-300' : 'text-warn-300'
              }`}>
                {!configuredAutomaticEnabled ? 'Désactivé' : details.timerStatus === 'active' ? 'Actif' : details.timerStatus}
              </p>
            </div>
          </div>

          <section className="card card-pad space-y-3">
            <h2 className="text-sm font-semibold text-white">Comment fonctionnent les sauvegardes ?</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-ink-300">
              <li>Seuls les chemins listés dans la configuration sont inclus (par défaut, /etc et /home s’ils existent). La racine / est interdite et les montages rencontrés sous ces chemins ne sont pas inclus.</li>
              <li>Les fichiers sont regroupés en archives compressées .tar.gz sur ce serveur, dans le dossier choisi (par défaut /var/backups/linux-monitor). Le module ne les envoie pas vers un cloud et ne les chiffre pas.</li>
              <li>Les chemins choisis peuvent contenir des données sensibles, notamment /etc : protégez le disque et les archives exportées.</li>
              <li>Le contenu, les propriétaires et les permissions des fichiers sont conservés. La rétention supprime automatiquement les archives les plus anciennes au-delà de la limite configurée.</li>
              <li>L’export télécharge une copie de l’archive sur votre appareil sans supprimer celle du serveur. Une restauration réécrit les fichiers aux chemins d’origine et peut remplacer leur contenu actuel.</li>
            </ul>
          </section>

          <section className="card card-pad space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Planification et rétention</h2>
                <p className="mt-1 text-xs text-ink-400">La planification systemd s’exécute à 02:00. La désactiver laisse les sauvegardes manuelles disponibles.</p>
              </div>
              <button
                onClick={() => void handleBackup()}
                disabled={busy}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {busy && details.summary.busyAction === 'backup'
                  ? <Loader2 size={14} className="animate-spin" />
                  : <Archive size={14} />}
                Lancer une sauvegarde
              </button>
            </div>

            <label className="block text-xs text-ink-300">
              Chemins à sauvegarder (un chemin absolu par ligne, `/` interdit)
              <textarea
                className="input mt-1.5 min-h-24 font-mono text-xs"
                value={sourcesText}
                onChange={(event) => setSourcesText(event.target.value)}
                disabled={busy}
                placeholder="/etc&#10;/home"
              />
            </label>

            <label className="block text-xs text-ink-300">
              Dossier des archives
              <input
                className="input mt-1.5 font-mono text-xs"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                disabled={busy}
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-ink-300">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-500"
                checked={automaticEnabled}
                onChange={(event) => setAutomaticEnabled(event.target.checked)}
                disabled={busy}
              />
              Activer les sauvegardes automatiques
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
                  <option value="daily">Tous les jours à 02:00</option>
                  <option value="weekly">Chaque lundi à 02:00</option>
                </select>
              </label>
              <label className="block text-xs text-ink-300">
                Nombre d’archives à conserver (1–365)
                <input
                  className="input mt-1.5"
                  type="number"
                  min={1}
                  max={365}
                  value={retention}
                  onChange={(event) => setRetention(Number(event.target.value))}
                  disabled={busy}
                />
              </label>
            </div>

            <button onClick={() => void handleSave()} disabled={saving || busy} className="btn btn-ghost border border-ink-700 py-2 text-xs">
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

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-700/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <Archive size={16} className="text-brand-300" />
                <h2 className="text-sm font-semibold text-white">Archives</h2>
              </div>
              <button onClick={() => void refresh()} className="btn btn-ghost py-1 text-xs">
                <RefreshCw size={13} /> Actualiser
              </button>
            </div>

            <div className="border-b border-warn-500/20 bg-warn-500/5 px-4 py-3 text-xs text-warn-200">
              <ShieldAlert size={14} className="mr-1.5 inline" />
              Une restauration remplace les fichiers correspondants sur le serveur. Vérifiez l’archive et les chemins avant de confirmer.
            </div>

            {details.backups.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-ink-400">Aucune archive. Lancez une sauvegarde ou attendez le prochain passage planifié.</p>
            ) : (
              <div className="divide-y divide-ink-800/70">
                {details.backups.map((backup) => (
                  <div key={backup.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="break-all font-mono text-xs text-ink-100">{backup.id}</p>
                      <p className="mt-1 text-[11px] text-ink-400">
                        {new Date(backup.createdAt).toLocaleString()} · {formatBytes(backup.sizeBytes)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => void handleExport(backup.id)}
                        disabled={busy || exportingBackupId !== null}
                        className="btn btn-ghost border border-ink-700 py-1.5 text-xs disabled:opacity-50"
                      >
                        {exportingBackupId === backup.id
                          ? <Loader2 size={13} className="animate-spin" />
                          : <Download size={13} />}
                        Exporter
                      </button>
                      {confirmRestore === backup.id ? (
                        <div className="flex items-center gap-2 rounded-lg border border-err-500/40 bg-err-500/10 px-2.5 py-1.5">
                          <span className="text-[11px] text-err-200">Remplacer les fichiers ?</span>
                          <button onClick={() => void handleRestore(backup.id)} className="rounded bg-err-500 px-2 py-1 text-[11px] font-semibold text-white">
                            Confirmer
                          </button>
                          <button onClick={() => setConfirmRestore(null)} className="rounded bg-ink-800 px-2 py-1 text-[11px] text-ink-300">
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmRestore(backup.id)}
                          disabled={busy}
                          className="btn btn-ghost border border-ink-700 py-1.5 text-xs disabled:opacity-50"
                        >
                          <RotateCcw size={13} /> Restaurer
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {details.summary.lastTaskState === 'succeeded' && (
            <p className="flex items-center gap-2 text-xs text-brand-300">
              <CheckCircle2 size={14} /> {details.summary.lastTaskMessage}
            </p>
          )}
        </>
      )}
    </div>
  );
}
