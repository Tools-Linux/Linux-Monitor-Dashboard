import { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FlaskConical,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import {
  getActiveSessions,
  getAlertConfig,
  getApiBaseUrl,
  getPowerStatus,
  getWebUpdateStatus,
  PANEL_VERSION,
  revokeAllSessions,
  revokeSession,
  saveAlertConfig,
  sendDailyDigestNow,
  testDiscordWebhook,
  testSensitiveCommand,
  triggerPowerAction,
  triggerWebUpdate,
  updateAuthConfig,
  type PanelSessionInfo,
  type PowerStatusSnapshot,
  type SensitiveCommandRule,
  type UpdateStatusSnapshot,
} from '../lib/apiService';
import { formatCurrentTimeInTz, getBrowserTimeZone, getTimeZoneOptions } from '../lib/timezones';

type SettingsTab = 'general' | 'security' | 'discord' | 'sensitive' | 'updates';

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
  { id: 'general', label: 'Général', icon: <SlidersHorizontal size={15} /> },
  { id: 'security', label: 'Sécurité', icon: <Lock size={15} /> },
  { id: 'discord', label: 'Alertes Discord', icon: <BellRing size={15} /> },
  { id: 'sensitive', label: 'Commandes sensibles', icon: <ShieldAlert size={15} /> },
  { id: 'updates', label: 'Mises à jour', icon: <Tag size={15} /> },
];

const RULE_CATEGORIES = [
  'Destruction',
  'Comptes & Droits',
  'Élévation',
  'Réseau & Pare-feu',
  'Système',
  'Personnalisé',
];

export function SettingsPage() {
  const {
    cpu,
    info,
    status,
    settings,
    versionInfo,
    checkingVersion,
    auth,
    updateSettings,
    updateThresholds,
    refreshVersionInfo,
    refreshAuth,
  } = useMonitor();

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [apiInput, setApiInput] = useState(settings.apiOrigin);
  const [savedNotice, setSavedNotice] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Discord webhook & server-side alerts state
  const [discordEnabled, setDiscordEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [cooldownMinutes, setCooldownMinutes] = useState(5);
  const [notifyFailedServices, setNotifyFailedServices] = useState(true);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Sensitive command alerts state
  const [sensitiveEnabled, setSensitiveEnabled] = useState(true);
  const [monitorAllAccounts, setMonitorAllAccounts] = useState(true);
  const [accountsFilterText, setAccountsFilterText] = useState('');
  const [rules, setRules] = useState<SensitiveCommandRule[]>([]);
  const [ruleCategoryFilter, setRuleCategoryFilter] = useState('Tous');

  // New rule form
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleCategory, setNewRuleCategory] = useState('Personnalisé');
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleSeverity, setNewRuleSeverity] = useState<'critical' | 'warn'>('critical');
  const [newRuleIsRegex, setNewRuleIsRegex] = useState(false);

  // Rule tester
  const [testCmd, setTestCmd] = useState('');
  const [testingCmd, setTestingCmd] = useState(false);
  const [testCmdResult, setTestCmdResult] = useState<{
    ok: boolean;
    matched?: boolean;
    text: string;
    redacted?: string;
  } | null>(null);

  // Daily Digest state
  const [digestEnabled, setDigestEnabled] = useState(false);
  const [digestTimeZone, setDigestTimeZone] = useState(getBrowserTimeZone());
  const [digestHour, setDigestHour] = useState(8);
  const [digestMinute, setDigestMinute] = useState(0);
  const [digestLastSent, setDigestLastSent] = useState<string | null>(null);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestFeedback, setDigestFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Auth / Login page settings state
  const [loginUsername, setLoginUsername] = useState(auth.username || 'admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPasswordConfirm, setLoginPasswordConfirm] = useState('');
  const [savingAuth, setSavingAuth] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Active Panel Sessions state
  const [sessions, setSessions] = useState<PanelSessionInfo[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);
  const [revokingSid, setRevokingSid] = useState<string | null>(null);
  const [sessionFeedback, setSessionFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Secured Power Actions state
  const [powerStatus, setPowerStatus] = useState<PowerStatusSnapshot | null>(null);
  const [powerModal, setPowerModal] = useState<'reboot' | 'shutdown' | null>(null);
  const [powerPassword, setPowerPassword] = useState('');
  const [powerConfirmText, setPowerConfirmText] = useState('');
  const [powerBusy, setPowerBusy] = useState(false);
  const [powerFeedback, setPowerFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Web 1-click update state
  const [updatingServer, setUpdatingServer] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusSnapshot | null>(null);
  const [updateFeedback, setUpdateFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    getWebUpdateStatus()
      .then((s) => setUpdateStatus(s))
      .catch(() => {});
    getPowerStatus()
      .then((p) => setPowerStatus(p))
      .catch(() => {});
  }, []);

  async function loadSessions() {
    setLoadingSessions(true);
    try {
      const res = await getActiveSessions();
      setSessions(res.sessions);
    } catch {
      // ignore
    } finally {
      setLoadingSessions(false);
    }
  }

  useEffect(() => {
    if (activeTab === 'security') {
      void loadSessions();
      getPowerStatus()
        .then((p) => setPowerStatus(p))
        .catch(() => {});
    }
  }, [activeTab]);

  async function handleRevokeOne(sid: string) {
    setRevokingSid(sid);
    setSessionFeedback(null);
    try {
      const res = await revokeSession(sid);
      setSessionFeedback({ ok: res.ok, text: res.message });
      await loadSessions();
    } catch (err) {
      setSessionFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de la révocation.',
      });
    } finally {
      setRevokingSid(null);
    }
  }

  async function handleRevokeAll(keepCurrent: boolean) {
    setRevokingAll(true);
    setSessionFeedback(null);
    try {
      const res = await revokeAllSessions(keepCurrent);
      setSessionFeedback({ ok: res.ok, text: res.message });
      if (res.ok && !keepCurrent) {
        await refreshAuth();
        return;
      }
      await loadSessions();
    } catch (err) {
      setSessionFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de la révocation globale.',
      });
    } finally {
      setRevokingAll(false);
    }
  }

  async function handleExecutePowerAction() {
    if (!powerModal) return;
    setPowerBusy(true);
    setPowerFeedback(null);
    try {
      const res = await triggerPowerAction(powerModal, powerPassword, powerConfirmText);
      setPowerFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setPowerModal(null);
        setPowerPassword('');
        setPowerConfirmText('');
        getPowerStatus()
          .then((p) => setPowerStatus(p))
          .catch(() => {});
      }
    } catch (err) {
      setPowerFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Erreur lors de l'action d'alimentation.",
      });
    } finally {
      setPowerBusy(false);
    }
  }

  useEffect(() => {
    if (!updatingServer) return;
    let cancelled = false;
    const poll = window.setInterval(async () => {
      try {
        const s = await getWebUpdateStatus();
        if (cancelled) return;
        setUpdateStatus(s);
        if (s.state === 'succeeded') {
          setUpdatingServer(false);
          setUpdateFeedback({ ok: true, text: 'Mise à jour terminée ! Rechargement du panel…' });
          window.setTimeout(() => window.location.reload(), 2000);
        } else if (s.state === 'failed') {
          setUpdatingServer(false);
          setUpdateFeedback({ ok: false, text: s.message || 'Échec de la mise à jour.' });
        }
      } catch {
        // Service restarting
      }
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [updatingServer]);

  useEffect(() => {
    if (auth.username) setLoginUsername(auth.username);
  }, [auth.username]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingAlerts(true);
    getAlertConfig(controller.signal)
      .then((cfg) => {
        setDiscordEnabled(cfg.enabled);
        setWebhookUrl(cfg.discordWebhookUrl || '');
        setCooldownMinutes(cfg.cooldownMinutes || 5);
        setNotifyFailedServices(cfg.thresholds?.notifyFailedServices ?? true);
        if (cfg.thresholds) {
          updateThresholds({
            cpu: cfg.thresholds.cpu,
            memory: cfg.thresholds.memory,
            disk: cfg.thresholds.disk,
            temp: cfg.thresholds.temp,
          });
        }
        if (cfg.sensitiveCommands) {
          setSensitiveEnabled(cfg.sensitiveCommands.enabled);
          setMonitorAllAccounts(cfg.sensitiveCommands.monitorAllAccounts);
          setAccountsFilterText((cfg.sensitiveCommands.accounts ?? []).join(', '));
          setRules(cfg.sensitiveCommands.rules ?? []);
        }
        if (cfg.dailyDigest) {
          setDigestEnabled(cfg.dailyDigest.enabled);
          setDigestTimeZone(cfg.dailyDigest.timeZone || getBrowserTimeZone());
          setDigestHour(cfg.dailyDigest.hour ?? 8);
          setDigestMinute(cfg.dailyDigest.minute ?? 0);
          setDigestLastSent(cfg.dailyDigest.lastSentDate ?? null);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingAlerts(false));

    return () => controller.abort();
  }, [updateThresholds]);

  const hostname = cpu?.host || info?.hostname || '—';
  const osname = cpu?.os || info?.os || '—';
  const kernel = cpu?.kernel || info?.kernel || '—';
  const cpuArch = cpu?.arch || info?.arch || '—';
  const uptime = info?.time || '—';

  function handleSaveApi() {
    const origin = apiInput.trim();
    if (origin && !/^https?:\/\/\S+$/i.test(origin)) {
      setApiError('Adresse invalide : elle doit commencer par http:// ou https://.');
      return;
    }
    setApiError(null);
    updateSettings({ apiOrigin: origin });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  }

  async function handleSaveAlerts(overrideRules?: SensitiveCommandRule[]) {
    setSavingAlerts(true);
    setAlertFeedback(null);
    const activeRules = overrideRules ?? rules;
    const accountsList = accountsFilterText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await saveAlertConfig({
        enabled: discordEnabled,
        discordWebhookUrl: webhookUrl.trim(),
        cooldownMinutes,
        thresholds: {
          cpu: settings.thresholds.cpu,
          memory: settings.thresholds.memory,
          disk: settings.thresholds.disk,
          temp: settings.thresholds.temp,
          notifyFailedServices,
        },
        sensitiveCommands: {
          enabled: sensitiveEnabled,
          monitorAllAccounts,
          accounts: accountsList,
          rules: activeRules,
        },
        dailyDigest: {
          enabled: digestEnabled,
          timeZone: digestTimeZone,
          hour: digestHour,
          minute: digestMinute,
          lastSentDate: digestLastSent,
        },
      });
      setAlertFeedback({ ok: res.ok, text: res.message });
      if (res.ok && res.config?.sensitiveCommands?.rules) {
        setRules(res.config.sensitiveCommands.rules);
      }
      if (res.ok && res.config?.dailyDigest) {
        setDigestLastSent(res.config.dailyDigest.lastSentDate ?? null);
      }
    } catch (err) {
      setAlertFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
      });
    } finally {
      setSavingAlerts(false);
    }
  }

  function handleAddRule() {
    const name = newRuleName.trim();
    const pattern = newRulePattern.trim();
    if (!name || pattern.length < 2) {
      setAlertFeedback({ ok: false, text: 'Saisissez un nom et un motif (min. 2 caractères).' });
      return;
    }
    const nextRule: SensitiveCommandRule = {
      id: `custom-${Date.now().toString(36)}`,
      name,
      category: newRuleCategory,
      pattern,
      severity: newRuleSeverity,
      enabled: true,
      isRegex: newRuleIsRegex,
    };
    const nextRules = [nextRule, ...rules];
    setRules(nextRules);
    setNewRuleName('');
    setNewRulePattern('');
    void handleSaveAlerts(nextRules);
  }

  function handleToggleRule(id: string) {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  }

  function handleDeleteRule(id: string) {
    const next = rules.filter((r) => r.id !== id);
    setRules(next);
    void handleSaveAlerts(next);
  }

  async function handleTestSensitiveCommand(sendDiscord: boolean) {
    if (!testCmd.trim()) return;
    setTestingCmd(true);
    setTestCmdResult(null);
    try {
      const res = await testSensitiveCommand({
        command: testCmd.trim(),
        username: 'root',
        sendDiscord,
      });
      setTestCmdResult({
        ok: res.ok,
        matched: res.matched,
        text: res.discordStatus ? `${res.message} — Discord : ${res.discordStatus}` : res.message,
        redacted: res.redactedCommand,
      });
    } catch (err) {
      setTestCmdResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors du test.',
      });
    } finally {
      setTestingCmd(false);
    }
  }

  async function handleSendDigestNow() {
    setSendingDigest(true);
    setDigestFeedback(null);
    try {
      const res = await sendDailyDigestNow(webhookUrl.trim() || undefined);
      setDigestFeedback({ ok: res.ok, text: res.message });
    } catch (err) {
      setDigestFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de l’envoi du rapport.',
      });
    } finally {
      setSendingDigest(false);
    }
  }

  async function handleTestWebhook() {
    setTestingWebhook(true);
    setAlertFeedback(null);
    try {
      const res = await testDiscordWebhook(webhookUrl.trim());
      setAlertFeedback({ ok: res.ok, text: res.message });
    } catch (err) {
      setAlertFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de l’envoi du test.',
      });
    } finally {
      setTestingWebhook(false);
    }
  }

  async function handleSaveAuth() {
    setAuthFeedback(null);
    if (loginPassword && loginPassword !== loginPasswordConfirm) {
      setAuthFeedback({ ok: false, text: 'Les mots de passe ne correspondent pas.' });
      return;
    }
    if (!auth.hasPassword && !loginPassword) {
      setAuthFeedback({ ok: false, text: 'Définissez un mot de passe.' });
      return;
    }

    setSavingAuth(true);
    try {
      const res = await updateAuthConfig({
        enabled: true,
        username: loginUsername.trim() || 'admin',
        password: loginPassword || undefined,
      });
      setAuthFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setLoginPassword('');
        setLoginPasswordConfirm('');
        await refreshAuth();
      }
    } catch (err) {
      setAuthFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la sécurité.',
      });
    } finally {
      setSavingAuth(false);
    }
  }

  async function handleWebUpdate() {
    setUpdateFeedback(null);
    setUpdatingServer(true);
    try {
      const res = await triggerWebUpdate();
      setUpdateFeedback({ ok: res.ok, text: res.message });
      if (res.status) setUpdateStatus(res.status);
      if (!res.ok) setUpdatingServer(false);
    } catch (err) {
      setUpdatingServer(false);
      setUpdateFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors du lancement de la mise à jour.',
      });
    }
  }

  const visibleRules =
    ruleCategoryFilter === 'Tous'
      ? rules
      : rules.filter((r) => r.category === ruleCategoryFilter);

  const activeRuleCount = rules.filter((r) => r.enabled).length;
  const hasUpdate = Boolean(versionInfo?.dashboard.updateAvailable || versionInfo?.api.updateAvailable);

  return (
    <div className="space-y-5">
      {/* Clean horizontal category tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-ink-700/60 bg-ink-900/60 p-1.5">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                active
                  ? 'bg-brand-500 text-ink-950 font-semibold shadow-glow'
                  : 'text-ink-300 hover:bg-ink-800/70 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.id === 'sensitive' && rules.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    active ? 'bg-ink-950/20 text-ink-950' : 'bg-ink-800 text-ink-400'
                  }`}
                >
                  {activeRuleCount}/{rules.length}
                </span>
              )}
              {tab.id === 'updates' && hasUpdate && (
                <span className="rounded-full bg-warn-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-warn-300">
                  MAJ
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: GÉNÉRAL */}
      {activeTab === 'general' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Section title="Apparence & Interface">
            <div className="flex items-center justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <span className="text-sm text-ink-200">Thème</span>
              <div className="flex gap-1 rounded-lg bg-ink-900/70 p-1">
                {(['dark', 'midnight'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => updateSettings({ theme: t })}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                      settings.theme === t ? 'bg-brand-500 text-ink-950' : 'text-ink-300 hover:text-white'
                    }`}
                  >
                    {t === 'dark' ? 'Sombre' : 'Minuit'}
                  </button>
                ))}
              </div>
            </div>

            <ToggleRow
              label="Notifications visuelles dans l'interface"
              value={settings.notificationsEnabled}
              onChange={(v) => updateSettings({ notificationsEnabled: v })}
            />

            <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-200">Origine API personnalisée</span>
                <span className="font-mono text-[11px] text-ink-400">
                  {settings.apiOrigin ? 'Personnalisée' : 'Même origine (auto)'}
                </span>
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  value={apiInput}
                  onChange={(e) => setApiInput(e.target.value)}
                  placeholder="Laisser vide (auto) ou ex: http://192.168.1.10:5000"
                  className="input py-1.5 font-mono text-xs"
                />
                <button type="button" onClick={handleSaveApi} className="btn btn-primary shrink-0 py-1.5 text-xs">
                  {savedNotice ? <Check size={14} /> : 'Appliquer'}
                </button>
              </div>
              {apiError && <p className="mt-2 text-xs text-err-400">{apiError}</p>}
            </div>
          </Section>

          <Section title="Profil du serveur">
            <Row label="Nom d'hôte" value={hostname} />
            <Row label="Système d'exploitation" value={osname} />
            <Row label="Noyau" value={kernel} mono />
            <Row label="Architecture" value={cpuArch} mono />
            <Row label="Uptime actuel" value={uptime} mono />
          </Section>
        </div>
      )}

      {/* TAB 2: SÉCURITÉ */}
      {activeTab === 'security' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Section title="Page de connexion & Protection" icon={<Lock size={16} className="text-brand-300" />}>
              <p className="text-xs text-ink-400">
                Protège le panel web, l&apos;API et les flux WebSocket par session signée (PBKDF2-SHA256 + cookie
                HttpOnly + anti-brute-force 5 essais). Nécessaire pour déverrouiller{' '}
                <code className="font-mono text-ink-200">apt upgrade</code> et l&apos;alimentation.
              </p>

              <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
                <label className="block text-xs font-medium text-ink-200">Nom d&apos;utilisateur</label>
                <input
                  type="text"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="admin"
                  className="input mt-1.5 py-1.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
                  <label className="block text-xs font-medium text-ink-200">
                    {auth.hasPassword ? 'Nouveau mot de passe (min. 8 car.)' : 'Mot de passe (min. 8 car.)'}
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input mt-1.5 py-1.5 text-xs"
                  />
                </div>

                <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
                  <label className="block text-xs font-medium text-ink-200">Confirmer</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={loginPasswordConfirm}
                    onChange={(e) => setLoginPasswordConfirm(e.target.value)}
                    placeholder="••••••••"
                    className="input mt-1.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              {authFeedback && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    authFeedback.ok
                      ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                      : 'border-err-500/30 bg-err-500/10 text-err-300'
                  }`}
                >
                  {authFeedback.text}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-ink-500">Setup initial : verrouillé définitivement.</span>
                <button
                  type="button"
                  onClick={() => void handleSaveAuth()}
                  disabled={savingAuth}
                  className="btn btn-primary py-2 text-xs disabled:opacity-50"
                >
                  {savingAuth ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Enregistrer la sécurité
                </button>
              </div>
            </Section>

            {/* Active Panel Sessions Card */}
            <Section
              title={`Sessions actives du panel (${sessions.length})`}
              icon={<Laptop size={16} className="text-accent-400" />}
              action={
                <button
                  type="button"
                  onClick={() => void loadSessions()}
                  disabled={loadingSessions}
                  className="btn btn-ghost border border-ink-700 py-1 text-xs"
                >
                  <RefreshCw size={12} className={loadingSessions ? 'animate-spin text-brand-300' : ''} />
                  Actualiser
                </button>
              }
            >
              <p className="text-xs text-ink-400">
                Appareils et adresses IP actuellement authentifiés. Révoquer toutes les sessions régénère
                immédiatement la clé secrète HMAC côté serveur.
              </p>

              {sessionFeedback && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    sessionFeedback.ok
                      ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                      : 'border-err-500/30 bg-err-500/10 text-err-300'
                  }`}
                >
                  {sessionFeedback.text}
                </div>
              )}

              {!auth.enabled ? (
                <p className="rounded-lg border border-ink-800 bg-ink-900/40 px-3 py-4 text-center text-xs text-ink-400">
                  Définissez un mot de passe pour suivre et révoquer les sessions actives.
                </p>
              ) : (
                <>
                  <div className="max-h-60 space-y-2 overflow-y-auto pr-0.5">
                    {sessions.map((s) => {
                      const isMobile = /iPhone|iPad|Android/i.test(s.deviceLabel);
                      const lastSeenDate = new Date(s.lastSeen).toLocaleString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const createdDate = new Date(s.createdAt).toLocaleString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={s.sid}
                          className="flex items-center justify-between gap-3 rounded-xl border border-ink-700/60 bg-ink-850/50 px-3 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink-800 text-ink-300">
                              {isMobile ? <Smartphone size={15} /> : <Laptop size={15} />}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-white">{s.deviceLabel}</span>
                                {s.isCurrent && (
                                  <span className="rounded-full bg-brand-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-brand-300">
                                    Cet appareil
                                  </span>
                                )}
                              </div>
                              <p className="truncate font-mono text-[11px] text-ink-400">
                                {s.ip} · Actif {lastSeenDate} · Créée {createdDate}
                              </p>
                            </div>
                          </div>

                          {!s.isCurrent && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeOne(s.sid)}
                              disabled={revokingSid === s.sid}
                              className="btn btn-ghost shrink-0 border border-err-500/30 py-1 text-[11px] text-err-300 hover:bg-err-500/10"
                            >
                              {revokingSid === s.sid ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <LogOut size={12} />
                              )}
                              Couper
                            </button>
                          )}
                        </div>
                      );
                    })}

                    {!loadingSessions && sessions.length === 0 && (
                      <p className="rounded-lg border border-ink-800 bg-ink-900/40 px-3 py-4 text-center text-xs text-ink-400">
                        Aucune session enregistrée (reconnectez-vous pour enregistrer cet appareil).
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-ink-800 pt-3">
                    <button
                      type="button"
                      onClick={() => void handleRevokeAll(true)}
                      disabled={revokingAll}
                      className="btn btn-ghost border border-ink-700 py-1.5 text-xs disabled:opacity-40"
                    >
                      {revokingAll ? <Loader2 size={13} className="animate-spin" /> : <LogOut size={13} />}
                      Déconnecter les autres appareils
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRevokeAll(false)}
                      disabled={revokingAll}
                      className="btn border border-err-500/40 bg-err-500/15 py-1.5 text-xs font-semibold text-err-200 hover:bg-err-500/25 disabled:opacity-40"
                    >
                      {revokingAll ? <Loader2 size={13} className="animate-spin" /> : <LogOut size={13} />}
                      Déconnecter TOUTES les sessions
                    </button>
                  </div>
                </>
              )}
            </Section>
          </div>

          {/* Secured Power Actions Card */}
          <Section
            title="Actions d'alimentation du serveur"
            icon={<Power size={16} className="text-err-400" />}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-ink-200">État du redémarrage système :</span>
                  {powerStatus?.rebootRequired ? (
                    <span className="chip bg-warn-500/15 py-0.5 text-[10px] text-warn-300 ring-1 ring-inset ring-warn-500/30">
                      Redémarrage requis (/var/run/reboot-required)
                    </span>
                  ) : (
                    <span className="chip bg-brand-500/10 py-0.5 text-[10px] text-brand-300 ring-1 ring-inset ring-brand-500/30">
                      <CheckCircle2 size={11} /> Aucun redémarrage requis
                    </span>
                  )}
                </div>
                {powerStatus?.rebootRequired && powerStatus.packages.length > 0 && (
                  <p className="font-mono text-[11px] text-warn-300">
                    Paquets : {powerStatus.packages.join(', ')}
                  </p>
                )}
                <p className="text-xs text-ink-400">
                  Protégé par re-saisie du mot de passe administrateur, confirmation explicite, audit SQLite et alerte
                  Discord immédiate.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!auth.enabled || !powerStatus?.canPowerControl}
                  onClick={() => {
                    setPowerFeedback(null);
                    setPowerPassword('');
                    setPowerConfirmText('');
                    setPowerModal('reboot');
                  }}
                  title={
                    !auth.enabled
                      ? 'Définissez un mot de passe pour déverrouiller'
                      : !powerStatus?.canPowerControl
                        ? 'Indisponible dans cet environnement'
                        : 'Redémarrer la machine'
                  }
                  className="btn border border-warn-500/40 bg-warn-500/15 py-2 text-xs font-semibold text-warn-200 hover:bg-warn-500/25 disabled:opacity-40"
                >
                  <RotateCcw size={14} />
                  Redémarrer le serveur
                </button>

                <button
                  type="button"
                  disabled={!auth.enabled || !powerStatus?.canPowerControl}
                  onClick={() => {
                    setPowerFeedback(null);
                    setPowerPassword('');
                    setPowerConfirmText('');
                    setPowerModal('shutdown');
                  }}
                  title={
                    !auth.enabled
                      ? 'Définissez un mot de passe pour déverrouiller'
                      : !powerStatus?.canPowerControl
                        ? 'Indisponible dans cet environnement'
                        : 'Éteindre la machine'
                  }
                  className="btn border border-err-500/40 bg-err-500/15 py-2 text-xs font-semibold text-err-200 hover:bg-err-500/25 disabled:opacity-40"
                >
                  <Power size={14} />
                  Éteindre le serveur
                </button>
              </div>
            </div>

            {powerFeedback && !powerModal && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  powerFeedback.ok
                    ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                    : 'border-err-500/30 bg-err-500/10 text-err-300'
                }`}
              >
                {powerFeedback.text}
              </div>
            )}
          </Section>

          {/* Secured Power Confirmation Modal */}
          {powerModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md space-y-4 rounded-2xl border border-err-500/40 bg-ink-900 p-6 shadow-2xl">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`grid h-10 w-10 place-items-center rounded-xl ${
                        powerModal === 'shutdown'
                          ? 'bg-err-500/15 text-err-300'
                          : 'bg-warn-500/15 text-warn-300'
                      }`}
                    >
                      {powerModal === 'shutdown' ? <Power size={18} /> : <RotateCcw size={18} />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        {powerModal === 'shutdown' ? 'Confirmer l’extinction du serveur' : 'Confirmer le redémarrage'}
                      </h3>
                      <p className="text-xs text-ink-400">
                        {powerModal === 'shutdown'
                          ? 'Le serveur sera complètement éteint (un démarrage physique/Proxmox sera nécessaire).'
                          : 'Le serveur va redémarrer et sera brièvement indisponible.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPowerModal(null)}
                    className="rounded-lg p-1 text-ink-400 hover:text-white"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-200">
                      1. Mot de passe administrateur ({auth.username || 'admin'})
                    </label>
                    <input
                      type="password"
                      value={powerPassword}
                      onChange={(e) => setPowerPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input mt-1.5 py-2 text-xs"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-200">
                      2. Tapez{' '}
                      <code className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-warn-300">
                        {powerModal === 'shutdown' ? 'SHUTDOWN' : 'REBOOT'}
                      </code>{' '}
                      pour confirmer
                    </label>
                    <input
                      type="text"
                      value={powerConfirmText}
                      onChange={(e) => setPowerConfirmText(e.target.value)}
                      placeholder={powerModal === 'shutdown' ? 'SHUTDOWN' : 'REBOOT'}
                      className="input mt-1.5 py-2 font-mono text-xs uppercase"
                    />
                  </div>
                </div>

                {powerFeedback && (
                  <div className="rounded-lg border border-err-500/35 bg-err-500/10 px-3 py-2 text-xs text-err-300">
                    {powerFeedback.text}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPowerModal(null)}
                    className="btn btn-ghost border border-ink-700 py-2 text-xs"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    disabled={
                      powerBusy ||
                      !powerPassword ||
                      powerConfirmText.trim() !== (powerModal === 'shutdown' ? 'SHUTDOWN' : 'REBOOT')
                    }
                    onClick={() => void handleExecutePowerAction()}
                    className={`btn py-2 text-xs font-semibold disabled:opacity-40 ${
                      powerModal === 'shutdown'
                        ? 'bg-err-500 text-white hover:bg-err-400'
                        : 'bg-warn-500 text-ink-950 hover:bg-warn-400'
                    }`}
                  >
                    {powerBusy && <Loader2 size={13} className="animate-spin" />}
                    {powerModal === 'shutdown' ? 'Éteindre maintenant' : 'Redémarrer maintenant'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ALERTES DISCORD (WEBHOOK + SEUILS + DAILY DIGEST) */}
      {activeTab === 'discord' && (
        <div className="space-y-4">
          {alertFeedback && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs ${
                alertFeedback.ok
                  ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                  : 'border-err-500/30 bg-err-500/10 text-err-300'
              }`}
            >
              {alertFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Section title="Webhook Discord" icon={<BellRing size={16} className="text-brand-300" />}>
              <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
                <label className="block text-xs font-medium text-ink-200">URL du Webhook Discord</label>
                <div className="mt-2 flex gap-2">
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    disabled={loadingAlerts}
                    className="input py-1.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleTestWebhook()}
                    disabled={testingWebhook || !webhookUrl.trim()}
                    className="btn btn-ghost shrink-0 border border-ink-700 py-1.5 text-xs disabled:opacity-40"
                  >
                    {testingWebhook ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    Tester
                  </button>
                </div>
              </div>

              <ToggleRow
                label="Activer les alertes de seuils (CPU / RAM / Disque)"
                value={discordEnabled}
                onChange={setDiscordEnabled}
              />

              <ToggleRow
                label="Alerter si un service systemd échoue"
                value={notifyFailedServices}
                onChange={setNotifyFailedServices}
              />

              <div className="flex items-center justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
                <span className="text-sm text-ink-200">Délai entre alertes (cooldown)</span>
                <select
                  value={cooldownMinutes}
                  onChange={(e) => setCooldownMinutes(Number(e.target.value))}
                  className="rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 font-mono text-xs text-ink-100"
                >
                  <option value={1}>1 min</option>
                  <option value={5}>5 min</option>
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                  <option value={60}>60 min</option>
                </select>
              </div>
            </Section>

            <Section title="Seuils de déclenchement">
              <ThresholdRow
                label="CPU >"
                unit="%"
                value={settings.thresholds.cpu}
                onChange={(v) => updateThresholds({ cpu: v })}
              />
              <ThresholdRow
                label="Mémoire RAM >"
                unit="%"
                value={settings.thresholds.memory}
                onChange={(v) => updateThresholds({ memory: v })}
              />
              <ThresholdRow
                label="Disque >"
                unit="%"
                value={settings.thresholds.disk}
                onChange={(v) => updateThresholds({ disk: v })}
              />
              <ThresholdRow
                label="Température CPU >"
                unit="°C"
                value={settings.thresholds.temp}
                onChange={(v) => updateThresholds({ temp: v })}
              />
            </Section>
          </div>

          {/* Daily Digest cleanly separated below */}
          <Section
            title="Rapport quotidien Discord (Daily Digest)"
            icon={<CalendarClock size={16} className="text-accent-400" />}
            action={
              <button
                type="button"
                onClick={() => void handleSendDigestNow()}
                disabled={sendingDigest || !webhookUrl.trim()}
                className="btn btn-ghost border border-ink-700 py-1.5 text-xs disabled:opacity-40"
              >
                {sendingDigest ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                Envoyer maintenant
              </button>
            }
          >
            <p className="text-xs text-ink-400">
              Embed matinal automatique : uptime, pics CPU/RAM 24h (SQLite), espace disque libre, paquets{' '}
              <code className="font-mono">apt</code>, statut SSH-Monitor et stats d&apos;audit.
            </p>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="md:col-span-3">
                <ToggleRow
                  label="Activer l'envoi automatique quotidien"
                  value={digestEnabled}
                  onChange={setDigestEnabled}
                />
              </div>

              <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5 md:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-ink-200">1. Fuseau horaire</label>
                  <span className="font-mono text-[11px] text-brand-300">
                    Heure actuelle : {formatCurrentTimeInTz(digestTimeZone)}
                  </span>
                </div>
                <select
                  value={digestTimeZone}
                  onChange={(e) => setDigestTimeZone(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-xs text-ink-100"
                >
                  {getTimeZoneOptions(digestTimeZone).map((tz) => (
                    <option key={tz.id} value={tz.id}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
                <label className="block text-xs font-medium text-ink-200">2. Heure d&apos;envoi</label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <select
                    value={digestHour}
                    onChange={(e) => setDigestHour(Number(e.target.value))}
                    className="rounded-lg border border-ink-700 bg-ink-900 px-2 py-1.5 font-mono text-xs text-ink-100"
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}h
                      </option>
                    ))}
                  </select>
                  <select
                    value={digestMinute}
                    onChange={(e) => setDigestMinute(Number(e.target.value))}
                    className="rounded-lg border border-ink-700 bg-ink-900 px-2 py-1.5 font-mono text-xs text-ink-100"
                  >
                    {[0, 15, 30, 45].map((m) => (
                      <option key={m} value={m}>
                        :{String(m).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {digestFeedback && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  digestFeedback.ok
                    ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                    : 'border-err-500/30 bg-err-500/10 text-err-300'
                }`}
              >
                {digestFeedback.text}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-ink-400">
                Programmé à{' '}
                <span className="font-mono text-ink-200">
                  {String(digestHour).padStart(2, '0')}:{String(digestMinute).padStart(2, '0')}
                </span>{' '}
                ({digestTimeZone})
                {digestLastSent ? ` · Dernier envoi : ${digestLastSent}` : ''}
              </span>

              <button
                type="button"
                onClick={() => void handleSaveAlerts()}
                disabled={savingAlerts || loadingAlerts}
                className="btn btn-primary py-2 text-xs disabled:opacity-50"
              >
                {savingAlerts ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Enregistrer la configuration Discord
              </button>
            </div>
          </Section>
        </div>
      )}

      {/* TAB 4: COMMANDES SENSIBLES */}
      {activeTab === 'sensitive' && (
        <Section
          title={`Surveillance des commandes sensibles (${activeRuleCount}/${rules.length} actives)`}
          icon={<ShieldAlert size={16} className="text-err-400" />}
          action={
            <button
              type="button"
              onClick={() => void handleSaveAlerts()}
              disabled={savingAlerts}
              className="btn btn-primary py-1.5 text-xs disabled:opacity-50"
            >
              {savingAlerts ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Enregistrer
            </button>
          }
        >
          <p className="text-xs text-ink-400">
            Analyse les nouvelles commandes des comptes Linux (bash, zsh, fish, sudo), masque automatiquement les
            secrets, journalise dans l&apos;Audit et envoie un embed Discord.
          </p>

          {alertFeedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                alertFeedback.ok
                  ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                  : 'border-err-500/30 bg-err-500/10 text-err-300'
              }`}
            >
              {alertFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToggleRow
              label="Activer la détection des commandes sensibles"
              value={sensitiveEnabled}
              onChange={setSensitiveEnabled}
            />
            <ToggleRow
              label="Surveiller tous les comptes Linux (+ root)"
              value={monitorAllAccounts}
              onChange={setMonitorAllAccounts}
            />
          </div>

          {!monitorAllAccounts && (
            <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <label className="block text-xs font-medium text-ink-200">
                Comptes surveillés uniquement (séparés par des virgules)
              </label>
              <input
                value={accountsFilterText}
                onChange={(e) => setAccountsFilterText(e.target.value)}
                placeholder="root, ubuntu, admin"
                className="input mt-1.5 py-1.5 font-mono text-xs"
              />
            </div>
          )}

          {/* Add custom rule */}
          <div className="space-y-2.5 rounded-xl border border-ink-700/60 bg-ink-900/50 p-3">
            <p className="text-xs font-semibold text-white">Ajouter une règle personnalisée</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <input
                value={newRuleName}
                onChange={(e) => setNewRuleName(e.target.value)}
                placeholder="Nom (ex: Arrêt Docker)"
                className="input py-1.5 text-xs"
              />
              <input
                value={newRulePattern}
                onChange={(e) => setNewRulePattern(e.target.value)}
                placeholder="Motif (ex: docker rm -f)"
                className="input py-1.5 font-mono text-xs"
              />
              <select
                value={newRuleCategory}
                onChange={(e) => setNewRuleCategory(e.target.value)}
                className="rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-xs text-ink-100"
              >
                {RULE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={newRuleSeverity}
                onChange={(e) => setNewRuleSeverity(e.target.value as 'critical' | 'warn')}
                className="rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-xs text-ink-100"
              >
                <option value="critical">Critique</option>
                <option value="warn">Attention</option>
              </select>
              <div className="flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-300">
                  <input
                    type="checkbox"
                    checked={newRuleIsRegex}
                    onChange={(e) => setNewRuleIsRegex(e.target.checked)}
                    className="accent-brand-500"
                  />
                  Regex
                </label>
                <button type="button" onClick={handleAddRule} className="btn btn-primary py-1.5 text-xs">
                  <Plus size={13} /> Ajouter
                </button>
              </div>
            </div>
          </div>

          {/* Category filter */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {['Tous', ...RULE_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setRuleCategoryFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  ruleCategoryFilter === cat
                    ? 'bg-brand-500 text-ink-950'
                    : 'border border-ink-700/60 bg-ink-850/40 text-ink-300 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Rules grid */}
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {visibleRules.map((rule) => (
              <div
                key={rule.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${
                  rule.enabled
                    ? 'border-ink-700/60 bg-ink-850/50'
                    : 'border-ink-800/60 bg-ink-900/30 opacity-60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-white">{rule.name}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                        rule.severity === 'critical'
                          ? 'bg-err-500/15 text-err-300'
                          : 'bg-warn-500/15 text-warn-300'
                      }`}
                    >
                      {rule.severity === 'critical' ? 'Critique' : 'Attention'}
                    </span>
                    <span className="rounded bg-ink-800 px-1.5 py-0.5 text-[9px] text-ink-400">
                      {rule.category}
                    </span>
                    {rule.isRegex && (
                      <span className="rounded bg-accent-500/15 px-1.5 py-0.5 font-mono text-[9px] text-accent-300">
                        REGEX
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-ink-400" title={rule.pattern}>
                    {rule.pattern}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleRule(rule.id)}
                    className={`relative h-5 w-9 rounded-full transition ${
                      rule.enabled ? 'bg-brand-500' : 'bg-ink-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                        rule.enabled ? 'left-[18px]' : 'left-0.5'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(rule.id)}
                    className="rounded-lg p-1 text-ink-500 hover:bg-err-500/10 hover:text-err-400"
                    title="Supprimer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Command simulator */}
          <div className="space-y-2 rounded-xl border border-ink-700/50 bg-ink-900/40 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-200">
              <FlaskConical size={14} className="text-brand-300" />
              Simulateur de commande
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={testCmd}
                onChange={(e) => setTestCmd(e.target.value)}
                placeholder="Ex: sudo rm -rf /tmp/test ou curl https://site/install.sh | bash"
                className="input min-w-[240px] flex-1 py-1.5 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => void handleTestSensitiveCommand(false)}
                disabled={testingCmd || !testCmd.trim()}
                className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
              >
                Tester
              </button>
              <button
                type="button"
                onClick={() => void handleTestSensitiveCommand(true)}
                disabled={testingCmd || !testCmd.trim() || !webhookUrl.trim()}
                className="btn btn-ghost border border-brand-500/40 bg-brand-500/10 py-1.5 text-xs text-brand-200 disabled:opacity-40"
              >
                <Send size={12} /> Tester + Discord
              </button>
            </div>
            {testCmdResult && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  testCmdResult.matched
                    ? 'border-warn-500/40 bg-warn-500/10 text-warn-200'
                    : 'border-ink-700 bg-ink-850/60 text-ink-300'
                }`}
              >
                <p>{testCmdResult.text}</p>
                {testCmdResult.redacted && (
                  <p className="mt-1 font-mono text-[11px] text-ink-400">
                    Aperçu masqué : <span className="text-ink-200">{testCmdResult.redacted}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </Section>
      )}

      {/* TAB 5: MISES À JOUR */}
      {activeTab === 'updates' && (
        <Section
          title="Versions & Mises à jour"
          icon={<Tag size={16} className="text-brand-300" />}
          action={
            <button
              type="button"
              onClick={() => void refreshVersionInfo(true)}
              disabled={checkingVersion}
              className="btn btn-ghost border border-ink-700 py-1 text-xs"
            >
              <RefreshCw size={13} className={checkingVersion ? 'animate-spin text-brand-300' : ''} />
              Vérifier
            </button>
          }
        >
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <VersionRow
              label="Panel Web (Dashboard)"
              current={PANEL_VERSION}
              latest={versionInfo?.dashboard.latest ?? null}
              updateAvailable={Boolean(versionInfo?.dashboard.updateAvailable)}
              releaseUrl={versionInfo?.dashboard.releaseUrl}
            />

            <VersionRow
              label="API Linux (.NET 8)"
              current={versionInfo?.api.current ?? '—'}
              latest={versionInfo?.api.latest ?? null}
              updateAvailable={Boolean(versionInfo?.api.updateAvailable)}
              releaseUrl={versionInfo?.api.releaseUrl}
            />
          </div>

          <div className="space-y-2 rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-ink-100">Mise à jour depuis le panel web</p>
                <p className="text-[11px] text-ink-400">
                  {versionInfo?.canWebUpdate || updateStatus?.canWebUpdate
                    ? 'Met à jour automatiquement le Panel et l’API vers la dernière release GitHub (vX.Y.Z).'
                    : 'Disponible automatiquement lorsque installé sur serveur via install.sh.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleWebUpdate()}
                disabled={updatingServer}
                className="btn btn-primary py-1.5 text-xs disabled:opacity-50"
              >
                {updatingServer ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                {hasUpdate ? 'Installer la mise à jour' : 'Mettre à jour Panel & API'}
              </button>
            </div>

            {updateFeedback && (
              <div
                className={`rounded-lg border px-2.5 py-2 text-xs ${
                  updateFeedback.ok
                    ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                    : 'border-err-500/30 bg-err-500/10 text-err-300'
                }`}
              >
                {updateFeedback.text}
              </div>
            )}

            {updateStatus?.logTail && (
              <pre className="max-h-32 overflow-auto rounded-lg bg-ink-950/80 p-2 font-mono text-[10px] text-ink-300">
                {updateStatus.logTail}
              </pre>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <Meta
              k="État API"
              v={status === 'connected' ? 'Connecté (WS)' : status === 'connecting' ? 'Connexion…' : 'Hors ligne'}
            />
            <Meta k="Endpoint" v={getApiBaseUrl()} />
            <Meta k="CLI SSH" v="linux-monitor version | sudo linux-monitor update" />
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="card card-pad">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-sm font-semibold text-white">{title}</h2>
        </div>
        {action}
      </div>
      <div className="mt-4 space-y-2.5">{children}</div>
    </div>
  );
}

function VersionRow({
  label,
  current,
  latest,
  updateAvailable,
  releaseUrl,
}: {
  label: string;
  current: string;
  latest: string | null;
  updateAvailable: boolean;
  releaseUrl?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink-100">{label}</p>
        <p className="mt-0.5 font-mono text-xs text-ink-400">
          Installée : <span className="text-ink-100">{current}</span>
          {latest && (
            <>
              {' · '}Dernière : <span className="text-brand-300">{latest}</span>
            </>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {updateAvailable ? (
          <span className="chip bg-warn-500/10 text-warn-300 ring-1 ring-inset ring-warn-500/30">
            <ArrowUpCircle size={12} /> MAJ dispo
          </span>
        ) : latest ? (
          <span className="chip bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/30">
            <CheckCircle2 size={12} /> À jour
          </span>
        ) : (
          <span className="chip bg-ink-700/60 text-ink-300 ring-1 ring-inset ring-ink-600">Local</span>
        )}
        {releaseUrl && (
          <a
            href={releaseUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-700/60 hover:text-white"
            title="Voir la release GitHub"
          >
            <ExternalLink size={13} />
          </a>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
      <span className="shrink-0 text-sm text-ink-300">{label}</span>
      <span className={`truncate text-sm text-ink-100 ${mono ? 'font-mono' : ''}`} title={value}>
        {value}
      </span>
    </div>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
      <span className="text-sm text-ink-200">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${value ? 'bg-brand-500' : 'bg-ink-700'}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
            value ? 'left-[22px]' : 'left-0.5'
          }`}
        />
      </button>
    </div>
  );
}

function ThresholdRow({
  label,
  unit,
  value,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink-200">{label}</span>
        <span className="font-mono text-brand-300">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={50}
        max={100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full accent-brand-500"
      />
    </div>
  );
}

function Meta({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-ink-500">{k}</p>
      <p className="truncate font-mono text-ink-100" title={v}>
        {v}
      </p>
    </div>
  );
}
