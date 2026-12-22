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
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import type { Route } from '../lib/router';
import {
  getAlertConfig,
  getApiBaseUrl,
  getWebUpdateStatus,
  PANEL_VERSION,
  saveAlertConfig,
  sendDailyDigestNow,
  testDiscordWebhook,
  testSensitiveCommand,
  triggerWebUpdate,
  updateAuthConfig,
  type SensitiveCommandRule,
  type UpdateStatusSnapshot,
} from '../lib/apiService';
import { formatCurrentTimeInTz, getBrowserTimeZone, getTimeZoneOptions } from '../lib/timezones';

const RULE_CATEGORIES = ['Destruction', 'Comptes & Droits', 'Élévation', 'Réseau & Pare-feu', 'Système', 'Personnalisé'];

export function SettingsPage({ navigate }: { navigate?: (r: Route) => void }) {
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

  const [apiInput, setApiInput] = useState(settings.apiOrigin);
  const [savedNotice, setSavedNotice] = useState(false);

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
  const [loginEnabled, setLoginEnabled] = useState(auth.enabled);
  const [loginUsername, setLoginUsername] = useState(auth.username || 'admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPasswordConfirm, setLoginPasswordConfirm] = useState('');
  const [savingAuth, setSavingAuth] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Web 1-click update state
  const [updatingServer, setUpdatingServer] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusSnapshot | null>(null);
  const [updateFeedback, setUpdateFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    getWebUpdateStatus()
      .then((s) => setUpdateStatus(s))
      .catch(() => {});
  }, []);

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

  useEffect(() => {
    setLoginEnabled(auth.enabled);
    if (auth.username) setLoginUsername(auth.username);
  }, [auth.enabled, auth.username]);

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
    updateSettings({ apiOrigin: apiInput.trim() });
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
    if (loginEnabled && !auth.hasPassword && !loginPassword) {
      setAuthFeedback({
        ok: false,
        text: 'Définissez un mot de passe pour activer la page de connexion.',
      });
      return;
    }

    setSavingAuth(true);
    try {
      const res = await updateAuthConfig({
        enabled: loginEnabled,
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

  const visibleRules =
    ruleCategoryFilter === 'Tous'
      ? rules
      : rules.filter((r) => r.category === ruleCategoryFilter);

  const activeRuleCount = rules.filter((r) => r.enabled).length;

  return (
    <div className="space-y-5">
      {/* Banner to launch/rerun the Phone-style Setup Wizard */}
      {navigate && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-500/30 bg-gradient-to-r from-brand-500/10 via-ink-900/70 to-accent-500/10 px-5 py-4">
          <div className="flex items-center gap-3.5">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300 ring-1 ring-inset ring-brand-500/30">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Assistant de configuration guidée</h2>
              <p className="mt-0.5 text-xs text-ink-300">
                Configure ou revois en un seul parcours fluide l&apos;apparence, la connexion, Discord, les commandes
                sensibles, le rapport quotidien et les modules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('setup')}
            className="btn btn-primary shrink-0 rounded-xl py-2 text-xs font-semibold"
          >
            <Sparkles size={14} />
            Ouvrir l&apos;assistant
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Profil système">
          <Row label="Nom d'hôte" value={hostname} />
          <Row label="Système d'exploitation" value={osname} />
          <Row label="Noyau" value={kernel} mono />
          <Row label="Architecture" value={cpuArch} mono />
          <Row label="Uptime actuel" value={uptime} mono />
        </Section>

        <Section title="Préférences d'affichage & API">
          <ToggleRow
            label="Notifications dans l'interface"
            value={settings.notificationsEnabled}
            onChange={(v) => updateSettings({ notificationsEnabled: v })}
          />

          <div className="flex items-center justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
            <span className="text-sm text-ink-200">Thème</span>
            <div className="flex gap-1 rounded-lg bg-ink-900/70 p-1">
              {(['dark', 'midnight'] as const).map((t) => (
                <button
                  key={t}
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
                placeholder="Laisser vide pour même origine (ex: http://192.168.1.10:5000)"
                className="input py-1.5 font-mono text-xs"
              />
              <button onClick={handleSaveApi} className="btn btn-primary shrink-0 py-1.5 text-xs">
                {savedNotice ? <Check size={14} /> : 'Appliquer'}
              </button>
            </div>
          </div>
        </Section>

        <Section
          title="Sécurité & Page de connexion"
          icon={<Lock size={16} className="text-brand-300" />}
        >
          <p className="text-xs text-ink-400">
            Activez une page de connexion protégée par session signée côté API (PBKDF2-SHA256 + anti-brute-force).
            Requis pour déverrouiller <code className="font-mono">apt upgrade</code> depuis le panel.
          </p>

          <ToggleRow
            label="Activer la page de connexion"
            value={loginEnabled}
            onChange={setLoginEnabled}
          />

          <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
            <label className="block text-xs font-medium text-ink-200">Nom d&apos;utilisateur</label>
            <input
              type="text"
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

          <div className="pt-1">
            <button
              onClick={() => void handleSaveAuth()}
              disabled={savingAuth}
              className="btn btn-primary py-2 text-xs disabled:opacity-50"
            >
              {savingAuth ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Enregistrer la sécurité
            </button>
          </div>
        </Section>

        <Section
          title="Notifications Discord (Webhook Embed)"
          icon={<BellRing size={16} className="text-brand-300" />}
        >
          <p className="text-xs text-ink-400">
            Configurez un webhook Discord pour recevoir les alertes seuils, les commandes sensibles et le rapport
            quotidien, même lorsque le panel est fermé.
          </p>

          <ToggleRow
            label="Activer les alertes seuils (CPU/RAM/Disque)"
            value={discordEnabled}
            onChange={setDiscordEnabled}
          />

          <ToggleRow
            label="Alerter si un service échoue"
            value={notifyFailedServices}
            onChange={setNotifyFailedServices}
          />

          <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
            <label className="block text-xs font-medium text-ink-200">URL du Webhook Discord</label>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              disabled={loadingAlerts}
              className="input mt-2 py-1.5 font-mono text-xs"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
            <span className="text-sm text-ink-200">Délai entre alertes (cooldown)</span>
            <select
              value={cooldownMinutes}
              onChange={(e) => setCooldownMinutes(Number(e.target.value))}
              className="rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 font-mono text-xs text-ink-100 focus:border-brand-500 focus:outline-none"
            >
              <option value={1}>1 min</option>
              <option value={5}>5 min</option>
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
              <option value={60}>60 min</option>
            </select>
          </div>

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

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => void handleSaveAlerts()}
              disabled={savingAlerts || loadingAlerts}
              className="btn btn-primary py-2 text-xs disabled:opacity-50"
            >
              {savingAlerts ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Enregistrer tout (Discord & règles)
            </button>

            <button
              onClick={() => void handleTestWebhook()}
              disabled={testingWebhook || !webhookUrl.trim()}
              className="btn btn-ghost border border-ink-700 py-2 text-xs disabled:opacity-40"
            >
              {testingWebhook ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Embed de test
            </button>
          </div>
        </Section>

        {/* Daily Digest Card */}
        <Section
          title="Rapport quotidien Discord (Daily Digest)"
          icon={<CalendarClock size={16} className="text-accent-400" />}
        >
          <p className="text-xs text-ink-400">
            Reçoit chaque matin un embed récapitulatif : uptime, pics CPU/RAM 24h (SQLite), disque libre, paquets{' '}
            <code className="font-mono">apt</code> en attente, alertes SSH-Monitor et tentatives de connexion échouées.
          </p>

          <ToggleRow
            label="Activer le rapport quotidien automatique"
            value={digestEnabled}
            onChange={setDigestEnabled}
          />

          <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-ink-200">1. Fuseau horaire</label>
              <span className="font-mono text-[11px] text-brand-300">
                Heure actuelle : {formatCurrentTimeInTz(digestTimeZone)}
              </span>
            </div>
            <select
              value={digestTimeZone}
              onChange={(e) => setDigestTimeZone(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-xs text-ink-100 focus:border-brand-500 focus:outline-none"
            >
              {getTimeZoneOptions(digestTimeZone).map((tz) => (
                <option key={tz.id} value={tz.id}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <label className="block text-xs font-medium text-ink-200">2. Heure d&apos;envoi</label>
              <select
                value={digestHour}
                onChange={(e) => setDigestHour(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 font-mono text-xs text-ink-100"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}h
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <label className="block text-xs font-medium text-ink-200">Minute</label>
              <select
                value={digestMinute}
                onChange={(e) => setDigestMinute(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 font-mono text-xs text-ink-100"
              >
                {[0, 15, 30, 45].map((m) => (
                  <option key={m} value={m}>
                    :{String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-[11px] text-ink-400">
            Programmé chaque jour à{' '}
            <span className="font-mono text-ink-200">
              {String(digestHour).padStart(2, '0')}:{String(digestMinute).padStart(2, '0')}
            </span>{' '}
            ({digestTimeZone})
            {digestLastSent && (
              <>
                {' · '}Dernier envoi : <span className="font-mono text-brand-300">{digestLastSent}</span>
              </>
            )}
          </p>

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

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleSaveAlerts()}
              disabled={savingAlerts}
              className="btn btn-primary py-2 text-xs disabled:opacity-50"
            >
              {savingAlerts ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Enregistrer l&apos;horaire
            </button>
            <button
              type="button"
              onClick={() => void handleSendDigestNow()}
              disabled={sendingDigest || !webhookUrl.trim()}
              className="btn btn-ghost border border-ink-700 py-2 text-xs disabled:opacity-40"
            >
              {sendingDigest ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Envoyer le rapport maintenant
            </button>
          </div>
        </Section>

        <Section title="Alertes & seuils">
          <ThresholdRow
            label="CPU >"
            unit="%"
            value={settings.thresholds.cpu}
            onChange={(v) => updateThresholds({ cpu: v })}
          />
          <ThresholdRow
            label="Mémoire >"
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
            label="Température >"
            unit="°C"
            value={settings.thresholds.temp}
            onChange={(v) => updateThresholds({ temp: v })}
          />
          <p className="pt-1 text-[11px] text-ink-400">
            Cliquez sur « Enregistrer tout » dans la section Discord pour synchroniser ces seuils côté serveur.
          </p>
        </Section>
      </div>

      {/* Full-width Sensitive Commands Alert Manager */}
      <Section
        title={`Alertes Discord sur commandes sensibles (${activeRuleCount}/${rules.length} règles actives)`}
        icon={<ShieldAlert size={16} className="text-err-400" />}
        action={
          <button
            type="button"
            onClick={() => void handleSaveAlerts()}
            disabled={savingAlerts}
            className="btn btn-primary py-1.5 text-xs disabled:opacity-50"
          >
            {savingAlerts ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            Enregistrer les règles
          </button>
        }
      >
        <p className="text-xs text-ink-400">
          Surveille en continu le flux <strong>Logs comptes</strong> (bash, zsh, fish et sudo). Dès qu&apos;une
          commande correspond à une règle active, les mots de passe / tokens sont automatiquement masqués, l&apos;événement
          est enregistré dans le <strong>Journal d&apos;audit</strong> et un embed Discord est envoyé.
        </p>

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
        <div className="rounded-xl border border-ink-700/60 bg-ink-900/50 p-3 space-y-2.5">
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
              <option value="critical">Sévérité : Critique</option>
              <option value="warn">Sévérité : Attention</option>
            </select>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs text-ink-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRuleIsRegex}
                  onChange={(e) => setNewRuleIsRegex(e.target.checked)}
                  className="accent-brand-500"
                />
                Regex
              </label>
              <button
                type="button"
                onClick={handleAddRule}
                className="btn btn-primary py-1.5 text-xs"
              >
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

        {/* Rules list */}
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
                  title={rule.enabled ? 'Désactiver la règle' : 'Activer la règle'}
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
                  title="Supprimer cette règle"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Command tester */}
        <div className="rounded-xl border border-ink-700/50 bg-ink-900/40 p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-200">
            <FlaskConical size={14} className="text-brand-300" />
            Simulateur de commande (vérifie vos règles enregistrées & le masquage des secrets)
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={testCmd}
              onChange={(e) => setTestCmd(e.target.value)}
              placeholder="Ex: sudo rm -rf /var/tmp/test ou curl https://site/install.sh | bash"
              className="input min-w-[240px] flex-1 py-1.5 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => void handleTestSensitiveCommand(false)}
              disabled={testingCmd || !testCmd.trim()}
              className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
            >
              Tester localement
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

      {/* Versions & Web Updater */}
      <Section
        title="Versions & Mises à jour"
        icon={<Tag size={16} className="text-brand-300" />}
        action={
          <button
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
              onClick={() => void handleWebUpdate()}
              disabled={updatingServer}
              className="btn btn-primary py-1.5 text-xs disabled:opacity-50"
            >
              {updatingServer ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {versionInfo?.api.updateAvailable || versionInfo?.dashboard.updateAvailable
                ? 'Installer la mise à jour'
                : 'Mettre à jour Panel & API'}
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

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
          <Meta
            k="État API"
            v={status === 'connected' ? 'Connecté (WS)' : status === 'connecting' ? 'Connexion…' : 'Hors ligne'}
          />
          <Meta k="Endpoint" v={getApiBaseUrl()} />
          <Meta k="CLI SSH" v="linux-monitor version | sudo linux-monitor update" />
        </div>
      </Section>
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
          <span className="chip bg-ink-700/60 text-ink-300 ring-1 ring-inset ring-ink-600">
            Local
          </span>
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
