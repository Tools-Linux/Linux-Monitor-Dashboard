import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpCircle,
  Box,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  Gauge,
  HardDrive,
  Loader2,
  Package,
  RefreshCw,
  Shield,
  Trash2,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import {
  installSshMonitor,
  installBackupRestore,
  installUpdateScheduler,
  installDockerMonitor,
  installSpeedtest,
  uninstallSshMonitor,
  uninstallBackupRestore,
  uninstallUpdateScheduler,
  uninstallDockerMonitor,
  uninstallSpeedtest,
  updateBackupRestore,
  updateSshMonitor,
  updateUpdateScheduler,
  updateDockerMonitor,
  updateSpeedtest,
} from '../lib/apiService';
import type { Route } from '../lib/router';

export function ModulesPage({ navigate }: { navigate: (r: Route) => void }) {
  const { sshMonitor, modules, refreshModules } = useMonitor();

  const [refreshing, setRefreshing] = useState(false);
  const [confirmUninstall, setConfirmUninstall] = useState(false);
  const [confirmBackupUninstall, setConfirmBackupUninstall] = useState(false);
  const [confirmSystemUpdateUninstall, setConfirmSystemUpdateUninstall] = useState(false);
  const [confirmDockerUninstall, setConfirmDockerUninstall] = useState(false);
  const [confirmSpeedtestUninstall, setConfirmSpeedtestUninstall] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const summary = sshMonitor?.summary ?? null;
  const backupSummary = modules.find((module) => module.id === 'backup-restore') ?? null;
  const systemUpdateSummary = modules.find((module) => module.id === 'system-updates') ?? null;
  const dockerSummary = modules.find((module) => module.id === 'docker-monitor') ?? null;
  const speedtestSummary = modules.find((module) => module.id === 'speedtest') ?? null;
  const isBusy = Boolean(
    summary?.busy || backupSummary?.busy || systemUpdateSummary?.busy || dockerSummary?.busy || speedtestSummary?.busy
  );

  useEffect(() => {
    void refreshModules(false);
  }, [refreshModules]);

  // Poll every 2s while an install / update / uninstall task is running
  useEffect(() => {
    if (!isBusy) return;
    const timer = window.setInterval(() => {
      void refreshModules(false);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [isBusy, refreshModules]);

  async function handleRefresh(force = true) {
    setRefreshing(true);
    try {
      await refreshModules(force);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleInstall() {
    setFeedback(null);
    setConfirmUninstall(false);
    const res = await installSshMonitor();
    setFeedback({ ok: res.ok, text: res.message });
    await refreshModules(false);
  }

  async function handleUpdate() {
    setFeedback(null);
    setConfirmUninstall(false);
    const res = await updateSshMonitor();
    setFeedback({ ok: res.ok, text: res.message });
    await refreshModules(false);
  }

  async function handleUninstall() {
    setFeedback(null);
    setConfirmUninstall(false);
    const res = await uninstallSshMonitor();
    setFeedback({ ok: res.ok, text: res.message });
    await refreshModules(false);
  }

  async function handleBackupAction(action: 'install' | 'update' | 'uninstall') {
    setFeedback(null);
    setConfirmBackupUninstall(false);
    const result = action === 'install'
      ? await installBackupRestore()
      : action === 'update'
        ? await updateBackupRestore()
        : await uninstallBackupRestore();
    setFeedback({ ok: result.ok, text: result.message });
    await refreshModules(false);
  }

  async function handleSystemUpdateAction(action: 'install' | 'update' | 'uninstall') {
    setFeedback(null);
    setConfirmSystemUpdateUninstall(false);
    const result = action === 'install'
      ? await installUpdateScheduler()
      : action === 'update'
        ? await updateUpdateScheduler()
        : await uninstallUpdateScheduler();
    setFeedback({ ok: result.ok, text: result.message });
    await refreshModules(false);
  }

  async function handleDockerAction(action: 'install' | 'update' | 'uninstall') {
    setFeedback(null);
    setConfirmDockerUninstall(false);
    const result = action === 'install'
      ? await installDockerMonitor()
      : action === 'update'
        ? await updateDockerMonitor()
        : await uninstallDockerMonitor();
    setFeedback({ ok: result.ok, text: result.message });
    await refreshModules(false);
  }

  async function handleSpeedtestAction(action: 'install' | 'update' | 'uninstall') {
    setFeedback(null);
    setConfirmSpeedtestUninstall(false);
    const result = action === 'install'
      ? await installSpeedtest()
      : action === 'update'
        ? await updateSpeedtest()
        : await uninstallSpeedtest();
    setFeedback({ ok: result.ok, text: result.message });
    await refreshModules(false);
  }

  const installed = Boolean(summary?.installed);
  const running = Boolean(summary?.running);
  const updateAvailable = Boolean(summary?.updateAvailable);
  const updating = isBusy && summary?.busyAction === 'update';
  const upToDate = installed && !updateAvailable && Boolean(summary?.latestVersion);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-white">Catalogue de modules Tools-Linux</p>
          <p className="text-xs text-ink-400">
            Installez, mettez à jour ou supprimez les modules. Chaque module installé dispose de sa propre catégorie dans
            le menu de gauche.
          </p>
        </div>

        <button
          onClick={() => void handleRefresh(true)}
          disabled={refreshing}
          className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin text-brand-300' : ''} />
          Vérifier les mises à jour
        </button>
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

      <div className="card card-pad space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-500/10 text-accent-300 ring-1 ring-inset ring-accent-500/30">
              <HardDrive size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white">Linux-Monitor Backup</h2>
                <span className="chip bg-ink-800/90 text-[10px] text-ink-300 ring-1 ring-inset ring-ink-700">
                  Sauvegarde
                </span>
                <span className={`chip text-[10px] ${
                  backupSummary?.installed
                    ? 'bg-brand-500/10 text-brand-300'
                    : 'bg-ink-800/60 text-ink-400'
                }`}>
                  {backupSummary?.installed
                    ? backupSummary.running ? 'Planification active' : 'Installé · minuteur inactif'
                    : 'Non installé'}
                </span>
                {backupSummary?.updateAvailable && (
                  <span className="chip bg-warn-500/15 text-[10px] text-warn-300">
                    <ArrowUpCircle size={12} /> MAJ dispo ({backupSummary.latestVersion})
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-2xl text-xs text-ink-300">
                Sauvegardes planifiées et restauration d’archives depuis le Dashboard, avec rétention configurable.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-ink-400">
                <a
                  href="https://github.com/Tools-Linux/Linux-Monitor-Backup"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-brand-300 hover:underline"
                >
                  Tools-Linux/Linux-Monitor-Backup <ExternalLink size={11} />
                </a>
                {backupSummary?.installed && (
                  <span className="font-mono">
                    Installée : <span className="text-ink-200">{backupSummary.installedVersion ?? 'inconnue'}</span>
                  </span>
                )}
                {backupSummary?.latestVersion && (
                  <span className="font-mono">
                    Dernière release : <span className="text-brand-300">{backupSummary.latestVersion}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!backupSummary?.installed ? (
              <button
                onClick={() => void handleBackupAction('install')}
                disabled={isBusy}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {backupSummary?.busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                Installer les sauvegardes
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate('backup-restore')}
                  className="btn btn-primary py-1.5 text-xs"
                >
                  Ouvrir le module <ArrowRight size={13} />
                </button>
                {backupSummary.updateAvailable && (
                  <button
                    onClick={() => void handleBackupAction('update')}
                    disabled={isBusy}
                    className="btn bg-warn-500 py-1.5 text-xs text-ink-950 hover:bg-warn-400 disabled:opacity-50"
                  >
                    {backupSummary.busy ? <Loader2 size={13} className="animate-spin" /> : <ArrowUpCircle size={13} />}
                    Mettre à jour
                  </button>
                )}
                {!confirmBackupUninstall ? (
                  <button
                    onClick={() => setConfirmBackupUninstall(true)}
                    disabled={isBusy}
                    className="btn btn-ghost border border-err-500/30 py-1.5 text-xs text-err-300 disabled:opacity-50"
                  >
                    <Trash2 size={13} /> Supprimer
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-err-500/40 bg-err-500/10 px-2.5 py-1">
                    <span className="text-[11px] text-err-200">Conserver archives ?</span>
                    <button
                      onClick={() => void handleBackupAction('uninstall')}
                      className="rounded bg-err-500 px-2 py-0.5 text-[11px] font-semibold text-white"
                    >
                      Supprimer
                    </button>
                    <button
                      onClick={() => setConfirmBackupUninstall(false)}
                      className="rounded bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        {backupSummary?.busy && (
          <div className="rounded-xl border border-ink-700/60 bg-ink-950/60 p-3 text-xs text-ink-200">
            <Loader2 size={14} className="mr-2 inline animate-spin text-brand-400" />
            {backupSummary.lastTaskMessage}
            {backupSummary.lastTaskLog && (
              <pre className="mt-2 max-h-36 overflow-auto rounded bg-ink-950 p-2 font-mono text-[11px] text-ink-400">
                {backupSummary.lastTaskLog}
              </pre>
            )}
          </div>
        )}
      </div>

      <div className="card card-pad space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/30">
              <Clock3 size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white">Linux-Monitor System Updates</h2>
                <span className="chip bg-ink-800/90 text-[10px] text-ink-300 ring-1 ring-inset ring-ink-700">
                  Maintenance
                </span>
                <span className={`chip text-[10px] ${
                  systemUpdateSummary?.installed
                    ? 'bg-brand-500/10 text-brand-300'
                    : 'bg-ink-800/60 text-ink-400'
                }`}>
                  {systemUpdateSummary?.installed
                    ? systemUpdateSummary.running ? 'Planification active' : 'Installé · minuteur inactif'
                    : 'Non installé'}
                </span>
                {systemUpdateSummary?.updateAvailable && (
                  <span className="chip bg-warn-500/15 text-[10px] text-warn-300">
                    <ArrowUpCircle size={12} /> MAJ dispo ({systemUpdateSummary.latestVersion})
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-2xl text-xs text-ink-300">
                Planifie les mises à jour APT Debian/Ubuntu et redémarre uniquement si le système l’exige.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-ink-400">
                <a
                  href="https://github.com/Tools-Linux/Linux-Monitor-System-Updates"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-brand-300 hover:underline"
                >
                  Tools-Linux/Linux-Monitor-System-Updates <ExternalLink size={11} />
                </a>
                {systemUpdateSummary?.installed && (
                  <span className="font-mono">
                    Installée : <span className="text-ink-200">{systemUpdateSummary.installedVersion ?? 'inconnue'}</span>
                  </span>
                )}
                {systemUpdateSummary?.latestVersion && (
                  <span className="font-mono">
                    Dernière release : <span className="text-brand-300">{systemUpdateSummary.latestVersion}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!systemUpdateSummary?.installed ? (
              <button
                onClick={() => void handleSystemUpdateAction('install')}
                disabled={isBusy}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {systemUpdateSummary?.busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                Installer le planificateur
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate('system-updates')}
                  className="btn btn-primary py-1.5 text-xs"
                >
                  Gérer le module <ArrowRight size={13} />
                </button>
                {systemUpdateSummary.updateAvailable && (
                  <button
                    onClick={() => void handleSystemUpdateAction('update')}
                    disabled={isBusy}
                    className="btn bg-warn-500 py-1.5 text-xs text-ink-950 hover:bg-warn-400 disabled:opacity-50"
                  >
                    {systemUpdateSummary.busy ? <Loader2 size={13} className="animate-spin" /> : <ArrowUpCircle size={13} />}
                    Mettre à jour
                  </button>
                )}
                {!confirmSystemUpdateUninstall ? (
                  <button
                    onClick={() => setConfirmSystemUpdateUninstall(true)}
                    disabled={isBusy}
                    className="btn btn-ghost border border-err-500/30 py-1.5 text-xs text-err-300 disabled:opacity-50"
                  >
                    <Trash2 size={13} /> Supprimer
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-err-500/40 bg-err-500/10 px-2.5 py-1">
                    <span className="text-[11px] text-err-200">Désinstaller ?</span>
                    <button
                      onClick={() => void handleSystemUpdateAction('uninstall')}
                      className="rounded bg-err-500 px-2 py-0.5 text-[11px] font-semibold text-white"
                    >
                      Supprimer
                    </button>
                    <button
                      onClick={() => setConfirmSystemUpdateUninstall(false)}
                      className="rounded bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        {systemUpdateSummary?.busy && (
          <div className="rounded-xl border border-ink-700/60 bg-ink-950/60 p-3 text-xs text-ink-200">
            <Loader2 size={14} className="mr-2 inline animate-spin text-brand-400" />
            {systemUpdateSummary.lastTaskMessage}
            {systemUpdateSummary.lastTaskLog && (
              <pre className="mt-2 max-h-36 overflow-auto rounded bg-ink-950 p-2 font-mono text-[11px] text-ink-400">
                {systemUpdateSummary.lastTaskLog}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Module Card: Linux-Monitor Speedtest */}
      <div className="card card-pad space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/30">
              <Gauge size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white">
                  {speedtestSummary?.name ?? 'Linux-Monitor Speedtest'}
                </h2>
                <span className="chip bg-ink-800/90 text-[10px] text-ink-300 ring-1 ring-inset ring-ink-700">
                  {speedtestSummary?.category ?? 'Réseau'}
                </span>
                {speedtestSummary?.installed ? (
                  <span className="chip bg-brand-500/10 text-[10px] text-brand-300 ring-1 ring-inset ring-brand-500/30">
                    {speedtestSummary.running ? 'Installé · Planifié' : 'Installé'}
                  </span>
                ) : (
                  <span className="chip bg-ink-800/90 text-[10px] text-ink-400 ring-1 ring-inset ring-ink-700">
                    Non installé
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-300">
                {speedtestSummary?.description ??
                  'Mesurez la bande passante (Download, Upload, Ping, Jitter) à la demande ou de façon planifiée avec historique graphique.'}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-ink-400">
                <a
                  href={speedtestSummary?.repoUrl ?? 'https://github.com/Tools-Linux/Linux-Monitor-Speedtest'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-brand-300 hover:underline"
                >
                  Tools-Linux/Linux-Monitor-Speedtest <ExternalLink size={11} />
                </a>
                {speedtestSummary?.installed && (
                  <span className="font-mono">
                    Installée : <span className="text-ink-200">{speedtestSummary.installedVersion ?? 'inconnue'}</span>
                  </span>
                )}
                {speedtestSummary?.latestVersion && (
                  <span className="font-mono">
                    Dernière release : <span className="text-brand-300">{speedtestSummary.latestVersion}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!speedtestSummary?.installed ? (
              <button
                onClick={() => void handleSpeedtestAction('install')}
                disabled={isBusy}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {speedtestSummary?.busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                Installer Speedtest
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate('speedtest')}
                  className="btn btn-primary py-1.5 text-xs"
                >
                  Ouvrir Speedtest <ArrowRight size={13} />
                </button>
                {speedtestSummary.updateAvailable && (
                  <button
                    onClick={() => void handleSpeedtestAction('update')}
                    disabled={isBusy}
                    className="btn bg-warn-500 py-1.5 text-xs text-ink-950 hover:bg-warn-400 disabled:opacity-50"
                  >
                    <ArrowUpCircle size={13} /> Mettre à jour
                  </button>
                )}
                {!confirmSpeedtestUninstall ? (
                  <button
                    onClick={() => setConfirmSpeedtestUninstall(true)}
                    disabled={isBusy}
                    className="btn btn-ghost border border-err-500/30 py-1.5 text-xs text-err-300 disabled:opacity-50"
                  >
                    <Trash2 size={13} /> Supprimer
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-err-500/40 bg-err-500/10 px-2.5 py-1">
                    <span className="text-[11px] text-err-200">Désinstaller ?</span>
                    <button
                      onClick={() => void handleSpeedtestAction('uninstall')}
                      className="rounded bg-err-500 px-2 py-0.5 text-[11px] font-semibold text-white"
                    >
                      Supprimer
                    </button>
                    <button
                      onClick={() => setConfirmSpeedtestUninstall(false)}
                      className="rounded bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Module Card: Linux-Monitor Docker */}
      <div className="card card-pad space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-500/10 text-accent-300 ring-1 ring-inset ring-accent-500/30">
              <Box size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white">
                  {dockerSummary?.name ?? 'Linux-Monitor Docker'}
                </h2>
                <span className="chip bg-ink-800/90 text-[10px] text-ink-300 ring-1 ring-inset ring-ink-700">
                  {dockerSummary?.category ?? 'Conteneurs'}
                </span>
                {dockerSummary?.installed ? (
                  <span
                    className={`chip text-[10px] ring-1 ring-inset ${
                      dockerSummary.running
                        ? 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                        : 'bg-warn-500/10 text-warn-300 ring-warn-500/30'
                    }`}
                  >
                    {dockerSummary.running ? 'Installé · Docker actif' : 'Installé · Docker inactif'}
                  </span>
                ) : (
                  <span className="chip bg-ink-800/90 text-[10px] text-ink-400 ring-1 ring-inset ring-ink-700">
                    Non installé
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-300">
                {dockerSummary?.description ??
                  'Supervisez vos conteneurs Docker (CPU, RAM, ports, états), démarrez/redémarrez/arrêtez-les et consultez leurs logs en direct.'}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-ink-400">
                <a
                  href={dockerSummary?.repoUrl ?? 'https://github.com/Tools-Linux/Linux-Monitor-Docker'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-brand-300 hover:underline"
                >
                  Tools-Linux/Linux-Monitor-Docker <ExternalLink size={11} />
                </a>
                {dockerSummary?.installed && (
                  <span className="font-mono">
                    Installée : <span className="text-ink-200">{dockerSummary.installedVersion ?? 'inconnue'}</span>
                  </span>
                )}
                {dockerSummary?.latestVersion && (
                  <span className="font-mono">
                    Dernière release : <span className="text-brand-300">{dockerSummary.latestVersion}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!dockerSummary?.installed ? (
              <button
                onClick={() => void handleDockerAction('install')}
                disabled={isBusy}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {dockerSummary?.busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                Installer Docker
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate('docker-monitor')}
                  className="btn btn-primary py-1.5 text-xs"
                >
                  Gérer les conteneurs <ArrowRight size={13} />
                </button>
                {dockerSummary.updateAvailable && (
                  <button
                    onClick={() => void handleDockerAction('update')}
                    disabled={isBusy}
                    className="btn bg-warn-500 py-1.5 text-xs text-ink-950 hover:bg-warn-400 disabled:opacity-50"
                  >
                    {dockerSummary.busy ? <Loader2 size={13} className="animate-spin" /> : <ArrowUpCircle size={13} />}
                    Mettre à jour
                  </button>
                )}
                {!confirmDockerUninstall ? (
                  <button
                    onClick={() => setConfirmDockerUninstall(true)}
                    disabled={isBusy}
                    className="btn btn-ghost border border-err-500/30 py-1.5 text-xs text-err-300 disabled:opacity-50"
                  >
                    <Trash2 size={13} /> Supprimer
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-err-500/40 bg-err-500/10 px-2.5 py-1">
                    <span className="text-[11px] text-err-200">Désinstaller ?</span>
                    <button
                      onClick={() => void handleDockerAction('uninstall')}
                      className="rounded bg-err-500 px-2 py-0.5 text-[11px] font-semibold text-white"
                    >
                      Supprimer
                    </button>
                    <button
                      onClick={() => setConfirmDockerUninstall(false)}
                      className="rounded bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Module Card: SSH Monitor */}
      <div className="card card-pad space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/30">
              <Shield size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white">
                  {summary?.name ?? 'SSH Monitor'}
                </h2>
                <span className="chip bg-ink-800/90 text-[10px] text-ink-300 ring-1 ring-inset ring-ink-700">
                  {summary?.category ?? 'Sécurité'}
                </span>

                {installed ? (
                  <span
                    className={`chip text-[10px] ring-1 ring-inset ${
                      running
                        ? 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                        : 'bg-ink-700/60 text-ink-300 ring-ink-600'
                    }`}
                  >
                    <span className={`dot ${running ? 'bg-brand-500' : 'bg-ink-400'}`} />
                    {running ? 'Actif' : 'Arrêté'}
                  </span>
                ) : (
                  <span className="chip bg-ink-800/60 text-[10px] text-ink-400 ring-1 ring-inset ring-ink-700">
                    Non installé
                  </span>
                )}

                {installed && updateAvailable && (
                  <span className="chip bg-warn-500/15 text-[10px] text-warn-300 ring-1 ring-inset ring-warn-500/30">
                    <ArrowUpCircle size={12} /> MAJ dispo ({summary?.latestVersion})
                  </span>
                )}

                {upToDate && (
                  <span className="chip bg-brand-500/10 text-[10px] text-brand-300 ring-1 ring-inset ring-brand-500/30">
                    <CheckCircle2 size={12} /> À jour
                  </span>
                )}
              </div>

              <p className="mt-1.5 max-w-2xl text-xs text-ink-300">
                {summary?.description ??
                  'Surveille les connexions SSH en temps réel, vérifie les IP contre une whitelist et envoie des alertes Discord.'}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-ink-400">
                <a
                  href={summary?.repoUrl ?? 'https://github.com/Tools-Linux/SSH-Monitor'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-brand-300 hover:underline"
                >
                  {summary?.repo ?? 'Tools-Linux/SSH-Monitor'}
                  <ExternalLink size={11} />
                </a>
                {installed && (
                  <span>
                    Installée : <span className="text-ink-100">{summary?.installedVersion ?? 'inconnue'}</span>
                  </span>
                )}
                {summary?.latestVersion && (
                  <span>
                    Dernière release :{' '}
                    <a
                      href={summary.releaseUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-brand-300 hover:underline"
                    >
                      {summary.latestVersion}
                    </a>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!installed ? (
              <button
                onClick={() => void handleInstall()}
                disabled={isBusy}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {isBusy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                Installer SSH Monitor
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate('ssh-monitor')}
                  className="btn btn-primary py-1.5 text-xs"
                >
                  Ouvrir le module <ArrowRight size={13} />
                </button>

                {(updateAvailable || updating) && (
                  <button
                    onClick={() => void handleUpdate()}
                    disabled={isBusy}
                    className="btn bg-warn-500 py-1.5 text-xs text-ink-950 hover:bg-warn-400 disabled:opacity-50"
                  >
                    {updating ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <ArrowUpCircle size={13} />
                    )}
                    {updating ? 'Mise à jour…' : `Mettre à jour (${summary?.latestVersion})`}
                  </button>
                )}

                {!confirmUninstall ? (
                  <button
                    onClick={() => setConfirmUninstall(true)}
                    disabled={isBusy}
                    className="btn btn-ghost border border-err-500/30 py-1.5 text-xs text-err-300 hover:bg-err-500/10 disabled:opacity-50"
                  >
                    <Trash2 size={13} /> Supprimer
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-err-500/40 bg-err-500/10 px-2.5 py-1">
                    <span className="text-[11px] text-err-200">Confirmer ?</span>
                    <button
                      onClick={() => void handleUninstall()}
                      className="rounded bg-err-500 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-err-600"
                    >
                      Oui
                    </button>
                    <button
                      onClick={() => setConfirmUninstall(false)}
                      className="rounded bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300 hover:text-white"
                    >
                      Non
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {(isBusy || (summary?.lastTaskState && summary.lastTaskState !== 'idle' && summary.lastTaskLog)) && (
          <div className="space-y-2 rounded-xl border border-ink-700/60 bg-ink-950/60 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-medium text-ink-100">
                {isBusy ? (
                  <Loader2 size={14} className="animate-spin text-brand-400" />
                ) : summary?.lastTaskState === 'succeeded' ? (
                  <CheckCircle2 size={14} className="text-brand-400" />
                ) : (
                  <Package size={14} className="text-err-400" />
                )}
                {summary?.lastTaskMessage || 'Journal de tâche'}
              </span>
              <span className="font-mono text-[10px] uppercase text-ink-400">
                {summary?.lastTaskState}
              </span>
            </div>
            {summary?.lastTaskLog && (
              <pre className="max-h-44 overflow-auto rounded-lg bg-ink-950 p-2.5 font-mono text-[11px] text-ink-300">
                {summary.lastTaskLog}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
