import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  LogOut,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Trash2,
  XCircle,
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
  testAlertChannel,
  testDiscordWebhook,
  testSensitiveCommand,
  triggerPowerAction,
  triggerWebUpdate,
  updateAuthConfig,
  type NotificationChannelsConfig,
  type PanelSessionInfo,
  type PowerStatusSnapshot,
  type SensitiveCommandRule,
  type UpdateStatusSnapshot,
} from '../lib/apiService';
import { getBrowserTimeZone } from '../lib/timezones';
import { usePwaInstall } from '../lib/usePwaInstall';
import { CooldownSelect, DigestSchedule, ThresholdSliders } from '../components/AlertFields';
import { ThemePicker } from '../components/ThemePicker';
import {
  Band,
  Button,
  Facts,
  Field,
  Figure,
  IconButton,
  Modal,
  Notice,
  Section,
  Segmented,
  Select,
  SettingRow,
  Status,
  Switch,
  Tag,
} from '../components/ui';

type SettingsTab = 'general' | 'security' | 'discord' | 'sensitive' | 'updates';

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'general', label: 'Général' },
  { id: 'security', label: 'Sécurité' },
  { id: 'discord', label: 'Alertes & Canaux' },
  { id: 'sensitive', label: 'Commandes sensibles' },
  { id: 'updates', label: 'Mises à jour' },
];

const DEFAULT_CHANNELS: NotificationChannelsConfig = {
  telegram: { enabled: false, botToken: '', chatId: '' },
  ntfy: { enabled: false, serverUrl: 'https://ntfy.sh', topic: '', accessToken: '' },
  gotify: { enabled: false, serverUrl: '', appToken: '' },
  genericWebhook: { enabled: false, url: '', authHeader: '' },
};

const RULE_CATEGORIES = [
  'Destruction',
  'Comptes & Droits',
  'Élévation',
  'Réseau & Pare-feu',
  'Système',
  'Personnalisé',
];

type Feedback = { ok: boolean; text: string } | null;

function readTab(): SettingsTab {
  const id = window.location.hash.split('/')[2];
  return TABS.find((tab) => tab.id === id)?.id ?? 'general';
}

function useSettingsTab(): SettingsTab {
  const [tab, setTab] = useState<SettingsTab>(readTab);
  useEffect(() => {
    const onHash = () => setTab(readTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return tab;
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const pad = (n: number) => String(n).padStart(2, '0');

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

  const activeTab = useSettingsTab();
  const { canInstall: canInstallPwa, isInstalled: isPwaInstalled, install: installPwa } = usePwaInstall();
  const [apiInput, setApiInput] = useState(settings.apiOrigin);
  const [savedNotice, setSavedNotice] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [discordEnabled, setDiscordEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [cooldownMinutes, setCooldownMinutes] = useState(5);
  const [notifyFailedServices, setNotifyFailedServices] = useState(true);
  const [channels, setChannels] = useState<NotificationChannelsConfig>(DEFAULT_CHANNELS);
  const [testingChannel, setTestingChannel] = useState<'telegram' | 'ntfy' | 'gotify' | 'webhook' | null>(null);
  const [channelFeedback, setChannelFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [sensitiveEnabled, setSensitiveEnabled] = useState(true);
  const [monitorAllAccounts, setMonitorAllAccounts] = useState(true);
  const [accountsFilterText, setAccountsFilterText] = useState('');
  const [rules, setRules] = useState<SensitiveCommandRule[]>([]);
  const [ruleCategoryFilter, setRuleCategoryFilter] = useState('Tous');

  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleCategory, setNewRuleCategory] = useState('Personnalisé');
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleSeverity, setNewRuleSeverity] = useState<'critical' | 'warn'>('critical');
  const [newRuleIsRegex, setNewRuleIsRegex] = useState(false);

  const [testCmd, setTestCmd] = useState('');
  const [testingCmd, setTestingCmd] = useState(false);
  const [testCmdResult, setTestCmdResult] = useState<{
    ok: boolean;
    matched?: boolean;
    text: string;
    redacted?: string;
  } | null>(null);

  const [digestEnabled, setDigestEnabled] = useState(false);
  const [digestTimeZone, setDigestTimeZone] = useState(getBrowserTimeZone());
  const [digestHour, setDigestHour] = useState(8);
  const [digestMinute, setDigestMinute] = useState(0);
  const [digestLastSent, setDigestLastSent] = useState<string | null>(null);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestFeedback, setDigestFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [loginUsername, setLoginUsername] = useState(auth.username || 'admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPasswordConfirm, setLoginPasswordConfirm] = useState('');
  const [savingAuth, setSavingAuth] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [sessions, setSessions] = useState<PanelSessionInfo[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);
  const [revokingSid, setRevokingSid] = useState<string | null>(null);
  const [sessionFeedback, setSessionFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [powerStatus, setPowerStatus] = useState<PowerStatusSnapshot | null>(null);
  const [powerModal, setPowerModal] = useState<'reboot' | 'shutdown' | null>(null);
  const [powerPassword, setPowerPassword] = useState('');
  const [powerConfirmText, setPowerConfirmText] = useState('');
  const [powerBusy, setPowerBusy] = useState(false);
  const [powerFeedback, setPowerFeedback] = useState<{ ok: boolean; text: string } | null>(null);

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
        // ignore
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
        if (cfg.channels) {
          setChannels({
            telegram: { ...DEFAULT_CHANNELS.telegram, ...cfg.channels.telegram },
            ntfy: { ...DEFAULT_CHANNELS.ntfy, ...cfg.channels.ntfy },
            gotify: { ...DEFAULT_CHANNELS.gotify, ...cfg.channels.gotify },
            genericWebhook: { ...DEFAULT_CHANNELS.genericWebhook, ...cfg.channels.genericWebhook },
          });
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
        channels: {
          telegram: {
            enabled: channels.telegram.enabled,
            botToken: channels.telegram.botToken.trim(),
            chatId: channels.telegram.chatId.trim(),
          },
          ntfy: {
            enabled: channels.ntfy.enabled,
            serverUrl: channels.ntfy.serverUrl.trim() || 'https://ntfy.sh',
            topic: channels.ntfy.topic.trim(),
            accessToken: channels.ntfy.accessToken.trim(),
          },
          gotify: {
            enabled: channels.gotify.enabled,
            serverUrl: channels.gotify.serverUrl.trim(),
            appToken: channels.gotify.appToken.trim(),
          },
          genericWebhook: {
            enabled: channels.genericWebhook.enabled,
            url: channels.genericWebhook.url.trim(),
            authHeader: channels.genericWebhook.authHeader.trim(),
          },
        },
      });
      setAlertFeedback({ ok: res.ok, text: res.message });
      if (res.ok && res.config?.sensitiveCommands?.rules) {
        setRules(res.config.sensitiveCommands.rules);
      }
      if (res.ok && res.config?.dailyDigest) {
        setDigestLastSent(res.config.dailyDigest.lastSentDate ?? null);
      }
      if (res.ok && res.config?.channels) {
        setChannels({
          telegram: { ...DEFAULT_CHANNELS.telegram, ...res.config.channels.telegram },
          ntfy: { ...DEFAULT_CHANNELS.ntfy, ...res.config.channels.ntfy },
          gotify: { ...DEFAULT_CHANNELS.gotify, ...res.config.channels.gotify },
          genericWebhook: { ...DEFAULT_CHANNELS.genericWebhook, ...res.config.channels.genericWebhook },
        });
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

  async function handleTestChannel(channel: 'telegram' | 'ntfy' | 'gotify' | 'webhook') {
    setTestingChannel(channel);
    setChannelFeedback(null);
    try {
      const res = await testAlertChannel(channel, channels);
      setChannelFeedback({ ok: res.ok, text: res.message });
    } catch (err) {
      setChannelFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de l’envoi du test.',
      });
    } finally {
      setTestingChannel(null);
    }
  }

  const activeChannelNames: string[] = [];
  if (webhookUrl.trim()) activeChannelNames.push('Discord');
  if (channels.telegram.enabled && channels.telegram.botToken.trim() && channels.telegram.chatId.trim())
    activeChannelNames.push('Telegram');
  if (channels.ntfy.enabled && channels.ntfy.topic.trim()) activeChannelNames.push('ntfy');
  if (channels.gotify.enabled && channels.gotify.serverUrl.trim() && channels.gotify.appToken.trim())
    activeChannelNames.push('Gotify');
  if (channels.genericWebhook.enabled && channels.genericWebhook.url.trim()) activeChannelNames.push('Webhook');

  const hasAnyAlertChannel = activeChannelNames.length > 0;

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
  const canWebUpdate = Boolean(versionInfo?.canWebUpdate || updateStatus?.canWebUpdate);
  const powerWord = powerModal === 'shutdown' ? 'SHUTDOWN' : 'REBOOT';
  const powerLocked = !auth.enabled
    ? 'Définissez un mot de passe pour déverrouiller ces actions.'
    : !powerStatus?.canPowerControl
      ? 'Indisponible dans cet environnement.'
      : null;

  const openPowerModal = (action: 'reboot' | 'shutdown') => {
    setPowerFeedback(null);
    setPowerPassword('');
    setPowerConfirmText('');
    setPowerModal(action);
  };

  return (
    <>
      <Tabs
        active={activeTab}
        extra={{
          discord: activeChannelNames.length > 0 && (
            <Tag tone="ok">{activeChannelNames.length} actif{activeChannelNames.length > 1 ? 's' : ''}</Tag>
          ),
          sensitive: rules.length > 0 && (
            <span className="text-sm text-fg-3">
              {activeRuleCount}/{rules.length}
            </span>
          ),
          updates: hasUpdate && <Tag tone="warn">MAJ</Tag>,
        }}
      />

      {activeTab === 'general' && (
        <>
          <Section
            title="Application installable (PWA)"
            hint="Installez Linux-Monitor comme une application dédiée sur Windows, macOS, Android ou iOS (fenêtre sans barre d'adresse)."
          >
            {isPwaInstalled ? (
              <Notice tone="ok" icon={CheckCircle2} title="Application installée">
                Vous utilisez actuellement Linux-Monitor en mode application autonome.
              </Notice>
            ) : canInstallPwa ? (
              <SettingRow
                title="Installer sur cet appareil"
                hint="Ajoute un raccourci dans votre menu Démarrer, Dock ou écran d'accueil."
              >
                <Button variant="primary" icon={Download} onClick={() => void installPwa()}>
                  Installer l&apos;application
                </Button>
              </SettingRow>
            ) : (
              <p className="text-sm text-fg-2">
                Sur Chrome / Edge (Windows, macOS, Android), cliquez sur l&apos;icône <strong>Installer</strong> dans la
                barre d&apos;adresse. Sur iOS (Safari), ouvrez <strong>Partager → Sur l&apos;écran d&apos;accueil</strong>.
                <span className="block pt-1 text-xs text-fg-3">
                  Note : l&apos;installation directe nécessite HTTPS ou localhost.
                </span>
              </p>
            )}
          </Section>

          <Section title="Apparence" hint="Ces choix sont enregistrés dans ce navigateur.">
            <ThemePicker value={settings.theme} onChange={(theme) => updateSettings({ theme })} />
            <div className="mt-6 border-t border-line pt-4">
              <SettingRow
                title="Alertes dans le panel"
                hint="La cloche signale les seuils dépassés et les services en échec."
              >
                <Switch
                  checked={settings.notificationsEnabled}
                  onChange={(v) => updateSettings({ notificationsEnabled: v })}
                  label="Afficher les alertes dans le panel"
                />
              </SettingRow>
            </div>
          </Section>

          <Section
            title="Adresse de l'API"
            hint="À remplir seulement si l'API tourne sur une autre machine que le panel."
          >
            <Field
              label="Origine de l'API"
              hint={
                apiError ? (
                  <span className="text-crit-ink">{apiError}</span>
                ) : settings.apiOrigin ? (
                  'Adresse personnalisée. Videz le champ pour revenir à la détection automatique.'
                ) : (
                  'Automatique : le panel utilise le serveur qui l’héberge.'
                )
              }
            >
              <span className="flex gap-2">
                <input
                  value={apiInput}
                  onChange={(e) => setApiInput(e.target.value)}
                  placeholder="http://192.168.1.10:5000"
                  aria-invalid={apiError ? true : undefined}
                  className="input min-w-0 font-mono text-sm"
                />
                <Button icon={savedNotice ? Check : undefined} onClick={handleSaveApi}>
                  {savedNotice ? 'Appliqué' : 'Appliquer'}
                </Button>
              </span>
            </Field>
          </Section>

          <Section title="Ce serveur" hint="Informations lues par l'API.">
            <Facts
              rows={[
                { label: "Nom d'hôte", value: hostname },
                { label: "Système d'exploitation", value: osname },
                { label: 'Noyau', value: kernel },
                { label: 'Architecture', value: cpuArch },
                { label: 'Allumé depuis', value: uptime },
              ]}
            />
          </Section>
        </>
      )}

      {activeTab === 'security' && (
        <>
          <Section
            title="Connexion au panel"
            hint={
              <>
                Protège le panel, l&apos;API et les flux en direct. Le mot de passe est haché (PBKDF2-SHA256), la
                session tient dans un cookie HttpOnly et 5 essais ratés bloquent la connexion. Nécessaire aussi pour{' '}
                <code className="code">apt upgrade</code> et l&apos;alimentation.
              </>
            }
          >
            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <Field label="Nom d'utilisateur" className="sm:col-span-2 sm:max-w-[calc(50%-0.75rem)]">
                <input
                  type="text"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="admin"
                  className="input"
                />
              </Field>
              <Field label={auth.hasPassword ? 'Nouveau mot de passe' : 'Mot de passe'} hint="8 caractères au minimum">
                <input
                  type="password"
                  autoComplete="new-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input"
                />
              </Field>
              <Field label="Confirmer le mot de passe">
                <input
                  type="password"
                  autoComplete="new-password"
                  value={loginPasswordConfirm}
                  onChange={(e) => setLoginPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="input"
                />
              </Field>
            </div>
            <FeedbackNotice value={authFeedback} className="mt-5" />
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button variant="primary" icon={Save} loading={savingAuth} onClick={() => void handleSaveAuth()}>
                Enregistrer
              </Button>
              <p className="text-sm text-fg-2">L&apos;assistant d&apos;installation est verrouillé définitivement.</p>
            </div>
          </Section>

          <Section
            title="Sessions actives"
            hint="Appareils connectés au panel. Tout déconnecter renouvelle aussi la clé secrète du serveur."
            actions={
              <Button small icon={RefreshCw} loading={loadingSessions} onClick={() => void loadSessions()}>
                Actualiser
              </Button>
            }
          >
            <FeedbackNotice value={sessionFeedback} className="mb-5" />
            {!auth.enabled ? (
              <p className="text-fg-2">Définissez un mot de passe pour suivre et couper les sessions.</p>
            ) : (
              <>
                <ul className="max-h-96 overflow-y-auto">
                  {sessions.map((s) => {
                    const DeviceIcon = /iPhone|iPad|Android/i.test(s.deviceLabel) ? Smartphone : Laptop;
                    return (
                      <li
                        key={s.sid}
                        className="flex items-center gap-4 border-t border-line py-3 first:border-t-0 first:pt-0"
                      >
                        <DeviceIcon size={18} className="shrink-0 text-fg-3" />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-medium">
                            {s.deviceLabel}
                            {s.isCurrent && <Tag tone="ok">Cet appareil</Tag>}
                          </p>
                          <p className="mt-0.5 text-sm text-fg-2">
                            {s.ip}, active le {shortDate(s.lastSeen)}, ouverte le {shortDate(s.createdAt)}
                          </p>
                        </div>
                        {!s.isCurrent && (
                          <Button
                            small
                            icon={LogOut}
                            loading={revokingSid === s.sid}
                            onClick={() => void handleRevokeOne(s.sid)}
                          >
                            Couper
                          </Button>
                        )}
                      </li>
                    );
                  })}
                  {!loadingSessions && sessions.length === 0 && (
                    <li className="text-fg-2">
                      Aucune session enregistrée. Reconnectez-vous pour enregistrer cet appareil.
                    </li>
                  )}
                </ul>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
                  <Button icon={LogOut} loading={revokingAll} onClick={() => void handleRevokeAll(true)}>
                    Déconnecter les autres appareils
                  </Button>
                  <Button
                    variant="danger"
                    icon={LogOut}
                    loading={revokingAll}
                    onClick={() => void handleRevokeAll(false)}
                  >
                    Tout déconnecter
                  </Button>
                </div>
              </>
            )}
          </Section>

          <Section
            title="Alimentation"
            hint="Chaque action demande votre mot de passe et une confirmation écrite. Elle est inscrite au journal d'audit et signalée sur Discord."
          >
            {powerStatus?.rebootRequired ? (
              <Notice tone="warn" title="Le système demande un redémarrage">
                {powerStatus.packages.length > 0 && <>Paquets concernés : {powerStatus.packages.join(', ')}</>}
              </Notice>
            ) : (
              <Status tone="ok">Aucun redémarrage requis</Status>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button icon={RotateCcw} disabled={powerLocked !== null} onClick={() => openPowerModal('reboot')}>
                Redémarrer le serveur
              </Button>
              <Button
                variant="danger"
                icon={Power}
                disabled={powerLocked !== null}
                onClick={() => openPowerModal('shutdown')}
              >
                Éteindre le serveur
              </Button>
            </div>
            {powerLocked && <p className="mt-3 text-sm text-fg-2">{powerLocked}</p>}
            {!powerModal && <FeedbackNotice value={powerFeedback} className="mt-5" />}
          </Section>

          {powerModal && (
            <Modal
              keepOpen
              title={powerModal === 'shutdown' ? 'Éteindre le serveur ?' : 'Redémarrer le serveur ?'}
              description={
                powerModal === 'shutdown'
                  ? 'Il faudra le rallumer sur place ou depuis votre hyperviseur (Proxmox, par exemple).'
                  : 'Il sera indisponible le temps du redémarrage.'
              }
              onClose={() => setPowerModal(null)}
            >
              <div className="space-y-5">
                <Field label={`Mot de passe de ${auth.username || 'admin'}`}>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={powerPassword}
                    onChange={(e) => setPowerPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input"
                  />
                </Field>
                <Field
                  label={
                    <>
                      Tapez <code className="code">{powerWord}</code> pour confirmer
                    </>
                  }
                >
                  <input
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={powerConfirmText}
                    onChange={(e) => setPowerConfirmText(e.target.value)}
                    placeholder={powerWord}
                    className="input font-mono"
                  />
                </Field>
                <FeedbackNotice value={powerFeedback} />
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setPowerModal(null)}>
                  Annuler
                </Button>
                <Button
                  variant="danger"
                  icon={powerModal === 'shutdown' ? Power : RotateCcw}
                  loading={powerBusy}
                  disabled={!powerPassword || powerConfirmText.trim() !== powerWord}
                  onClick={() => void handleExecutePowerAction()}
                >
                  {powerModal === 'shutdown' ? 'Éteindre maintenant' : 'Redémarrer maintenant'}
                </Button>
              </div>
            </Modal>
          )}
        </>
      )}

      {activeTab === 'discord' && (
        <>
          <Section
            title="Diffusion multi-canaux simultanée"
            hint="Vous pouvez activer plusieurs canaux en même temps : chaque alerte du panel et de vos modules est envoyée en parallèle sur tous les canaux actifs."
          >
            <div className="flex flex-wrap items-center gap-2">
              {activeChannelNames.length > 0 ? (
                <>
                  <span className="text-sm text-fg-2">Canaux actifs :</span>
                  {activeChannelNames.map((name) => (
                    <Tag key={name} tone="ok">
                      {name}
                    </Tag>
                  ))}
                </>
              ) : (
                <span className="text-sm text-fg-3">
                  Aucun canal configuré pour le moment. Activez Discord, Telegram, ntfy, Gotify et/ou un Webhook ci-dessous.
                </span>
              )}
            </div>
          </Section>

          <Section
            title="Webhook Discord"
            hint="Le salon où arrivent les alertes. L'adresse se crée dans Discord : paramètres du salon, Intégrations, Webhooks."
          >
            <Field label="Adresse du webhook">
              <span className="flex gap-2">
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/…"
                  disabled={loadingAlerts}
                  className="input min-w-0 font-mono text-sm"
                />
                <Button
                  icon={Send}
                  loading={testingWebhook}
                  disabled={!webhookUrl.trim()}
                  onClick={() => void handleTestWebhook()}
                >
                  Tester
                </Button>
              </span>
            </Field>
          </Section>

          <Section
            title="Autres canaux de notification"
            hint="Toutes les alertes du panel et des modules (System Updates, Speedtest, Backup, Cleaner, Ops Log, Multi-Node) sont automatiquement relayées vers les canaux activés, même sans Discord."
          >
            {/* Telegram */}
            <div className="space-y-3 pb-5 border-b border-line">
              <SettingRow
                title="Telegram Bot"
                hint="Créez un bot via @BotFather et récupérez votre Chat ID via @userinfobot."
              >
                <Switch
                  checked={channels.telegram.enabled}
                  onChange={(enabled) =>
                    setChannels((prev) => ({ ...prev, telegram: { ...prev.telegram, enabled } }))
                  }
                  label="Activer les notifications Telegram"
                />
              </SettingRow>
              {channels.telegram.enabled && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Bot Token">
                    <input
                      type="password"
                      value={channels.telegram.botToken}
                      onChange={(e) =>
                        setChannels((prev) => ({
                          ...prev,
                          telegram: { ...prev.telegram, botToken: e.target.value },
                        }))
                      }
                      placeholder="123456789:ABCdefGHI…"
                      disabled={loadingAlerts}
                      className="input font-mono text-sm"
                    />
                  </Field>
                  <Field label="Chat ID">
                    <span className="flex gap-2">
                      <input
                        type="text"
                        value={channels.telegram.chatId}
                        onChange={(e) =>
                          setChannels((prev) => ({
                            ...prev,
                            telegram: { ...prev.telegram, chatId: e.target.value },
                          }))
                        }
                        placeholder="-1001234567890"
                        disabled={loadingAlerts}
                        className="input min-w-0 font-mono text-sm"
                      />
                      <Button
                        icon={Send}
                        loading={testingChannel === 'telegram'}
                        disabled={!channels.telegram.botToken.trim() || !channels.telegram.chatId.trim()}
                        onClick={() => void handleTestChannel('telegram')}
                      >
                        Tester
                      </Button>
                    </span>
                  </Field>
                </div>
              )}
            </div>

            {/* ntfy */}
            <div className="space-y-3 py-5 border-b border-line">
              <SettingRow
                title="ntfy (Push mobile & desktop)"
                hint="Service push léger (ntfy.sh ou instance auto-hébergée) avec niveaux de priorité."
              >
                <Switch
                  checked={channels.ntfy.enabled}
                  onChange={(enabled) =>
                    setChannels((prev) => ({ ...prev, ntfy: { ...prev.ntfy, enabled } }))
                  }
                  label="Activer les notifications ntfy"
                />
              </SettingRow>
              {channels.ntfy.enabled && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Serveur ntfy">
                    <input
                      type="url"
                      value={channels.ntfy.serverUrl}
                      onChange={(e) =>
                        setChannels((prev) => ({
                          ...prev,
                          ntfy: { ...prev.ntfy, serverUrl: e.target.value },
                        }))
                      }
                      placeholder="https://ntfy.sh"
                      disabled={loadingAlerts}
                      className="input font-mono text-sm"
                    />
                  </Field>
                  <Field label="Topic">
                    <input
                      type="text"
                      value={channels.ntfy.topic}
                      onChange={(e) =>
                        setChannels((prev) => ({
                          ...prev,
                          ntfy: { ...prev.ntfy, topic: e.target.value },
                        }))
                      }
                      placeholder="mon-serveur-alertes"
                      disabled={loadingAlerts}
                      className="input font-mono text-sm"
                    />
                  </Field>
                  <Field label="Token d'accès (optionnel)">
                    <span className="flex gap-2">
                      <input
                        type="password"
                        value={channels.ntfy.accessToken}
                        onChange={(e) =>
                          setChannels((prev) => ({
                            ...prev,
                            ntfy: { ...prev.ntfy, accessToken: e.target.value },
                          }))
                        }
                        placeholder="tk_…"
                        disabled={loadingAlerts}
                        className="input min-w-0 font-mono text-sm"
                      />
                      <Button
                        icon={Send}
                        loading={testingChannel === 'ntfy'}
                        disabled={!channels.ntfy.topic.trim()}
                        onClick={() => void handleTestChannel('ntfy')}
                      >
                        Tester
                      </Button>
                    </span>
                  </Field>
                </div>
              )}
            </div>

            {/* Gotify */}
            <div className="space-y-3 py-5 border-b border-line">
              <SettingRow
                title="Gotify"
                hint="Serveur de notifications push auto-hébergé (Web, Android)."
              >
                <Switch
                  checked={channels.gotify.enabled}
                  onChange={(enabled) =>
                    setChannels((prev) => ({ ...prev, gotify: { ...prev.gotify, enabled } }))
                  }
                  label="Activer les notifications Gotify"
                />
              </SettingRow>
              {channels.gotify.enabled && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="URL du serveur Gotify">
                    <input
                      type="url"
                      value={channels.gotify.serverUrl}
                      onChange={(e) =>
                        setChannels((prev) => ({
                          ...prev,
                          gotify: { ...prev.gotify, serverUrl: e.target.value },
                        }))
                      }
                      placeholder="https://gotify.exemple.fr"
                      disabled={loadingAlerts}
                      className="input font-mono text-sm"
                    />
                  </Field>
                  <Field label="App Token">
                    <span className="flex gap-2">
                      <input
                        type="password"
                        value={channels.gotify.appToken}
                        onChange={(e) =>
                          setChannels((prev) => ({
                            ...prev,
                            gotify: { ...prev.gotify, appToken: e.target.value },
                          }))
                        }
                        placeholder="A1b2C3d4…"
                        disabled={loadingAlerts}
                        className="input min-w-0 font-mono text-sm"
                      />
                      <Button
                        icon={Send}
                        loading={testingChannel === 'gotify'}
                        disabled={!channels.gotify.serverUrl.trim() || !channels.gotify.appToken.trim()}
                        onClick={() => void handleTestChannel('gotify')}
                      >
                        Tester
                      </Button>
                    </span>
                  </Field>
                </div>
              )}
            </div>

            {/* Generic JSON Webhook */}
            <div className="space-y-3 pt-5">
              <SettingRow
                title="Webhook JSON générique"
                hint="Compatible Slack, Mattermost, n8n, Home Assistant ou tout endpoint HTTP POST JSON."
              >
                <Switch
                  checked={channels.genericWebhook.enabled}
                  onChange={(enabled) =>
                    setChannels((prev) => ({ ...prev, genericWebhook: { ...prev.genericWebhook, enabled } }))
                  }
                  label="Activer le webhook JSON générique"
                />
              </SettingRow>
              {channels.genericWebhook.enabled && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="URL du webhook">
                    <input
                      type="url"
                      value={channels.genericWebhook.url}
                      onChange={(e) =>
                        setChannels((prev) => ({
                          ...prev,
                          genericWebhook: { ...prev.genericWebhook, url: e.target.value },
                        }))
                      }
                      placeholder="https://hooks.slack.com/services/…"
                      disabled={loadingAlerts}
                      className="input font-mono text-sm"
                    />
                  </Field>
                  <Field label="En-tête Authorization (optionnel)">
                    <span className="flex gap-2">
                      <input
                        type="password"
                        value={channels.genericWebhook.authHeader}
                        onChange={(e) =>
                          setChannels((prev) => ({
                            ...prev,
                            genericWebhook: { ...prev.genericWebhook, authHeader: e.target.value },
                          }))
                        }
                        placeholder="Bearer mon-secret"
                        disabled={loadingAlerts}
                        className="input min-w-0 font-mono text-sm"
                      />
                      <Button
                        icon={Send}
                        loading={testingChannel === 'webhook'}
                        disabled={!channels.genericWebhook.url.trim()}
                        onClick={() => void handleTestChannel('webhook')}
                      >
                        Tester
                      </Button>
                    </span>
                  </Field>
                </div>
              )}
            </div>

            <FeedbackNotice value={channelFeedback} className="mt-4" />
          </Section>

          <Section title="Alertes" hint="Ce qui déclenche une notification sur les canaux configurés.">
            <SettingRow title="Seuils dépassés" hint="Processeur, mémoire, disque et température.">
              <Switch checked={discordEnabled} onChange={setDiscordEnabled} label="Alerter quand un seuil est dépassé" />
            </SettingRow>
            <SettingRow title="Services en échec" hint="Quand un service systemd tombe.">
              <Switch
                checked={notifyFailedServices}
                onChange={setNotifyFailedServices}
                label="Alerter si un service systemd échoue"
              />
            </SettingRow>
            <SettingRow title="Délai entre deux alertes" hint="Évite de recevoir la même alerte en boucle.">
              <CooldownSelect value={cooldownMinutes} onChange={setCooldownMinutes} />
            </SettingRow>
          </Section>

          <Section title="Seuils" hint="Valables pour les notifications et pour les alertes du panel.">
            <ThresholdSliders values={settings.thresholds} onChange={updateThresholds} />
          </Section>

          <Section
            title="Rapport quotidien"
            hint={
              <>
                Un message par jour : uptime, pics de CPU et de mémoire sur 24 h, espace disque libre, paquets{' '}
                <code className="code">apt</code>, état de SSH Monitor et bilan du journal d&apos;audit.
              </>
            }
            actions={
              <Button
                small
                icon={Send}
                loading={sendingDigest}
                disabled={!hasAnyAlertChannel}
                onClick={() => void handleSendDigestNow()}
              >
                Envoyer maintenant
              </Button>
            }
          >
            <SettingRow
              title="Envoi automatique"
              hint={`Chaque jour à ${pad(digestHour)}:${pad(digestMinute)} (${digestTimeZone}).${
                digestLastSent ? ` Dernier envoi : ${digestLastSent}.` : ''
              }`}
            >
              <Switch
                checked={digestEnabled}
                onChange={setDigestEnabled}
                label="Envoyer le rapport chaque jour"
              />
            </SettingRow>
            <div className="mt-4 border-t border-line pt-5">
              <DigestSchedule
                timeZone={digestTimeZone}
                hour={digestHour}
                minute={digestMinute}
                onTimeZone={setDigestTimeZone}
                onTime={(hour, minute) => {
                  setDigestHour(hour);
                  setDigestMinute(minute);
                }}
              />
            </div>
            <FeedbackNotice value={digestFeedback} className="mt-5" />
          </Section>

          <SaveBar
            feedback={alertFeedback}
            saving={savingAlerts}
            disabled={loadingAlerts}
            onSave={() => void handleSaveAlerts()}
          />
        </>
      )}

      {activeTab === 'sensitive' && (
        <>
          <Section
            title="Surveillance"
            hint="Analyse les nouvelles commandes des comptes Linux (bash, zsh, fish, sudo). Les secrets sont masqués, puis la commande est inscrite au journal d'audit et envoyée sur Discord."
          >
            <SettingRow title="Détection des commandes sensibles">
              <Switch
                checked={sensitiveEnabled}
                onChange={setSensitiveEnabled}
                label="Activer la détection des commandes sensibles"
              />
            </SettingRow>
            <SettingRow title="Surveiller tous les comptes" hint="Root compris. Sinon, seulement ceux que vous listez.">
              <Switch
                checked={monitorAllAccounts}
                onChange={setMonitorAllAccounts}
                label="Surveiller tous les comptes Linux"
              />
            </SettingRow>
            {!monitorAllAccounts && (
              <Field label="Comptes surveillés" hint="Séparés par des virgules" className="mt-4">
                <input
                  value={accountsFilterText}
                  onChange={(e) => setAccountsFilterText(e.target.value)}
                  placeholder="root, ubuntu, admin"
                  className="input font-mono text-sm"
                />
              </Field>
            )}
          </Section>

          <Band
            title="Règles"
            hint={`${activeRuleCount} actives sur ${rules.length}`}
            flush
            className="pb-0"
          >
            <div className="gutter pb-4">
              <Segmented
                label="Catégorie"
                value={ruleCategoryFilter}
                onChange={setRuleCategoryFilter}
                options={['Tous', ...RULE_CATEGORIES].map((c) => ({ value: c, label: c === 'Tous' ? 'Toutes' : c }))}
              />
            </div>
            <div className="tbl-fit">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Règle</th>
                    <th className="hidden wide:table-cell">Catégorie</th>
                    <th className="hidden wide:table-cell">Sévérité</th>
                    <th>Active</th>
                    <th>
                      <span className="sr-only">Supprimer</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRules.map((rule) => (
                    <tr key={rule.id}>
                      <td className="w-full min-w-44 max-w-0">
                        <p className={`truncate font-medium ${rule.enabled ? '' : 'text-fg-3'}`}>{rule.name}</p>
                        <p className="flex items-center gap-2 text-fg-2">
                          <span className="truncate font-mono text-xs" title={rule.pattern}>
                            {rule.pattern}
                          </span>
                          {rule.isRegex && <Tag>Regex</Tag>}
                        </p>
                        <p className="mt-1.5 flex items-center gap-2 text-xs text-fg-2 wide:hidden">
                          <RuleSeverity value={rule.severity} />
                          <span className="truncate">{rule.category}</span>
                        </p>
                      </td>
                      <td className="hidden whitespace-nowrap text-fg-2 wide:table-cell">{rule.category}</td>
                      <td className="hidden wide:table-cell">
                        <RuleSeverity value={rule.severity} />
                      </td>
                      <td>
                        <Switch
                          checked={rule.enabled}
                          onChange={() => handleToggleRule(rule.id)}
                          label={`Activer la règle ${rule.name}`}
                        />
                      </td>
                      <td className="num">
                        <IconButton
                          small
                          icon={Trash2}
                          label={`Supprimer la règle ${rule.name}`}
                          onClick={() => handleDeleteRule(rule.id)}
                        />
                      </td>
                    </tr>
                  ))}
                  {visibleRules.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-fg-2">
                        {loadingAlerts ? 'Chargement des règles…' : 'Aucune règle dans cette catégorie.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Band>

          <Section
            title="Ajouter une règle"
            hint="Le motif est cherché dans chaque commande tapée. Avec Regex, il est lu comme une expression régulière."
          >
            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <Field label="Nom">
                <input
                  value={newRuleName}
                  onChange={(e) => setNewRuleName(e.target.value)}
                  placeholder="Arrêt de Docker"
                  className="input"
                />
              </Field>
              <Field label="Motif">
                <input
                  value={newRulePattern}
                  onChange={(e) => setNewRulePattern(e.target.value)}
                  placeholder="docker rm -f"
                  className="input font-mono text-sm"
                />
              </Field>
              <Field label="Catégorie">
                <Select value={newRuleCategory} onChange={(e) => setNewRuleCategory(e.target.value)}>
                  {RULE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Sévérité">
                <Select
                  value={newRuleSeverity}
                  onChange={(e) => setNewRuleSeverity(e.target.value as 'critical' | 'warn')}
                >
                  <option value="critical">Critique</option>
                  <option value="warn">Attention</option>
                </Select>
              </Field>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button icon={Plus} onClick={handleAddRule}>
                Ajouter la règle
              </Button>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <Switch checked={newRuleIsRegex} onChange={setNewRuleIsRegex} label="Motif en expression régulière" />
                Regex
              </label>
            </div>
          </Section>

          <Section
            title="Simulateur"
            hint="Indique si une commande déclencherait une alerte. Elle n'est jamais exécutée."
          >
            <Field label="Commande à tester">
              <input
                value={testCmd}
                onChange={(e) => setTestCmd(e.target.value)}
                placeholder="sudo rm -rf /tmp/test"
                className="input font-mono text-sm"
              />
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                loading={testingCmd}
                disabled={!testCmd.trim()}
                onClick={() => void handleTestSensitiveCommand(false)}
              >
                Tester
              </Button>
              <Button
                icon={Send}
                disabled={testingCmd || !testCmd.trim() || !webhookUrl.trim()}
                onClick={() => void handleTestSensitiveCommand(true)}
              >
                Tester et envoyer sur Discord
              </Button>
            </div>
            {testCmdResult && (
              <Notice
                tone={testCmdResult.matched ? 'warn' : testCmdResult.ok ? 'info' : 'crit'}
                className="mt-4"
              >
                {testCmdResult.text}
                {testCmdResult.redacted && (
                  <p className="mt-1 text-sm text-fg-2">
                    Après masquage des secrets : <code className="code break-all">{testCmdResult.redacted}</code>
                  </p>
                )}
              </Notice>
            )}
          </Section>

          <SaveBar
            feedback={alertFeedback}
            saving={savingAlerts}
            disabled={loadingAlerts}
            onSave={() => void handleSaveAlerts()}
          />
        </>
      )}

      {activeTab === 'updates' && (
        <>
          <div className="cells sm:grid-cols-2">
            <VersionFigure
              label="Panel web"
              current={PANEL_VERSION}
              latest={versionInfo?.dashboard.latest ?? null}
              updateAvailable={Boolean(versionInfo?.dashboard.updateAvailable)}
              releaseUrl={versionInfo?.dashboard.releaseUrl}
            />
            <VersionFigure
              label="API Linux"
              current={versionInfo?.api.current ?? '—'}
              latest={versionInfo?.api.latest ?? null}
              updateAvailable={Boolean(versionInfo?.api.updateAvailable)}
              releaseUrl={versionInfo?.api.releaseUrl}
            />
          </div>

          <Section
            title="Mettre à jour"
            hint={
              canWebUpdate
                ? 'Installe la dernière release GitHub du panel et de l’API. Le panel se recharge ensuite tout seul.'
                : 'Disponible quand le panel est installé sur le serveur avec install.sh.'
            }
          >
            <div className="flex flex-wrap gap-2">
              <Button
                variant={hasUpdate ? 'primary' : 'secondary'}
                icon={Download}
                loading={updatingServer}
                onClick={() => void handleWebUpdate()}
              >
                {hasUpdate ? 'Installer la mise à jour' : 'Mettre à jour le panel et l’API'}
              </Button>
              <Button
                variant="ghost"
                icon={RefreshCw}
                loading={checkingVersion}
                onClick={() => void refreshVersionInfo(true)}
              >
                Vérifier
              </Button>
            </div>
            <FeedbackNotice value={updateFeedback} className="mt-5" />
            {updateStatus?.logTail && <pre className="log mt-5 max-h-64">{updateStatus.logTail}</pre>}
          </Section>

          <Section title="Connexion" hint="Ce que le panel utilise en ce moment.">
            <Facts
              rows={[
                {
                  label: "État de l'API",
                  value: (
                    <Status tone={status === 'connected' ? 'ok' : status === 'connecting' ? 'warn' : 'crit'}>
                      {status === 'connected'
                        ? 'Connectée, en direct'
                        : status === 'connecting'
                          ? 'Connexion…'
                          : 'Hors ligne'}
                    </Status>
                  ),
                },
                { label: "Adresse de l'API", value: <span className="break-all">{getApiBaseUrl()}</span> },
                {
                  label: 'En SSH',
                  value: (
                    <span className="flex flex-wrap justify-end gap-2">
                      <code className="code">linux-monitor version</code>
                      <code className="code">sudo linux-monitor update</code>
                    </span>
                  ),
                },
              ]}
            />
          </Section>
        </>
      )}
    </>
  );
}

function Tabs({
  active,
  extra,
}: {
  active: SettingsTab;
  extra: Partial<Record<SettingsTab, React.ReactNode>>;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    ref.current?.closest('main')?.scrollTo(0, 0);
    ref.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active]);

  return (
    <nav
      ref={ref}
      aria-label="Rubriques des paramètres"
      className="gutter sticky top-0 z-10 flex gap-7 overflow-x-auto bg-sheet/95 backdrop-blur [scrollbar-width:none]"
    >
      {TABS.map((tab) => {
        const current = tab.id === active;
        return (
          <a
            key={tab.id}
            href={`#/settings/${tab.id}`}
            aria-current={current ? 'page' : undefined}
            className={`flex h-12 shrink-0 items-center gap-2 border-b-2 font-medium transition-colors ${
              current ? 'border-fg text-fg' : 'border-transparent text-fg-2 hover:text-fg'
            }`}
          >
            {tab.label}
            {extra[tab.id]}
          </a>
        );
      })}
    </nav>
  );
}

function FeedbackNotice({ value, className }: { value: Feedback; className?: string }) {
  if (!value) return null;
  return (
    <Notice tone={value.ok ? 'ok' : 'crit'} className={className}>
      {value.text}
    </Notice>
  );
}

function SaveBar({
  feedback,
  saving,
  disabled,
  onSave,
}: {
  feedback: Feedback;
  saving: boolean;
  disabled: boolean;
  onSave: () => void;
}) {
  const Icon = feedback?.ok ? CheckCircle2 : XCircle;
  return (
    <div className="gutter sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-sheet/95 py-3.5 backdrop-blur">
      <p
        role="status"
        className={`min-w-0 flex-1 basis-56 items-center gap-2.5 text-sm ${feedback ? 'flex' : 'hidden sm:flex'}`}
      >
        {feedback ? (
          <>
            <Icon size={16} className={`shrink-0 ${feedback.ok ? 'text-ok' : 'text-crit'}`} />
            {feedback.text}
          </>
        ) : (
          <span className="text-fg-2">Vos changements s&apos;appliquent une fois enregistrés.</span>
        )}
      </p>
      <Button
        variant="primary"
        icon={Save}
        loading={saving}
        disabled={disabled}
        onClick={onSave}
        className="w-full sm:w-auto"
      >
        Enregistrer
      </Button>
    </div>
  );
}

function VersionFigure({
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
    <Figure
      label={
        <>
          {label}
          {updateAvailable ? (
            <Tag tone="warn">
              <ArrowUpCircle size={12} /> Mise à jour disponible
            </Tag>
          ) : latest ? (
            <Tag>
              <CheckCircle2 size={12} className="text-ok" /> À jour
            </Tag>
          ) : (
            <Tag>Version locale</Tag>
          )}
        </>
      }
      value={current}
      sub={
        latest && (
          <>
            Dernière release :{' '}
            {releaseUrl ? (
              <a href={releaseUrl} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">
                {latest} <ExternalLink size={12} />
              </a>
            ) : (
              latest
            )}
          </>
        )
      }
    />
  );
}

function RuleSeverity({ value }: { value: string }) {
  return <Tag tone={value === 'critical' ? 'crit' : 'warn'}>{value === 'critical' ? 'Critique' : 'Attention'}</Tag>;
}
