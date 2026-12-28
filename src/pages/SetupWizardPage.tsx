import { forwardRef, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { ArrowLeft, ArrowRight, Blocks, Check, CheckCircle2, Send } from 'lucide-react';
import { CooldownSelect, DigestSchedule, ThresholdSliders } from '../components/AlertFields';
import { LanguageSelect } from '../components/LanguageSelect';
import { TickMeter } from '../components/Meters';
import { ThemePicker } from '../components/ThemePicker';
import { Trans } from '../components/Trans';
import {
  Button,
  ChoiceCard,
  FactGrid,
  Facts,
  Field,
  Notice,
  PasswordInput,
  SettingRow,
  Status,
  Switch,
  Tag,
} from '../components/ui';
import {
  completeSetup,
  PANEL_VERSION,
  testSetupDiscordWebhook,
  type SetupModuleOption,
  type SetupStatusResponse,
} from '../lib/apiService';
import { apiText } from '../lib/apiText';
import { getLanguage, t, useT } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { navIcon } from '../lib/nav';
import type { Hue } from '../lib/palette';
import type { Route } from '../lib/router';
import { getBrowserTimeZone } from '../lib/timezones';

const getSteps = () =>
  [
    { id: 'welcome', label: t('setup.welcome') },
    { id: 'appearance', label: t('common.appearance') },
    { id: 'security', label: t('common.security') },
    { id: 'discord', label: 'Discord' },
    { id: 'protection', label: t('setup.protection') },
    { id: 'modules', label: t('common.modules') },
    { id: 'ready', label: t('setup.summary') },
  ] as const;

type ThresholdPreset = 'strict' | 'balanced' | 'relaxed';

const getThresholdPresets = (): Record<
  ThresholdPreset,
  { label: string; desc: string; cpu: number; memory: number; disk: number; temp: number }
> => ({
  strict: { label: t('setup.cautious'), desc: t('setup.alertsEarly'), cpu: 75, memory: 80, disk: 75, temp: 70 },
  balanced: { label: t('setup.balanced'), desc: t('setup.recommended'), cpu: 85, memory: 90, disk: 80, temp: 75 },
  relaxed: { label: t('setup.tolerant'), desc: t('setup.busyServers'), cpu: 92, memory: 95, disk: 90, temp: 82 },
});

const SENSITIVE_EXAMPLES = ['rm -rf', 'passwd', 'useradd', 'chmod 777', 'sudo su', 'visudo', 'curl | sh', 'ufw disable'];

function evaluatePasswordStrength(pwd: string): { score: number; label: string; hue: Hue } {
  if (!pwd) return { score: 0, label: '', hue: 'alt' };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { score: 1, label: t('setup.weak'), hue: 'crit' };
  if (score === 2) return { score: 2, label: t('setup.fair'), hue: 'warn' };
  if (score === 3) return { score: 3, label: t('setup.good'), hue: 'ok' };
  return { score: 4, label: t('setup.excellent'), hue: 'ok' };
}

const pad = (n: number) => String(n).padStart(2, '0');

interface SetupWizardPageProps {
  setupInfo: SetupStatusResponse | null;
  onFinished: () => void;
}

export function SetupWizardPage({ setupInfo, onFinished }: SetupWizardPageProps) {
  const t = useT();
  const { settings, updateSettings, updateThresholds, refreshAuth, refreshModules } = useMonitor();

  const [stepIndex, setStepIndex] = useState(0);

  const [theme, setTheme] = useState<'dark' | 'midnight'>(settings.theme);
  const [uiNotifications, setUiNotifications] = useState(settings.notificationsEnabled);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  const [discordEnabled, setDiscordEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [cooldownMinutes, setCooldownMinutes] = useState(5);
  const [notifyFailedServices, setNotifyFailedServices] = useState(true);
  const [thresholds, setThresholds] = useState({
    cpu: settings.thresholds.cpu,
    memory: settings.thresholds.memory,
    disk: settings.thresholds.disk,
    temp: settings.thresholds.temp,
  });
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookFeedback, setWebhookFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [sensitiveEnabled, setSensitiveEnabled] = useState(true);
  const [monitorAllAccounts, setMonitorAllAccounts] = useState(true);
  const [accountsText, setAccountsText] = useState('');
  const [digestEnabled, setDigestEnabled] = useState(false);
  const [digestTimeZone, setDigestTimeZone] = useState(getBrowserTimeZone());
  const [digestHour, setDigestHour] = useState(8);
  const [digestMinute, setDigestMinute] = useState(0);

  const availableModules = useMemo<SetupModuleOption[]>(() => {
    if (setupInfo?.modules && setupInfo.modules.length > 0) {
      return setupInfo.modules;
    }
    return [
      {
        id: 'ssh-monitor',
        name: 'SSH Monitor',
        description: t('setup.sshMonitorDescription'),
        category: t('common.security'),
        repo: 'Tools-Linux/SSH-Monitor',
        installed: Boolean(setupInfo?.sshMonitorInstalled),
      },
      {
        id: 'backup-restore',
        name: 'Linux-Monitor Backup',
        description: t('setup.backupDescription'),
        category: t('common.backup'),
        repo: 'Tools-Linux/Linux-Monitor-Backup',
        installed: false,
      },
      {
        id: 'system-updates',
        name: 'Linux-Monitor System Updates',
        description: t('setup.systemUpdatesDescription'),
        category: t('common.maintenance'),
        repo: 'Tools-Linux/Linux-Monitor-System-Updates',
        installed: false,
      },
      {
        id: 'docker-monitor',
        name: 'Linux-Monitor Docker',
        description:
          'Supervisez vos conteneurs Docker (CPU, RAM, ports, états), démarrez/redémarrez/arrêtez-les et consultez leurs logs en direct.',
        category: 'Conteneurs',
        repo: 'Tools-Linux/Linux-Monitor-Docker',
        installed: false,
      },
      {
        id: 'speedtest',
        name: 'Linux-Monitor Speedtest',
        description:
          'Mesurez la bande passante (Download, Upload, Ping, Jitter) à la demande ou de façon planifiée avec historique graphique.',
        category: 'Réseau',
        repo: 'Tools-Linux/Linux-Monitor-Speedtest',
        installed: false,
      },
      {
        id: 'disk-cleaner',
        name: 'Linux-Monitor Cleaner',
        description:
          'Analyse votre disque, explique ce qui est utile ou supprimable sans risque (caches APT, journaux, /tmp, Docker) et libère de la place en 1 clic.',
        category: 'Stockage',
        repo: 'Tools-Linux/Linux-Monitor-Cleaner',
        installed: false,
      },
      {
        id: 'fail2ban',
        name: 'Linux-Monitor Fail2ban',
        description:
          'Surveillez Fail2ban en temps réel, débannissez une IP en 1 clic et recevez des alertes multi-canaux lors d’un ban.',
        category: 'Sécurité',
        repo: 'Tools-Linux/Linux-Monitor-Fail2ban',
        installed: false,
      },
    ];
  }, [t, setupInfo]);

  const [selectedModules, setSelectedModules] = useState<string[]>([]);

  function toggleModule(id: string) {
    setSelectedModules((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  const pwdStrength = evaluatePasswordStrength(password);

  function selectTheme(next: 'dark' | 'midnight') {
    setTheme(next);
    updateSettings({ theme: next });
  }

  function applyPreset(preset: ThresholdPreset) {
    const p = getThresholdPresets()[preset];
    setThresholds({ cpu: p.cpu, memory: p.memory, disk: p.disk, temp: p.temp });
  }

  function validateCurrentStep(): string | null {
    const current = getSteps()[stepIndex].id;
    if (current === 'security') {
      const name = username.trim();
      if (name.length < 2 || name.length > 64) {
        return t('setup.theUsernameMustBeBetween');
      }
      if (name.includes('|')) {
        return t('setup.theUsernameCannotContainThe');
      }
      if (password.length < 8) {
        return t('setup.setAPasswordOfAt');
      }
      if (password !== passwordConfirm) {
        return t('common.thePasswordsDoNotMatch');
      }
    }
    if (current === 'discord') {
      const trimmed = webhookUrl.trim();
      if (trimmed && !/^https:\/\/(canary\.|ptb\.)?discord(app)?\.com\/api\/webhooks\//i.test(trimmed)) {
        return t('setup.theDiscordUrlMustStart');
      }
      if (discordEnabled && !trimmed) {
        return t('setup.enterADiscordWebhookUrl');
      }
    }
    return null;
  }

  function handleNext() {
    const err = validateCurrentStep();
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    setStepIndex((i) => Math.min(getSteps().length - 1, i + 1));
  }

  function goBackTo(index: number) {
    setStepError(null);
    setStepIndex(Math.max(0, index));
  }

  async function handleTestWebhook() {
    const trimmed = webhookUrl.trim();
    if (!trimmed) return;
    setTestingWebhook(true);
    setWebhookFeedback(null);
    try {
      const res = await testSetupDiscordWebhook(trimmed, getLanguage());
      setWebhookFeedback({ ok: res.ok, text: res.message });
    } catch (err) {
      setWebhookFeedback({
        ok: false,
        text: err instanceof Error ? err.message : t('setup.errorWhileSendingTheTest'),
      });
    } finally {
      setTestingWebhook(false);
    }
  }

  async function handleComplete() {
    setSubmitting(true);
    setStepError(null);

    try {
      updateSettings({ theme, notificationsEnabled: uiNotifications });
      updateThresholds(thresholds);

      const accountsList = accountsText
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);

      const res = await completeSetup({
        auth: {
          enabled: true,
          username: username.trim(),
          password,
        },
        discord: {
          enabled: discordEnabled,
          language: getLanguage(),
          webhookUrl: webhookUrl.trim(),
          cooldownMinutes,
          thresholds: {
            ...thresholds,
            notifyFailedServices,
          },
          sensitiveCommandsEnabled: sensitiveEnabled,
          monitorAllAccounts,
          accounts: accountsList,
          dailyDigestEnabled: digestEnabled,
          dailyDigestTimeZone: digestTimeZone,
          dailyDigestHour: digestHour,
          dailyDigestMinute: digestMinute,
        },
        installSshMonitor: selectedModules.includes('ssh-monitor'),
        installModules: selectedModules,
      });

      if (!res.ok) {
        setStepError(res.message);
        return;
      }

      await refreshAuth();
      void refreshModules(true);
      onFinished();
    } catch (err) {
      setStepError(err instanceof Error ? err.message : t('setup.errorDuringTheFinalSave'));
    } finally {
      setSubmitting(false);
    }
  }

  const step = getSteps()[stepIndex];

  const titleRef = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(stepIndex);
  useEffect(() => {
    if (shownStep.current === stepIndex) return;
    shownStep.current = stepIndex;
    titleRef.current?.focus();
    titleRef.current?.scrollIntoView({ block: 'end' });
  }, [stepIndex]);

  const modulesToInstall = availableModules.filter((m) => !m.installed && selectedModules.includes(m.id));
  const modulesInstalled = availableModules.filter((m) => m.installed);
  const names = (modules: SetupModuleOption[]) => modules.map((m) => m.name).join(', ');

  const summary: Array<{ label: string; value: string; on: boolean }> = [
    { label: t('common.appearance'), value: theme === 'dark' ? t('common.dark') : t('common.midnight'), on: true },
    { label: t('setup.administratorAccount'), value: username.trim(), on: true },
    {
      label: t('common.discordAlerts'),
      value: !webhookUrl.trim()
        ? t('setup.notConfigured')
        : discordEnabled
          ? t('setup.activeFromCpuAndRam', { cpu: thresholds.cpu, memory: thresholds.memory })
          : t('setup.webhookSavedThresholdsDisabled'),
      on: Boolean(webhookUrl.trim()),
    },
    {
      label: t('common.sensitiveCommands'),
      value: sensitiveEnabled ? t('setup.monitored') : t('setup.notMonitored'),
      on: sensitiveEnabled,
    },
    {
      label: t('common.dailyReport'),
      value: digestEnabled
        ? t('setup.at', { pad: pad(digestHour), pad2: pad(digestMinute), digestTimeZone })
        : t('common.disabled'),
      on: digestEnabled,
    },
    {
      label: t('common.modules'),
      value:
        modulesToInstall.length > 0
          ? t('setup.toInstall', { names: names(modulesToInstall) })
          : modulesInstalled.length > 0
            ? t('setup.alreadyInstalled', { names: names(modulesInstalled) })
            : t('setup.none'),
      on: modulesToInstall.length > 0 || modulesInstalled.length > 0,
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
      <aside className="shrink-0 px-[18px] pb-4 pt-4 md:w-60 md:px-3 md:pt-5">
        <div className="flex items-center gap-3 md:px-2.5">
          <img src="/logo-icon-dark.png" alt="Tools-Linux" className="h-9 w-9 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-tight [font-stretch:108%]">Linux-Monitor</p>
            <p className="text-sm text-fg-2">{t('setup.setup')}</p>
          </div>
          <p className="text-sm text-fg-2 md:hidden">
            {t('setup.stepOf', { stepIndex: stepIndex + 1, STEPS: getSteps().length })}
          </p>
        </div>
        <TickMeter
          value={((stepIndex + 1) / getSteps().length) * 100}
          hue="alt"
          severity={false}
          className="mt-4 h-2 md:hidden"
        />
        <ol aria-label={t('setup.setupSteps')} className="mt-7 hidden space-y-0.5 md:block">
          {getSteps().map((s, i) => {
            const current = i === stepIndex;
            const done = i < stepIndex;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={!done || submitting}
                  aria-current={current ? 'step' : undefined}
                  onClick={() => goBackTo(i)}
                  className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition-colors ${
                    current
                      ? 'bg-fg/[0.09] font-semibold'
                      : done
                        ? 'font-medium text-fg-2 hover:bg-fg/[0.05] hover:text-fg'
                        : 'font-medium text-fg-3'
                  }`}
                >
                  <span className="grid w-[18px] shrink-0 place-items-center text-sm">
                    {done ? <CheckCircle2 size={17} className="text-ok" /> : i + 1}
                  </span>
                  {s.label}
                  {done && <span className="sr-only">{t('setup.stepCompleted')}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </aside>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step.id === 'ready') void handleComplete();
          else handleNext();
        }}
        className="flex min-h-0 min-w-0 flex-1 flex-col md:py-2.5 md:pr-2.5"
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-sheet md:rounded-2xl md:border md:border-line">
          <main className="min-h-0 flex-1 overflow-y-auto">
            <div
              key={step.id}
              className={`mx-auto flex w-full max-w-2xl animate-enter flex-col px-[18px] py-8 md:px-7 md:py-14 ${
                step.id === 'welcome' ? 'min-h-full justify-center' : ''
              }`}
            >
              {step.id === 'welcome' && (
                <>
                  <LanguageSelect className="mb-10 w-44" />
                  <h1 ref={titleRef} tabIndex={-1} className="figure text-5xl focus:outline-none md:text-6xl">
                    {t('setup.hello')}
                  </h1>
                  <p className="mt-5 max-w-[52ch] text-lg text-fg-2">{t('setup.letsGetYourLinuxMonitor')}</p>
                  <div className="mt-10 border-t border-line pt-6">
                    <FactGrid
                      className="gap-y-5 sm:grid-cols-3"
                      rows={[
                        { label: t('setup.detectedServer'), value: setupInfo?.hostname || t('setup.linuxServer') },
                        { label: t('common.system'), value: setupInfo?.os || 'Linux' },
                        {
                          label: t('setup.versions'),
                          value: `Panel ${PANEL_VERSION}, API ${setupInfo?.apiVersion || PANEL_VERSION}`,
                        },
                      ]}
                    />
                  </div>
                </>
              )}

              {step.id === 'appearance' && (
                <>
                  <StepTitle ref={titleRef} title={t('setup.chooseTheAppearance')}>
                    {t('setup.thePreviewAppliesRightAway')}
                  </StepTitle>
                  <ThemePicker value={theme} onChange={selectTheme} />
                  <Group>
                    <SettingRow title={t('common.alertsInThePanel')} hint={t('setup.theBellShowsExceededThresholds')}>
                      <Switch
                        checked={uiNotifications}
                        onChange={setUiNotifications}
                        label={t('common.showAlertsInThePanel')}
                      />
                    </SettingRow>
                  </Group>
                </>
              )}

              {step.id === 'security' && (
                <>
                  <StepTitle ref={titleRef} title={t('setup.protectAccessToThePanel')}>
                    {t('setup.withoutThisPasswordNobodyGets')}
                  </StepTitle>
                  <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                    <Field label={t('setup.administratorUsername')} className="sm:col-span-2">
                      <input
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className="input"
                      />
                    </Field>
                    <Field label={t('common.password')} hint={t('common.atLeast8Characters')}>
                      <PasswordInput
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        visible={showPwd}
                        onVisibleChange={setShowPwd}
                      />
                    </Field>
                    <Field label={t('common.confirmPassword')}>
                      <input
                        type={showPwd ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={passwordConfirm}
                        onChange={(e) => setPasswordConfirm(e.target.value)}
                        placeholder="••••••••"
                        className="input"
                      />
                    </Field>
                  </div>
                  {password && (
                    <div className="mt-6 flex items-center gap-4" role="status">
                      <span className="shrink-0 text-sm text-fg-2">{t('setup.strength')}</span>
                      <TickMeter value={pwdStrength.score * 25} hue={pwdStrength.hue} severity={false} className="h-3" />
                      <span className="w-16 shrink-0 text-right text-sm font-semibold">{pwdStrength.label}</span>
                    </div>
                  )}
                </>
              )}

              {step.id === 'discord' && (
                <>
                  <StepTitle ref={titleRef} title={t('common.discordAlerts')}>
                    {t('setup.aMessageWhenTheServer')}
                  </StepTitle>
                  <Field label={t('common.webhookAddress')}>
                    <span className="flex gap-2">
                      <input
                        type="url"
                        value={webhookUrl}
                        onChange={(e) => {
                          setWebhookUrl(e.target.value);
                          if (!discordEnabled && e.target.value.startsWith('https://discord')) {
                            setDiscordEnabled(true);
                          }
                        }}
                        placeholder="https://discord.com/api/webhooks/…"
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
                  {webhookFeedback && (
                    <Notice tone={webhookFeedback.ok ? 'ok' : 'crit'} className="mt-4">
                      {webhookFeedback.text}
                    </Notice>
                  )}
                  <Group>
                    <SettingRow
                      title={t('common.thresholdsExceeded')}
                      hint={t('common.processorMemoryDiskAndTemperature')}
                    >
                      <Switch
                        checked={discordEnabled}
                        onChange={setDiscordEnabled}
                        label={t('common.alertWhenAThresholdIs')}
                      />
                    </SettingRow>
                    <SettingRow title={t('common.failedServices')} hint={t('setup.asSoonAsASystemd')}>
                      <Switch
                        checked={notifyFailedServices}
                        onChange={setNotifyFailedServices}
                        label={t('common.alertIfASystemdService')}
                      />
                    </SettingRow>
                    <SettingRow
                      title={t('common.delayBetweenTwoAlerts')}
                      hint={t('common.avoidsReceivingTheSameAlert')}
                    >
                      <CooldownSelect value={cooldownMinutes} onChange={setCooldownMinutes} />
                    </SettingRow>
                  </Group>
                  <Group title={t('common.thresholds')}>
                    <div
                      role="group"
                      aria-label={t('setup.readyMadeSettings')}
                      className="mb-7 grid gap-3 sm:grid-cols-3"
                    >
                      {(Object.keys(getThresholdPresets()) as ThresholdPreset[]).map((key) => {
                        const p = getThresholdPresets()[key];
                        return (
                          <ChoiceCard
                            key={key}
                            title={p.label}
                            hint={p.desc}
                            active={
                              thresholds.cpu === p.cpu && thresholds.memory === p.memory && thresholds.disk === p.disk
                            }
                            onClick={() => applyPreset(key)}
                          />
                        );
                      })}
                    </div>
                    <ThresholdSliders
                      values={thresholds}
                      onChange={(change) => setThresholds((t) => ({ ...t, ...change }))}
                    />
                  </Group>
                </>
              )}

              {step.id === 'protection' && (
                <>
                  <StepTitle ref={titleRef} title={t('setup.protectionAndDailyReport')}>
                    {t('setup.thePanelWatchesForRisky')}
                  </StepTitle>
                  <SettingRow title={t('common.sensitiveCommands')} hint={t('setup.eachDetectedCommandIsWritten')}>
                    <Switch
                      checked={sensitiveEnabled}
                      onChange={setSensitiveEnabled}
                      label={t('setup.monitorSensitiveCommands')}
                    />
                  </SettingRow>
                  {sensitiveEnabled && (
                    <>
                      <p className="flex flex-wrap gap-1.5" aria-label={t('setup.examplesOfMonitoredCommands')}>
                        {SENSITIVE_EXAMPLES.map((cmd) => (
                          <code key={cmd} className="code text-xs text-fg-2">
                            {cmd}
                          </code>
                        ))}
                      </p>
                      <div className="mt-5">
                        <SettingRow
                          title={t('setup.allLinuxAccounts')}
                          hint={t('common.includingRootOtherwiseOnlyThe')}
                        >
                          <Switch
                            checked={monitorAllAccounts}
                            onChange={setMonitorAllAccounts}
                            label={t('common.monitorAllLinuxAccounts')}
                          />
                        </SettingRow>
                      </div>
                      {!monitorAllAccounts && (
                        <Field
                          label={t('common.monitoredAccounts')}
                          hint={t('common.separatedByCommas')}
                          className="mt-4"
                        >
                          <input
                            value={accountsText}
                            onChange={(e) => setAccountsText(e.target.value)}
                            placeholder="root, ubuntu"
                            className="input font-mono text-sm"
                          />
                        </Field>
                      )}
                    </>
                  )}
                  <Group>
                    <SettingRow title={t('setup.dailyReportOnDiscord')} hint={t('setup.uptimeCpuAndMemoryPeaks')}>
                      <Switch
                        checked={digestEnabled}
                        onChange={setDigestEnabled}
                        label={t('setup.sendAReportEveryDay')}
                      />
                    </SettingRow>
                    {digestEnabled && (
                      <div className="mt-5">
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
                    )}
                  </Group>
                </>
              )}

              {step.id === 'modules' && (
                <>
                  <StepTitle ref={titleRef} title={t('common.toolsLinuxModules')}>
                    {t('setup.theOnesYouTickAre')}
                  </StepTitle>
                  <div role="group" aria-label={t('setup.modulesToInstall')} className="grid gap-3">
                    {availableModules.map((mod) => {
                      const Icon = navIcon(mod.id as Route) ?? Blocks;
                      return (
                        <ChoiceCard
                          key={mod.id}
                          active={mod.installed || selectedModules.includes(mod.id)}
                          disabled={mod.installed}
                          onClick={() => toggleModule(mod.id)}
                          title={
                            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                              <Icon size={17} className="shrink-0 text-fg-2" />
                              {mod.name}
                              <Tag tone={mod.installed ? 'ok' : 'neutral'}>
                                {mod.installed ? t('setup.alreadyInstalled2') : apiText(mod, 'category')}
                              </Tag>
                            </span>
                          }
                          hint={
                            <>
                              {apiText(mod, 'description')}
                              <span className="mt-1 block font-mono text-xs text-fg-3">{mod.repo}</span>
                            </>
                          }
                        />
                      );
                    })}
                  </div>
                </>
              )}

              {step.id === 'ready' && (
                <>
                  <StepTitle ref={titleRef} title={t('setup.everythingIsReady')}>
                    {t('setup.checkYourChoicesThenOpen')}
                  </StepTitle>
                  <Facts
                    rows={summary.map(({ label, value, on }) => ({
                      label,
                      value: (
                        <span className="inline-flex items-baseline gap-2.5">
                          {on && <Check size={15} className="shrink-0 translate-y-0.5 text-ok" />}
                          <span className={on ? '' : 'text-fg-2'}>{value}</span>
                        </span>
                      ),
                    }))}
                  />
                  <p className="mt-8 text-sm text-fg-2">
                    <Trans
                      id="setup.yourSettingsStayOnThis"
                      tags={{ code: (text) => <code className="code">{text}</code> }}
                    />
                  </p>
                </>
              )}
            </div>
          </main>

          <footer className="border-t border-line">
            <div className="mx-auto w-full max-w-2xl px-[18px] py-4 md:px-7">
              {stepError && (
                <Notice tone="crit" className="mb-4">
                  {stepError}
                </Notice>
              )}
              <div className="flex items-center justify-between gap-3">
                {step.id === 'welcome' ? (
                  <Status tone="ok" className="text-sm text-fg-2">
                    {t('setup.serverReady')}
                  </Status>
                ) : (
                  <Button
                    variant="ghost"
                    icon={ArrowLeft}
                    disabled={submitting}
                    onClick={() => goBackTo(stepIndex - 1)}
                    className="-ml-3.5"
                  >
                    {t('setup.previous')}
                  </Button>
                )}
                <Button type="submit" variant="primary" className="h-10 px-5" loading={submitting}>
                  {step.id === 'welcome' && t('setup.getStarted')}
                  {step.id === 'ready' && (submitting ? t('setup.applying') : t('setup.finishAndOpenThePanel'))}
                  {step.id !== 'welcome' && step.id !== 'ready' && t('setup.continue')}
                  {step.id !== 'ready' && <ArrowRight size={16} />}
                </Button>
              </div>
            </div>
          </footer>
        </div>
      </form>
    </div>
  );
}

const StepTitle = forwardRef(function StepTitle(
  { title, children }: { title: string; children: ReactNode },
  ref: Ref<HTMLHeadingElement>
) {
  return (
    <div className="mb-8">
      <h1 ref={ref} tabIndex={-1} className="text-3xl font-semibold focus:outline-none">
        {title}
      </h1>
      <p className="mt-2 max-w-[58ch] text-lg text-fg-2">{children}</p>
    </div>
  );
});

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t border-line pt-7">
      {title && <h2 className="mb-4 text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}
