import { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  BellRing,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Package,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Save,
  Shield,
  Square,
  Terminal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import {
  addSshWhitelistIp,
  controlSshMonitorService,
  installSshMonitor,
  removeSshWhitelistIp,
  uninstallSshMonitor,
  updateSshMonitor,
  updateSshMonitorConfig,
} from '../lib/apiService';

export function ModulesPage() {
  const { sshMonitor, refreshModules } = useMonitor();

  const [refreshing, setRefreshing] = useState(false);
  const [confirmUninstall, setConfirmUninstall] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [serviceBusy, setServiceBusy] = useState(false);

  // SSH-Monitor interactive settings
  const [webhookInput, setWebhookInput] = useState('');
  const [webhookDirty, setWebhookDirty] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [newIp, setNewIp] = useState('');
  const [whitelistBusy, setWhitelistBusy] = useState(false);

  const summary = sshMonitor?.summary ?? null;
  const isBusy = Boolean(summary?.busy);

  useEffect(() => {
    void refreshModules(false);
  }, [refreshModules]);

  // Sync webhook input from server unless user is actively typing
  useEffect(() => {
    if (!webhookDirty && sshMonitor?.config) {
      setWebhookInput(sshMonitor.config.webhookUrl || '');
    }
  }, [sshMonitor?.config, webhookDirty]);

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

  async function handleServiceAction(action: 'start' | 'stop' | 'restart') {
    setServiceBusy(true);
    setFeedback(null);
    try {
      const res = await controlSshMonitorService(action);
      setFeedback({ ok: res.ok, text: res.message });
      await refreshModules(false);
    } finally {
      setServiceBusy(false);
    }
  }

  async function handleSaveWebhook() {
    setSavingWebhook(true);
    setFeedback(null);
    try {
      const res = await updateSshMonitorConfig({ webhookUrl: webhookInput.trim() });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setWebhookDirty(false);
        await refreshModules(false);
      }
    } finally {
      setSavingWebhook(false);
    }
  }

  async function handleAddIp(e: React.FormEvent) {
    e.preventDefault();
    if (!newIp.trim()) return;
    setWhitelistBusy(true);
    setFeedback(null);
    try {
      const res = await addSshWhitelistIp(newIp.trim());
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setNewIp('');
        await refreshModules(false);
      }
    } finally {
      setWhitelistBusy(false);
    }
  }

  async function handleRemoveIp(ip: string) {
    setWhitelistBusy(true);
    setFeedback(null);
    try {
      const res = await removeSshWhitelistIp(ip);
      setFeedback({ ok: res.ok, text: res.message });
      await refreshModules(false);
    } finally {
      setWhitelistBusy(false);
    }
  }

  const installed = Boolean(summary?.installed);
  const running = Boolean(summary?.running);
  const updateAvailable = Boolean(summary?.updateAvailable);
  const updating = isBusy && summary?.busyAction === 'update';
  const upToDate = installed && !updateAvailable && Boolean(summary?.latestVersion);

  return (
    <div className="space-y-6">
      {/* Header / Catalog Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-white">Catalogue de modules Tools-Linux</p>
          <p className="text-xs text-ink-400">
            Installez, configurez, mettez à jour et pilotez les outils de l&apos;organisation directement depuis le panel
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

          {/* Primary Actions */}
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
                {!running ? (
                  <button
                    onClick={() => void handleServiceAction('start')}
                    disabled={isBusy || serviceBusy}
                    className="btn btn-primary py-1.5 text-xs disabled:opacity-50"
                  >
                    <Play size={13} /> Démarrer
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => void handleServiceAction('restart')}
                      disabled={isBusy || serviceBusy}
                      className="btn btn-ghost border border-ink-700 py-1.5 text-xs disabled:opacity-50"
                    >
                      <RotateCw size={13} /> Redémarrer
                    </button>
                    <button
                      onClick={() => void handleServiceAction('stop')}
                      disabled={isBusy || serviceBusy}
                      className="btn btn-ghost border border-ink-700 py-1.5 text-xs text-warn-300 disabled:opacity-50"
                    >
                      <Square size={13} /> Arrêter
                    </button>
                  </>
                )}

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

        {/* Live Task Progress / Logs */}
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

      {/* Interactive SSH Monitor Control Panel (visible once installed) */}
      {installed && sshMonitor && (
        <div className="space-y-5">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Statut SSH-Monitor"
              value={running ? 'Actif' : 'Arrêté'}
              tone={running ? 'text-brand-300' : 'text-ink-300'}
            />
            <KpiCard
              label="Sessions SSH actives"
              value={String(sshMonitor.stats.activeSessionsCount)}
              tone="text-accent-400"
            />
            <KpiCard
              label="IPs en Whitelist"
              value={String(sshMonitor.stats.whitelistCount)}
              tone="text-brand-300"
            />
            <KpiCard
              label="Webhook Discord"
              value={sshMonitor.stats.webhookConfigured ? 'Configuré' : 'À configurer'}
              tone={sshMonitor.stats.webhookConfigured ? 'text-brand-300' : 'text-warn-400'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Discord Webhook Config */}
            <div className="card card-pad space-y-3">
              <div className="flex items-center gap-2">
                <BellRing size={16} className="text-brand-300" />
                <h3 className="text-sm font-semibold text-white">Webhook Discord (SSH-Monitor)</h3>
              </div>
              <p className="text-xs text-ink-400">
                Reçoit instantanément une alerte Discord lorsqu&apos;une connexion SSH provient d&apos;une IP hors
                whitelist. Rechargé à chaud automatiquement en 1 seconde.
              </p>
              <input
                type="url"
                value={webhookInput}
                onChange={(e) => {
                  setWebhookInput(e.target.value);
                  setWebhookDirty(true);
                }}
                placeholder="https://discord.com/api/webhooks/..."
                className="input font-mono text-xs"
              />
              <button
                onClick={() => void handleSaveWebhook()}
                disabled={savingWebhook}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {savingWebhook ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Enregistrer le webhook
              </button>
            </div>

            {/* IP Whitelist Manager */}
            <div className="card card-pad space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield size={16} className="text-brand-300" />
                  <h3 className="text-sm font-semibold text-white">Whitelist des IP autorisées</h3>
                </div>
                <span className="font-mono text-xs text-ink-400">
                  {sshMonitor.config.whitelist.length} IP(s)
                </span>
              </div>

              <form onSubmit={(e) => void handleAddIp(e)} className="flex gap-2">
                <input
                  value={newIp}
                  onChange={(e) => setNewIp(e.target.value)}
                  placeholder="Ex: 192.168.1.50"
                  className="input py-1.5 font-mono text-xs"
                />
                <button
                  type="submit"
                  disabled={whitelistBusy || !newIp.trim()}
                  className="btn btn-primary shrink-0 py-1.5 text-xs disabled:opacity-50"
                >
                  <Plus size={14} /> Ajouter
                </button>
              </form>

              <div className="flex flex-wrap gap-2 pt-1">
                {sshMonitor.config.whitelist.map((ip) => (
                  <span
                    key={ip}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 bg-ink-850/70 px-2.5 py-1 font-mono text-xs text-ink-100"
                  >
                    {ip}
                    <button
                      onClick={() => void handleRemoveIp(ip)}
                      disabled={whitelistBusy}
                      className="rounded text-ink-400 hover:text-err-400"
                      title={`Retirer ${ip}`}
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
                {sshMonitor.config.whitelist.length === 0 && (
                  <p className="text-xs text-ink-400">
                    Aucune IP autorisée — toute connexion SSH déclenchera une alerte Discord.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Active SSH Sessions */}
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-ink-700/60 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Users size={15} className="text-accent-400" />
                  <h3 className="text-sm font-semibold text-white">Utilisateurs SSH connectés</h3>
                </div>
                <span className="font-mono text-xs text-ink-400">
                  {sshMonitor.connectedUsers.length} session(s)
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left uppercase text-ink-400">
                      <th className="px-4 py-2.5">Utilisateur</th>
                      <th className="px-4 py-2.5">IP / Hôte</th>
                      <th className="px-4 py-2.5">Depuis</th>
                      <th className="px-4 py-2.5 text-right">Durée</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sshMonitor.connectedUsers.map((u, idx) => (
                      <tr key={`${u.user}-${u.tty}-${idx}`} className="border-b border-ink-800/60">
                        <td className="px-4 py-2.5 font-medium text-ink-100">{u.user}</td>
                        <td className="px-4 py-2.5 font-mono text-brand-300">{u.ip}</td>
                        <td className="px-4 py-2.5 font-mono text-ink-300">{u.since}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-ink-400">{u.duration}</td>
                      </tr>
                    ))}
                    {sshMonitor.connectedUsers.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-ink-400">
                          Aucune session SSH active actuellement.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent SSH-Monitor Logs */}
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-ink-700/60 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Terminal size={15} className="text-brand-300" />
                  <h3 className="text-sm font-semibold text-white">Logs récents de SSH-Monitor</h3>
                </div>
                <span className="font-mono text-xs text-ink-400">
                  {sshMonitor.recentLogs.length} ligne(s)
                </span>
              </div>
              <div className="max-h-60 overflow-y-auto p-3 font-mono text-[11px]">
                {sshMonitor.recentLogs.length > 0 ? (
                  <div className="space-y-1">
                    {sshMonitor.recentLogs.map((line, i) => (
                      <p
                        key={i}
                        className={`break-all ${
                          line.includes('[ALERT]')
                            ? 'text-warn-300'
                            : line.includes('[ERROR]')
                              ? 'text-err-400'
                              : 'text-ink-300'
                        }`}
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="py-6 text-center font-sans text-xs text-ink-400">
                    Aucun log enregistré pour le moment.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, tone = 'text-white' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="card card-pad">
      <p className="text-xs uppercase tracking-wider text-ink-400">{label}</p>
      <p className={`mt-1 font-mono text-xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}