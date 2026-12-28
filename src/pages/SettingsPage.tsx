import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpCircle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  LogOut,
  Pencil,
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
import { CUSTOM_CATEGORY, RULE_CATEGORIES, ruleCategory, ruleName } from '../lib/alertRules';
import { apiText } from '../lib/apiText';
import { fmtUptime } from '../lib/format';
import { locale, t } from '../lib/i18n';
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
import { LanguageSelect } from '../components/LanguageSelect';
import { ThemePicker } from '../components/ThemePicker';
import { Trans } from '../components/Trans';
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

type RuleDraft = Pick<SensitiveCommandRule, 'name' | 'category' | 'pattern' | 'severity' | 'isRegex'>;

const EMPTY_RULE: RuleDraft = {
  name: '',
  category: CUSTOM_CATEGORY,
  pattern: '',
  severity: 'critical',
  isRegex: false,
};

const getTabs = (): Array<{ id: SettingsTab; label: string }> => [
  { id: 'general', label: t('settings.general') },
  { id: 'security', label: t('common.security') },
  { id: 'discord', label: t('settings.alertsAndChannels') },
  { id: 'sensitive', label: t('common.sensitiveCommands') },
  { id: 'updates', label: t('settings.updates') },
];

// L'API enregistre ces mots en français à la connexion
function deviceName(label: string): string {
  return label
    .replace('Navigateur inconnu', t('settings.unknownBrowser'))
    .replace('Navigateur', t('settings.browser'))
    .replace('Appareil', t('settings.device'));
}

const DEFAULT_CHANNELS: NotificationChannelsConfig = {
  telegram: { enabled: false, botToken: '', chatId: '' },
  ntfy: { enabled: false, serverUrl: 'https://ntfy.sh', topic: '', accessToken: '' },
  gotify: { enabled: false, serverUrl: '', appToken: '' },
  genericWebhook: { enabled: false, url: '', authHeader: '' },
};

type Feedback = { ok: boolean; text: string } | null;

function readTab(): SettingsTab {
  const id = window.location.hash.split('/')[2];
  return getTabs().find((tab) => tab.id === id)?.id ?? 'general';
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
  new Date(iso).toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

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
  // undefined tant que l'API n'a pas renvoyé de langue : une API plus ancienne ne gère pas ce réglage
  const [alertLanguage, setAlertLanguage] = useState<string>();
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
  const [ruleCategoryFilter, setRuleCategoryFilter] = useState('all');

  const [newRule, setNewRule] = useState<RuleDraft>(EMPTY_RULE);
  const [editedRule, setEditedRule] = useState<SensitiveCommandRule | null>(null);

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
        text: err instanceof Error ? err.message : t('settings.errorWhileRevokingTheSession'),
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
        text: err instanceof Error ? err.message : t('settings.errorWhileRevokingAllSessions'),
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
        text: err instanceof Error ? err.message : t('settings.errorDuringThePowerAction'),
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
          setUpdateFeedback({ ok: true, text: t('settings.updateCompleteReloadingThePanel') });
          window.setTimeout(() => window.location.reload(), 2000);
        } else if (s.state === 'failed') {
          setUpdatingServer(false);
          setUpdateFeedback({ ok: false, text: apiText(s, 'message') || t('settings.theUpdateFailed') });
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
        setAlertLanguage(cfg.language);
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
  const uptime = info?.uptimeSeconds != null ? fmtUptime(info.uptimeSeconds) : (info?.time ?? '—');

  function handleSaveApi() {
    const origin = apiInput.trim();
    if (origin && !/^https?:\/\/\S+$/i.test(origin)) {
      setApiError(t('settings.invalidAddressItMustStart'));
      return;
    }
    setApiError(null);
    updateSettings({ apiOrigin: origin });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  }

  async function handleSaveAlerts(overrideRules?: SensitiveCommandRule[]): Promise<{ ok: boolean; text: string }> {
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
        language: alertLanguage,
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
      const result = { ok: res.ok, text: res.message };
      setAlertFeedback(result);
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
      return result;
    } catch (err) {
      const result = { ok: false, text: err instanceof Error ? err.message : t('common.errorWhileSaving') };
      setAlertFeedback(result);
      return result;
    } finally {
      setSavingAlerts(false);
    }
  }

  function handleAddRule() {
    const rule = cleanRule(newRule);
    if (!rule) {
      setAlertFeedback({ ok: false, text: t('settings.enterANameAndA') });
      return;
    }
    const nextRules = [{ ...rule, id: `custom-${Date.now().toString(36)}`, enabled: true }, ...rules];
    setRules(nextRules);
    setNewRule((prev) => ({ ...prev, name: '', pattern: '' }));
    void handleSaveAlerts(nextRules);
  }

  async function handleEditRule(rule: SensitiveCommandRule, draft: RuleDraft): Promise<string | null> {
    // Garder le nom français d'une règle par défaut non renommée, sinon elle ne serait plus traduite
    const name = draft.name === ruleName(rule) ? rule.name : draft.name;
    const result = await handleSaveAlerts(rules.map((r) => (r.id === rule.id ? { ...r, ...draft, name } : r)));
    if (result.ok) return null;
    setAlertFeedback(null);
    return result.text;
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
      const message = res.rule
        ? t('api.rule_matched', {
            name: ruleName(res.rule),
            category: ruleCategory(res.rule.category),
            severity: severityLabel(res.rule.severity).toLowerCase(),
          })
        : res.message;
      setTestCmdResult({
        ok: res.ok,
        matched: res.matched,
        text: res.discordStatus ? t('settings.discord', { message, discordStatus: res.discordStatus }) : message,
        redacted: res.redactedCommand,
      });
    } catch (err) {
      setTestCmdResult({
        ok: false,
        text: err instanceof Error ? err.message : t('settings.errorDuringTheTest'),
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
        text: err instanceof Error ? err.message : t('settings.errorWhileSendingTheReport'),
      });
    } finally {
      setSendingDigest(false);
    }
  }

  async function handleTestWebhook() {
    setTestingWebhook(true);
    setAlertFeedback(null);
    try {
      const res = await testDiscordWebhook(webhookUrl.trim(), alertLanguage);
      setAlertFeedback({ ok: res.ok, text: res.message });
    } catch (err) {
      setAlertFeedback({
        ok: false,
        text: err instanceof Error ? err.message : t('settings.errorWhileSendingTheTest'),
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
        text: err instanceof Error ? err.message : t('settings.testSendError'),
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
      setAuthFeedback({ ok: false, text: t('common.thePasswordsDoNotMatch') });
      return;
    }
    if (!auth.hasPassword && !loginPassword) {
      setAuthFeedback({ ok: false, text: t('settings.setAPassword') });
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
        text: err instanceof Error ? err.message : t('settings.errorWhileUpdatingSecuritySettings'),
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
        text: err instanceof Error ? err.message : t('settings.errorWhileStartingTheUpdate'),
      });
    }
  }

  const visibleRules = ruleCategoryFilter === 'all' ? rules : rules.filter((r) => r.category === ruleCategoryFilter);

  const activeRuleCount = rules.filter((r) => r.enabled).length;
  const hasUpdate = Boolean(versionInfo?.dashboard.updateAvailable || versionInfo?.api.updateAvailable);
  const canWebUpdate = Boolean(versionInfo?.canWebUpdate || updateStatus?.canWebUpdate);
  const powerWord = powerModal === 'shutdown' ? 'SHUTDOWN' : 'REBOOT';
  const powerLocked = !auth.enabled
    ? t('settings.setAPasswordToUnlock')
    : !powerStatus?.canPowerControl
      ? t('settings.unavailableInThisEnvironment')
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
            <Tag tone="ok">{t('settings.activeChannelCount', { count: activeChannelNames.length })}</Tag>
          ),
          sensitive: rules.length > 0 && (
            <span className="text-sm text-fg-3">
              {activeRuleCount}/{rules.length}
            </span>
          ),
          updates: hasUpdate && <Tag tone="warn">{t('common.updateTag')}</Tag>,
        }}
      />

      {activeTab === 'general' && (
        <>
          <Section
            title={t('settings.pwaTitle')}
            hint={t('settings.pwaHint')}
          >
            {isPwaInstalled ? (
              <Notice tone="ok" icon={CheckCircle2} title={t('settings.pwaInstalled')}>
                {t('settings.pwaInstalledText')}
              </Notice>
            ) : canInstallPwa ? (
              <SettingRow
                title={t('settings.pwaThisDevice')}
                hint={t('settings.pwaThisDeviceHint')}
              >
                <Button variant="primary" icon={Download} onClick={() => void installPwa()}>
                  {t('settings.pwaInstall')}
                </Button>
              </SettingRow>
            ) : (
              <p className="text-sm text-fg-2">
                <Trans id="settings.pwaManualInstall" tags={{ b: (text) => <strong>{text}</strong> }} />
                <span className="block pt-1 text-xs text-fg-3">
                  {t('settings.pwaNeedsHttps')}
                </span>
              </p>
            )}
          </Section>

          <Section title={t('common.appearance')} hint={t('settings.theseChoicesAreSavedIn')}>
            <ThemePicker value={settings.theme} onChange={(theme) => updateSettings({ theme })} />
            <div className="mt-6 border-t border-line pt-4">
              <SettingRow title={t('common.language')} hint={t('settings.languageHint')}>
                <LanguageSelect className="w-40" />
              </SettingRow>
            </div>
            <div className="mt-6 border-t border-line pt-4">
              <SettingRow title={t('common.alertsInThePanel')} hint={t('settings.theBellShowsExceededThresholds')}>
                <Switch
                  checked={settings.notificationsEnabled}
                  onChange={(v) => updateSettings({ notificationsEnabled: v })}
                  label={t('common.showAlertsInThePanel')}
                />
              </SettingRow>
            </div>
          </Section>

          <Section title={t('common.apiAddress')} hint={t('settings.onlyNeededIfTheApi')}>
            <Field
              label={t('settings.apiOrigin')}
              hint={
                apiError ? (
                  <span className="text-crit-ink">{apiError}</span>
                ) : settings.apiOrigin ? (
                  t('settings.customAddressClearTheField')
                ) : (
                  t('settings.automaticThePanelUsesThe')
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
                  {savedNotice ? t('settings.applied') : t('settings.apply')}
                </Button>
              </span>
            </Field>
          </Section>

          <Section title={t('settings.thisServer')} hint={t('settings.informationReadByTheApi')}>
            <Facts
              rows={[
                { label: t('settings.hostname'), value: hostname },
                { label: t('settings.operatingSystem'), value: osname },
                { label: t('common.kernel'), value: kernel },
                { label: t('common.architecture'), value: cpuArch },
                { label: t('common.upFor2'), value: uptime },
              ]}
            />
          </Section>
        </>
      )}

      {activeTab === 'security' && (
        <>
          <Section
            title={t('settings.panelLogin')}
            hint={
              <>
                <Trans
                  id="settings.protectsThePanelTheApi"
                  tags={{ code: (text) => <code className="code">{text}</code> }}
                />
              </>
            }
          >
            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <Field label={t('common.username')} className="sm:col-span-2 sm:max-w-[calc(50%-0.75rem)]">
                <input
                  type="text"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="admin"
                  className="input"
                />
              </Field>
              <Field
                label={auth.hasPassword ? t('settings.newPassword') : t('common.password')}
                hint={t('common.atLeast8Characters')}
              >
                <input
                  type="password"
                  autoComplete="new-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input"
                />
              </Field>
              <Field label={t('common.confirmPassword')}>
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
                {t('common.save')}
              </Button>
              <p className="text-sm text-fg-2">{t('settings.theSetupAssistantIsPermanently')}</p>
            </div>
          </Section>

          <Section
            title={t('settings.activeSessions')}
            hint={t('settings.devicesConnectedToThePanel')}
            actions={
              <Button small icon={RefreshCw} loading={loadingSessions} onClick={() => void loadSessions()}>
                {t('common.refresh')}
              </Button>
            }
          >
            <FeedbackNotice value={sessionFeedback} className="mb-5" />
            {!auth.enabled ? (
              <p className="text-fg-2">{t('settings.setAPasswordToTrack')}</p>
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
                            {deviceName(s.deviceLabel)}
                            {s.isCurrent && <Tag tone="ok">{t('settings.thisDevice')}</Tag>}
                          </p>
                          <p className="mt-0.5 text-sm text-fg-2">
                            {t('settings.activeOnOpenedOn', {
                              ip: s.ip,
                              shortDate: shortDate(s.lastSeen),
                              shortDate2: shortDate(s.createdAt),
                            })}
                          </p>
                        </div>
                        {!s.isCurrent && (
                          <Button
                            small
                            icon={LogOut}
                            loading={revokingSid === s.sid}
                            onClick={() => void handleRevokeOne(s.sid)}
                          >
                            {t('settings.end')}
                          </Button>
                        )}
                      </li>
                    );
                  })}
                  {!loadingSessions && sessions.length === 0 && (
                    <li className="text-fg-2">{t('settings.noSessionRecordedLogIn')}</li>
                  )}
                </ul>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
                  <Button icon={LogOut} loading={revokingAll} onClick={() => void handleRevokeAll(true)}>
                    {t('settings.logOutOtherDevices')}
                  </Button>
                  <Button
                    variant="danger"
                    icon={LogOut}
                    loading={revokingAll}
                    onClick={() => void handleRevokeAll(false)}
                  >
                    {t('settings.logOutEverything')}
                  </Button>
                </div>
              </>
            )}
          </Section>

          <Section title={t('settings.power')} hint={t('settings.eachActionAsksForYour')}>
            {powerStatus?.rebootRequired ? (
              <Notice tone="warn" title={t('settings.theSystemRequestsAReboot')}>
                {powerStatus.packages.length > 0 && (
                  <>{t('settings.packagesInvolved', { packages: powerStatus.packages.join(', ') })}</>
                )}
              </Notice>
            ) : (
              <Status tone="ok">{t('settings.noRebootRequired')}</Status>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button icon={RotateCcw} disabled={powerLocked !== null} onClick={() => openPowerModal('reboot')}>
                {t('settings.rebootTheServer')}
              </Button>
              <Button
                variant="danger"
                icon={Power}
                disabled={powerLocked !== null}
                onClick={() => openPowerModal('shutdown')}
              >
                {t('settings.shutDownTheServer')}
              </Button>
            </div>
            {powerLocked && <p className="mt-3 text-sm text-fg-2">{powerLocked}</p>}
            {!powerModal && <FeedbackNotice value={powerFeedback} className="mt-5" />}
          </Section>

          {powerModal && (
            <Modal
              keepOpen
              title={powerModal === 'shutdown' ? t('settings.shutDownTheServer2') : t('settings.rebootTheServer2')}
              description={
                powerModal === 'shutdown' ? t('settings.youWillHaveToTurn') : t('settings.itWillBeUnavailableWhile')
              }
              onClose={() => setPowerModal(null)}
            >
              <div className="space-y-5">
                <Field label={t('settings.passwordFor', { username: auth.username || 'admin' })}>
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
                      <Trans
                        id="settings.typeToConfirm"
                        params={{ powerWord }}
                        tags={{ code: (text) => <code className="code">{text}</code> }}
                      />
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
                  {t('common.cancel')}
                </Button>
                <Button
                  variant="danger"
                  icon={powerModal === 'shutdown' ? Power : RotateCcw}
                  loading={powerBusy}
                  disabled={!powerPassword || powerConfirmText.trim() !== powerWord}
                  onClick={() => void handleExecutePowerAction()}
                >
                  {powerModal === 'shutdown' ? t('settings.shutDownNow') : t('settings.rebootNow')}
                </Button>
              </div>
            </Modal>
          )}
        </>
      )}

      {activeTab === 'discord' && (
        <>
          <Section
            title={t('settings.multiChannel')}
            hint={t('settings.multiChannelHint')}
          >
            <div className="flex flex-wrap items-center gap-2">
              {activeChannelNames.length > 0 ? (
                <>
                  <span className="text-sm text-fg-2">{t('settings.activeChannels')}</span>
                  {activeChannelNames.map((name) => (
                    <Tag key={name} tone="ok">
                      {name}
                    </Tag>
                  ))}
                </>
              ) : (
                <span className="text-sm text-fg-3">
                  {t('settings.noChannel')}
                </span>
              )}
            </div>
          </Section>

          <Section
            title={t('common.discordWebhook')}
            hint={t('settings.theChannelWhereAlertsAre')}
          >
            <Field label={t('common.webhookAddress')}>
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
                  {t('common.test')}
                </Button>
              </span>
            </Field>
          </Section>

          <Section
            title={t('settings.otherChannels')}
            hint={t('settings.otherChannelsHint')}
          >
            {/* Telegram */}
            <div className="space-y-3 pb-5 border-b border-line">
              <SettingRow
                title={t('settings.telegramBot')}
                hint={t('settings.telegramHint')}
              >
                <Switch
                  checked={channels.telegram.enabled}
                  onChange={(enabled) =>
                    setChannels((prev) => ({ ...prev, telegram: { ...prev.telegram, enabled } }))
                  }
                  label={t('settings.telegramEnable')}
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
                        {t('settings.testChannel')}
                      </Button>
                    </span>
                  </Field>
                </div>
              )}
            </div>

            {/* ntfy */}
            <div className="space-y-3 py-5 border-b border-line">
              <SettingRow
                title={t('settings.ntfyTitle')}
                hint={t('settings.ntfyHint')}
              >
                <Switch
                  checked={channels.ntfy.enabled}
                  onChange={(enabled) =>
                    setChannels((prev) => ({ ...prev, ntfy: { ...prev.ntfy, enabled } }))
                  }
                  label={t('settings.ntfyEnable')}
                />
              </SettingRow>
              {channels.ntfy.enabled && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label={t('settings.ntfyServer')}>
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
                      placeholder={t('settings.ntfyTopic')}
                      disabled={loadingAlerts}
                      className="input font-mono text-sm"
                    />
                  </Field>
                  <Field label={t('settings.ntfyToken')}>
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
                        {t('settings.testChannel')}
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
                hint={t('settings.gotifyHint')}
              >
                <Switch
                  checked={channels.gotify.enabled}
                  onChange={(enabled) =>
                    setChannels((prev) => ({ ...prev, gotify: { ...prev.gotify, enabled } }))
                  }
                  label={t('settings.gotifyEnable')}
                />
              </SettingRow>
              {channels.gotify.enabled && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t('settings.gotifyUrl')}>
                    <input
                      type="url"
                      value={channels.gotify.serverUrl}
                      onChange={(e) =>
                        setChannels((prev) => ({
                          ...prev,
                          gotify: { ...prev.gotify, serverUrl: e.target.value },
                        }))
                      }
                      placeholder={t('settings.gotifyUrlExample')}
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
                        {t('settings.testChannel')}
                      </Button>
                    </span>
                  </Field>
                </div>
              )}
            </div>

            {/* Generic JSON Webhook */}
            <div className="space-y-3 pt-5">
              <SettingRow
                title={t('settings.jsonWebhook')}
                hint={t('settings.jsonWebhookHint')}
              >
                <Switch
                  checked={channels.genericWebhook.enabled}
                  onChange={(enabled) =>
                    setChannels((prev) => ({ ...prev, genericWebhook: { ...prev.genericWebhook, enabled } }))
                  }
                  label={t('settings.jsonWebhookEnable')}
                />
              </SettingRow>
              {channels.genericWebhook.enabled && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t('settings.jsonWebhookUrl')}>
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
                  <Field label={t('settings.jsonWebhookAuth')}>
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
                        placeholder={t('settings.jsonWebhookSecret')}
                        disabled={loadingAlerts}
                        className="input min-w-0 font-mono text-sm"
                      />
                      <Button
                        icon={Send}
                        loading={testingChannel === 'webhook'}
                        disabled={!channels.genericWebhook.url.trim()}
                        onClick={() => void handleTestChannel('webhook')}
                      >
                        {t('settings.testChannel')}
                      </Button>
                    </span>
                  </Field>
                </div>
              )}
            </div>

            <FeedbackNotice value={channelFeedback} className="mt-4" />
          </Section>

          <Section title={t('common.alerts')} hint={t('settings.whatTriggersChannels')}>
            <SettingRow title={t('common.thresholdsExceeded')} hint={t('common.processorMemoryDiskAndTemperature')}>
              <Switch checked={discordEnabled} onChange={setDiscordEnabled} label={t('common.alertWhenAThresholdIs')} />
            </SettingRow>
            <SettingRow title={t('common.failedServices')} hint={t('settings.whenASystemdServiceGoes')}>
              <Switch
                checked={notifyFailedServices}
                onChange={setNotifyFailedServices}
                label={t('common.alertIfASystemdService')}
              />
            </SettingRow>
            <SettingRow title={t('common.delayBetweenTwoAlerts')} hint={t('common.avoidsReceivingTheSameAlert')}>
              <CooldownSelect value={cooldownMinutes} onChange={setCooldownMinutes} />
            </SettingRow>
            {alertLanguage && (
              <SettingRow title={t('settings.alertLanguage')} hint={t('settings.alertLanguageHint')}>
                <LanguageSelect
                  className="w-40"
                  label={t('settings.alertLanguage')}
                  value={alertLanguage}
                  onChange={setAlertLanguage}
                />
              </SettingRow>
            )}
          </Section>

          <Section title={t('common.thresholds')} hint={t('settings.thresholdsForChannels')}>
            <ThresholdSliders values={settings.thresholds} onChange={updateThresholds} />
          </Section>

          <Section
            title={t('common.dailyReport')}
            hint={
              <>
                <Trans
                  id="settings.oneMessageADayUptime"
                  tags={{ code: (text) => <code className="code">{text}</code> }}
                />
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
                {t('settings.sendNow')}
              </Button>
            }
          >
            <SettingRow
              title={t('settings.automaticSending')}
              hint={t('settings.everyDayAt', {
                pad: pad(digestHour),
                pad2: pad(digestMinute),
                digestTimeZone,
                digestLastSent: digestLastSent ? ` ${t('settings.lastSent', { digestLastSent })}` : '',
              })}
            >
              <Switch checked={digestEnabled} onChange={setDigestEnabled} label={t('settings.sendTheReportEveryDay')} />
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
          <Section title={t('settings.monitoring')} hint={t('settings.analyzesNewCommandsFromLinux')}>
            <SettingRow title={t('settings.sensitiveCommandDetection')}>
              <Switch
                checked={sensitiveEnabled}
                onChange={setSensitiveEnabled}
                label={t('settings.turnOnSensitiveCommandDetection')}
              />
            </SettingRow>
            <SettingRow title={t('settings.monitorAllAccounts')} hint={t('common.includingRootOtherwiseOnlyThe')}>
              <Switch
                checked={monitorAllAccounts}
                onChange={setMonitorAllAccounts}
                label={t('common.monitorAllLinuxAccounts')}
              />
            </SettingRow>
            {!monitorAllAccounts && (
              <Field label={t('common.monitoredAccounts')} hint={t('common.separatedByCommas')} className="mt-4">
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
            title={t('common.rules')}
            hint={t('settings.activeOutOf', { activeRuleCount, rules: rules.length })}
            flush
            className="pb-0"
          >
            <div className="gutter pb-4">
              <Segmented
                label={t('common.category')}
                value={ruleCategoryFilter}
                onChange={setRuleCategoryFilter}
                options={[
                  { value: 'all', label: t('settings.allCategories') },
                  ...RULE_CATEGORIES.map((c) => ({ value: c, label: ruleCategory(c) })),
                ]}
              />
            </div>
            <div className="tbl-fit">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{t('settings.rule')}</th>
                    <th className="hidden wide:table-cell">{t('common.category')}</th>
                    <th className="hidden wide:table-cell">{t('common.severity')}</th>
                    <th>{t('settings.ruleActive')}</th>
                    <th>
                      <span className="sr-only">{t('common.actions')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRules.map((rule) => (
                    <tr key={rule.id}>
                      <td className="w-full min-w-44 max-w-0">
                        <p className={`truncate font-medium ${rule.enabled ? '' : 'text-fg-3'}`}>{ruleName(rule)}</p>
                        <p className="flex items-center gap-2 text-fg-2">
                          <span className="truncate font-mono text-xs" title={rule.pattern}>
                            {rule.pattern}
                          </span>
                          {rule.isRegex && <Tag>Regex</Tag>}
                        </p>
                        <p className="mt-1.5 flex items-center gap-2 text-xs text-fg-2 wide:hidden">
                          <RuleSeverity value={rule.severity} />
                          <span className="truncate">{ruleCategory(rule.category)}</span>
                        </p>
                      </td>
                      <td className="hidden whitespace-nowrap text-fg-2 wide:table-cell">
                        {ruleCategory(rule.category)}
                      </td>
                      <td className="hidden wide:table-cell">
                        <RuleSeverity value={rule.severity} />
                      </td>
                      <td>
                        <Switch
                          checked={rule.enabled}
                          onChange={() => handleToggleRule(rule.id)}
                          label={t('settings.turnOnTheRule', { name: ruleName(rule) })}
                        />
                      </td>
                      <td className="num">
                        <span className="inline-flex gap-1">
                          <IconButton
                            small
                            icon={Pencil}
                            label={t('settings.editTheRule', { name: ruleName(rule) })}
                            onClick={() => setEditedRule(rule)}
                          />
                          <IconButton
                            small
                            icon={Trash2}
                            label={t('settings.deleteTheRule', { name: ruleName(rule) })}
                            onClick={() => handleDeleteRule(rule.id)}
                          />
                        </span>
                      </td>
                    </tr>
                  ))}
                  {visibleRules.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-fg-2">
                        {loadingAlerts ? t('settings.loadingRules') : t('settings.noRuleInThisCategory')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Band>

          {editedRule && (
            <RuleModal
              rule={editedRule}
              onSave={(draft) => handleEditRule(editedRule, draft)}
              onClose={() => setEditedRule(null)}
            />
          )}

          <Section title={t('common.addARule')} hint={t('settings.thePatternIsSearchedFor')}>
            <RuleFields draft={newRule} onChange={setNewRule} />
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button icon={Plus} onClick={handleAddRule}>
                {t('common.addTheRule')}
              </Button>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <Switch
                  checked={newRule.isRegex}
                  onChange={(isRegex) => setNewRule((prev) => ({ ...prev, isRegex }))}
                  label={t('settings.patternAsARegularExpression')}
                />
                Regex
              </label>
            </div>
          </Section>

          <Section title={t('settings.simulator')} hint={t('settings.showsWhetherACommandWould')}>
            <Field label={t('settings.commandToTest')}>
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
                {t('common.test')}
              </Button>
              <Button
                icon={Send}
                disabled={testingCmd || !testCmd.trim() || !webhookUrl.trim()}
                onClick={() => void handleTestSensitiveCommand(true)}
              >
                {t('settings.testAndSendToDiscord')}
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
                    <Trans
                      id="settings.afterMaskingSecrets"
                      params={{ redacted: testCmdResult.redacted }}
                      tags={{ code: (text) => <code className="code break-all">{text}</code> }}
                    />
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
              label={t('settings.webPanel')}
              current={PANEL_VERSION}
              latest={versionInfo?.dashboard.latest ?? null}
              updateAvailable={Boolean(versionInfo?.dashboard.updateAvailable)}
              releaseUrl={versionInfo?.dashboard.releaseUrl}
            />
            <VersionFigure
              label={t('settings.linuxApi')}
              current={versionInfo?.api.current ?? '—'}
              latest={versionInfo?.api.latest ?? null}
              updateAvailable={Boolean(versionInfo?.api.updateAvailable)}
              releaseUrl={versionInfo?.api.releaseUrl}
            />
          </div>

          <Section
            title={t('common.update')}
            hint={canWebUpdate ? t('settings.installsTheLatestGithubRelease') : t('settings.availableWhenThePanelIs')}
          >
            <div className="flex flex-wrap gap-2">
              <Button
                variant={hasUpdate ? 'primary' : 'secondary'}
                icon={Download}
                loading={updatingServer}
                onClick={() => void handleWebUpdate()}
              >
                {hasUpdate ? t('settings.installTheUpdate') : t('settings.updateThePanelAndThe')}
              </Button>
              <Button
                variant="ghost"
                icon={RefreshCw}
                loading={checkingVersion}
                onClick={() => void refreshVersionInfo(true)}
              >
                {t('common.check')}
              </Button>
            </div>
            <FeedbackNotice value={updateFeedback} className="mt-5" />
            {updateStatus?.logTail && <pre className="log mt-5 max-h-64">{updateStatus.logTail}</pre>}
          </Section>

          <Section title={t('settings.connection')} hint={t('settings.whatThePanelIsCurrently')}>
            <Facts
              rows={[
                {
                  label: t('settings.apiStatus'),
                  value: (
                    <Status tone={status === 'connected' ? 'ok' : status === 'connecting' ? 'warn' : 'crit'}>
                      {status === 'connected'
                        ? t('settings.connectedLive')
                        : status === 'connecting'
                          ? t('common.connecting')
                          : t('common.offline')}
                    </Status>
                  ),
                },
                { label: t('common.apiAddress'), value: <span className="break-all">{getApiBaseUrl()}</span> },
                {
                  label: t('settings.overSsh'),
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
      aria-label={t('settings.settingsSections')}
      className="gutter sticky top-0 z-10 flex gap-7 overflow-x-auto bg-sheet/95 backdrop-blur [scrollbar-width:none]"
    >
      {getTabs().map((tab) => {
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
          <span className="text-fg-2">{t('settings.yourChangesApplyOnceSaved')}</span>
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
        {t('common.save')}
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
              <ArrowUpCircle size={12} /> {t('common.updateAvailable')}
            </Tag>
          ) : latest ? (
            <Tag>
              <CheckCircle2 size={12} className="text-ok" /> {t('common.upToDate')}
            </Tag>
          ) : (
            <Tag>{t('settings.localVersion')}</Tag>
          )}
        </>
      }
      value={current}
      sub={
        latest && (
          <>
            {t('common.latestRelease')}{' '}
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

function cleanRule(draft: RuleDraft): RuleDraft | null {
  const name = draft.name.trim();
  const pattern = draft.pattern.trim();
  return name && pattern.length >= 2 ? { ...draft, name, pattern } : null;
}

function RuleFields({
  draft,
  onChange,
  textClassName,
}: {
  draft: RuleDraft;
  onChange: (draft: RuleDraft) => void;
  textClassName?: string;
}) {
  const categories = RULE_CATEGORIES.includes(draft.category) ? RULE_CATEGORIES : [...RULE_CATEGORIES, draft.category];
  return (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      <Field label={t('settings.name')} className={textClassName}>
        <input
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
          maxLength={80}
          placeholder={t('settings.stopDocker')}
          className="input"
        />
      </Field>
      <Field label={t('settings.pattern')} className={textClassName}>
        <input
          value={draft.pattern}
          onChange={(e) => onChange({ ...draft, pattern: e.target.value })}
          maxLength={120}
          placeholder="docker rm -f"
          autoComplete="off"
          spellCheck={false}
          className="input font-mono text-sm"
        />
      </Field>
      <Field label={t('common.category')}>
        <Select value={draft.category} onChange={(e) => onChange({ ...draft, category: e.target.value })}>
          {categories.map((c) => (
            <option key={c} value={c}>
              {ruleCategory(c)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('common.severity')}>
        <Select value={draft.severity} onChange={(e) => onChange({ ...draft, severity: e.target.value })}>
          <option value="critical">{t('common.critical')}</option>
          <option value="warn">{t('common.warning')}</option>
        </Select>
      </Field>
    </div>
  );
}

function RuleModal({
  rule,
  onSave,
  onClose,
}: {
  rule: SensitiveCommandRule;
  onSave: (draft: RuleDraft) => Promise<string | null>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<RuleDraft>({
    name: ruleName(rule),
    category: rule.category,
    pattern: rule.pattern,
    severity: rule.severity,
    isRegex: rule.isRegex,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const clean = cleanRule(draft);
    if (!clean) {
      setError(t('settings.enterANameAndA'));
      return;
    }
    setSaving(true);
    setError(null);
    const failure = await onSave(clean);
    setSaving(false);
    if (failure) setError(failure);
    else onClose();
  }

  return (
    <Modal
      keepOpen
      title={t('settings.editRuleTitle')}
      description={t('settings.thePatternIsSearchedFor')}
      onClose={onClose}
    >
      <form noValidate onSubmit={(e) => void handleSubmit(e)}>
        <RuleFields draft={draft} onChange={setDraft} textClassName="sm:col-span-2" />
        <div className="mt-5 border-t border-line pt-5">
          <SettingRow title={t('settings.patternAsARegularExpression')}>
            <Switch
              checked={draft.isRegex}
              onChange={(isRegex) => setDraft({ ...draft, isRegex })}
              label={t('settings.patternAsARegularExpression')}
            />
          </SettingRow>
        </div>
        {error && (
          <Notice tone="crit" className="mt-5">
            {error}
          </Notice>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function severityLabel(value: string) {
  return value === 'critical' ? t('common.critical') : t('common.warning');
}

function RuleSeverity({ value }: { value: string }) {
  return <Tag tone={value === 'critical' ? 'crit' : 'warn'}>{severityLabel(value)}</Tag>;
}
