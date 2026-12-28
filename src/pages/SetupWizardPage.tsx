import { forwardRef, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { ArrowLeft, ArrowRight, Blocks, Check, CheckCircle2, Send } from 'lucide-react';
import { CooldownSelect, DigestSchedule, ThresholdSliders } from '../components/AlertFields';
import { TickMeter } from '../components/Meters';
import { ThemePicker } from '../components/ThemePicker';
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
import { useMonitor } from '../lib/MonitorContext';
import { NAV } from '../lib/nav';
import type { Hue } from '../lib/palette';
import type { Route } from '../lib/router';
import { getBrowserTimeZone } from '../lib/timezones';

const STEPS = [
  { id: 'welcome', label: 'Bienvenue' },
  { id: 'appearance', label: 'Apparence' },
  { id: 'security', label: 'Sécurité' },
  { id: 'discord', label: 'Discord' },
  { id: 'protection', label: 'Protection' },
  { id: 'modules', label: 'Modules' },
  { id: 'ready', label: 'Récapitulatif' },
] as const;

type ThresholdPreset = 'strict' | 'balanced' | 'relaxed';

const THRESHOLD_PRESETS: Record<
  ThresholdPreset,
  { label: string; desc: string; cpu: number; memory: number; disk: number; temp: number }
> = {
  strict: { label: 'Prudent', desc: 'Alerte tôt', cpu: 75, memory: 80, disk: 75, temp: 70 },
  balanced: { label: 'Équilibré', desc: 'Recommandé', cpu: 85, memory: 90, disk: 80, temp: 75 },
  relaxed: { label: 'Tolérant', desc: 'Serveurs chargés', cpu: 92, memory: 95, disk: 90, temp: 82 },
};

const SENSITIVE_EXAMPLES = ['rm -rf', 'passwd', 'useradd', 'chmod 777', 'sudo su', 'visudo', 'curl | sh', 'ufw disable'];

function evaluatePasswordStrength(pwd: string): { score: number; label: string; hue: Hue } {
  if (!pwd) return { score: 0, label: '', hue: 'alt' };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { score: 1, label: 'Faible', hue: 'crit' };
  if (score === 2) return { score: 2, label: 'Moyen', hue: 'warn' };
  if (score === 3) return { score: 3, label: 'Bon', hue: 'ok' };
  return { score: 4, label: 'Excellent', hue: 'ok' };
}

const pad = (n: number) => String(n).padStart(2, '0');

interface SetupWizardPageProps {
  setupInfo: SetupStatusResponse | null;
  onFinished: () => void;
}

export function SetupWizardPage({ setupInfo, onFinished }: SetupWizardPageProps) {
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
        description:
          'Surveille les connexions SSH en temps réel, compare les adresses IP à votre liste blanche et envoie une alerte Discord dès qu’une adresse inconnue se connecte.',
        category: 'Sécurité',
        repo: 'Tools-Linux/SSH-Monitor',
        installed: Boolean(setupInfo?.sshMonitorInstalled),
      },
      {
        id: 'backup-restore',
        name: 'Linux-Monitor Backup',
        description:
          'Sauvegardes planifiées, chaque jour ou chaque semaine, export et restauration des archives depuis le panel.',
        category: 'Sauvegarde',
        repo: 'Tools-Linux/Linux-Monitor-Backup',
        installed: false,
      },
      {
        id: 'system-updates',
        name: 'Linux-Monitor System Updates',
        description:
          'Planifie les mises à jour APT de Debian et Ubuntu, et ne redémarre que si le système l’exige.',
        category: 'Maintenance',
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
          'Surveillez Fail2ban en temps réel, débannissez une IP en 1 clic, consultez vos règles UFW et recevez des alertes multi-canaux lors d’un ban.',
        category: 'Sécurité',
        repo: 'Tools-Linux/Linux-Monitor-Fail2ban',
        installed: false,
      },
    ];
  }, [setupInfo]);

  const [selectedModules, setSelectedModules] = useState<string[]>([]);

  function toggleModule(id: string) {
    setSelectedModules((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  const pwdStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  function selectTheme(next: 'dark' | 'midnight') {
    setTheme(next);
    updateSettings({ theme: next });
  }

  function applyPreset(preset: ThresholdPreset) {
    const p = THRESHOLD_PRESETS[preset];
    setThresholds({ cpu: p.cpu, memory: p.memory, disk: p.disk, temp: p.temp });
  }

  function validateCurrentStep(): string | null {
    const current = STEPS[stepIndex].id;
    if (current === 'security') {
      const name = username.trim();
      if (name.length < 2 || name.length > 64) {
        return "Le nom d'utilisateur doit contenir entre 2 et 64 caractères.";
      }
      if (name.includes('|')) {
        return "Le nom d'utilisateur ne peut pas contenir le caractère « | ».";
      }
      if (password.length < 8) {
        return 'Définissez un mot de passe de 8 caractères minimum pour sécuriser le panel.';
      }
      if (password !== passwordConfirm) {
        return 'Les mots de passe ne correspondent pas.';
      }
    }
    if (current === 'discord') {
      const trimmed = webhookUrl.trim();
      if (trimmed && !/^https:\/\/(canary\.|ptb\.)?discord(app)?\.com\/api\/webhooks\//i.test(trimmed)) {
        return "L'URL Discord doit commencer par https://discord.com/api/webhooks/…";
      }
      if (discordEnabled && !trimmed) {
        return 'Saisissez une URL de webhook Discord ou désactivez les alertes Discord pour continuer.';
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
    setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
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
      const res = await testSetupDiscordWebhook(trimmed);
      setWebhookFeedback({ ok: res.ok, text: res.message });
    } catch (err) {
      setWebhookFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Erreur lors de l'envoi du test.",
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
      setStepError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde finale.');
    } finally {
      setSubmitting(false);
    }
  }

  const step = STEPS[stepIndex];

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
    { label: 'Apparence', value: theme === 'dark' ? 'Sombre' : 'Minuit', on: true },
    { label: 'Compte administrateur', value: username.trim(), on: true },
    {
      label: 'Alertes Discord',
      value: !webhookUrl.trim()
        ? 'Non configurées'
        : discordEnabled
          ? `Actives dès ${thresholds.cpu}% de CPU et ${thresholds.memory}% de RAM`
          : 'Webhook enregistré, seuils désactivés',
      on: Boolean(webhookUrl.trim()),
    },
    {
      label: 'Commandes sensibles',
      value: sensitiveEnabled ? 'Surveillées' : 'Non surveillées',
      on: sensitiveEnabled,
    },
    {
      label: 'Rapport quotidien',
      value: digestEnabled ? `À ${pad(digestHour)}:${pad(digestMinute)} (${digestTimeZone})` : 'Désactivé',
      on: digestEnabled,
    },
    {
      label: 'Modules',
      value:
        modulesToInstall.length > 0
          ? `À installer : ${names(modulesToInstall)}`
          : modulesInstalled.length > 0
            ? `Déjà installés : ${names(modulesInstalled)}`
            : 'Aucun',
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
            <p className="text-sm text-fg-2">Installation</p>
          </div>
          <p className="text-sm text-fg-2 md:hidden">
            Étape {stepIndex + 1} sur {STEPS.length}
          </p>
        </div>
        <TickMeter
          value={((stepIndex + 1) / STEPS.length) * 100}
          hue="alt"
          severity={false}
          className="mt-4 h-2 md:hidden"
        />
        <ol aria-label="Étapes de l'installation" className="mt-7 hidden space-y-0.5 md:block">
          {STEPS.map((s, i) => {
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
                  {done && <span className="sr-only">, étape terminée</span>}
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
                  <h1 ref={titleRef} tabIndex={-1} className="figure text-5xl focus:outline-none md:text-6xl">
                    Bonjour.
                  </h1>
                  <p className="mt-5 max-w-[52ch] text-lg text-fg-2">
                    Préparons votre panneau Linux-Monitor : apparence, mot de passe, alertes Discord, commandes sensibles
                    et modules. Comptez environ une minute.
                  </p>
                  <div className="mt-10 border-t border-line pt-6">
                    <FactGrid
                      className="gap-y-5 sm:grid-cols-3"
                      rows={[
                        { label: 'Serveur détecté', value: setupInfo?.hostname || 'Serveur Linux' },
                        { label: 'Système', value: setupInfo?.os || 'Linux' },
                        {
                          label: 'Versions',
                          value: `Panel ${PANEL_VERSION}, API ${setupInfo?.apiVersion || PANEL_VERSION}`,
                        },
                      ]}
                    />
                  </div>
                </>
              )}

              {step.id === 'appearance' && (
                <>
                  <StepTitle ref={titleRef} title="Choisissez l'apparence">
                    L&apos;aperçu s&apos;applique tout de suite. Vous pourrez en changer dans les Paramètres.
                  </StepTitle>
                  <ThemePicker value={theme} onChange={selectTheme} />
                  <Group>
                    <SettingRow
                      title="Alertes dans le panel"
                      hint="La cloche signale en direct les seuils dépassés et les services en échec."
                    >
                      <Switch
                        checked={uiNotifications}
                        onChange={setUiNotifications}
                        label="Afficher les alertes dans le panel"
                      />
                    </SettingRow>
                  </Group>
                </>
              )}

              {step.id === 'security' && (
                <>
                  <StepTitle ref={titleRef} title="Protégez l'accès au panel">
                    Sans ce mot de passe, personne n&apos;entre. Gardez-le : il est aussi demandé pour redémarrer ou
                    éteindre le serveur.
                  </StepTitle>
                  <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                    <Field label="Identifiant administrateur" className="sm:col-span-2">
                      <input
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className="input"
                      />
                    </Field>
                    <Field label="Mot de passe" hint="8 caractères au minimum">
                      <PasswordInput
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        visible={showPwd}
                        onVisibleChange={setShowPwd}
                      />
                    </Field>
                    <Field label="Confirmer le mot de passe">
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
                      <span className="shrink-0 text-sm text-fg-2">Robustesse</span>
                      <TickMeter value={pwdStrength.score * 25} hue={pwdStrength.hue} severity={false} className="h-3" />
                      <span className="w-16 shrink-0 text-right text-sm font-semibold">{pwdStrength.label}</span>
                    </div>
                  )}
                </>
              )}

              {step.id === 'discord' && (
                <>
                  <StepTitle ref={titleRef} title="Alertes Discord">
                    Un message quand le serveur sature, chauffe ou perd un service. Vous pouvez passer cette étape.
                  </StepTitle>
                  <Field label="Adresse du webhook">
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
                        Tester
                      </Button>
                    </span>
                  </Field>
                  {webhookFeedback && (
                    <Notice tone={webhookFeedback.ok ? 'ok' : 'crit'} className="mt-4">
                      {webhookFeedback.text}
                    </Notice>
                  )}
                  <Group>
                    <SettingRow title="Seuils dépassés" hint="Processeur, mémoire, disque et température.">
                      <Switch
                        checked={discordEnabled}
                        onChange={setDiscordEnabled}
                        label="Alerter quand un seuil est dépassé"
                      />
                    </SettingRow>
                    <SettingRow title="Services en échec" hint="Dès qu'un service systemd tombe.">
                      <Switch
                        checked={notifyFailedServices}
                        onChange={setNotifyFailedServices}
                        label="Alerter si un service systemd échoue"
                      />
                    </SettingRow>
                    <SettingRow title="Délai entre deux alertes" hint="Évite de recevoir la même alerte en boucle.">
                      <CooldownSelect value={cooldownMinutes} onChange={setCooldownMinutes} />
                    </SettingRow>
                  </Group>
                  <Group title="Seuils">
                    <div role="group" aria-label="Réglages prêts à l'emploi" className="mb-7 grid gap-3 sm:grid-cols-3">
                      {(Object.keys(THRESHOLD_PRESETS) as ThresholdPreset[]).map((key) => {
                        const p = THRESHOLD_PRESETS[key];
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
                  <StepTitle ref={titleRef} title="Protection et rapport quotidien">
                    Le panel surveille les commandes à risque tapées sur la machine, et peut vous envoyer un bilan chaque
                    jour.
                  </StepTitle>
                  <SettingRow
                    title="Commandes sensibles"
                    hint="Chaque commande détectée est inscrite à l'audit et envoyée sur Discord. Mots de passe et jetons sont masqués."
                  >
                    <Switch
                      checked={sensitiveEnabled}
                      onChange={setSensitiveEnabled}
                      label="Surveiller les commandes sensibles"
                    />
                  </SettingRow>
                  {sensitiveEnabled && (
                    <>
                      <p className="flex flex-wrap gap-1.5" aria-label="Exemples de commandes surveillées">
                        {SENSITIVE_EXAMPLES.map((cmd) => (
                          <code key={cmd} className="code text-xs text-fg-2">
                            {cmd}
                          </code>
                        ))}
                      </p>
                      <div className="mt-5">
                        <SettingRow title="Tous les comptes Linux" hint="Root compris. Sinon, seulement ceux que vous listez.">
                          <Switch
                            checked={monitorAllAccounts}
                            onChange={setMonitorAllAccounts}
                            label="Surveiller tous les comptes Linux"
                          />
                        </SettingRow>
                      </div>
                      {!monitorAllAccounts && (
                        <Field label="Comptes surveillés" hint="Séparés par des virgules" className="mt-4">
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
                    <SettingRow
                      title="Rapport quotidien sur Discord"
                      hint="Uptime, pics de CPU et de mémoire sur 24 h, disque libre, paquets apt, SSH Monitor et audit."
                    >
                      <Switch
                        checked={digestEnabled}
                        onChange={setDigestEnabled}
                        label="Envoyer un rapport chaque jour"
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
                  <StepTitle ref={titleRef} title="Modules Tools-Linux">
                    Ceux que vous cochez s&apos;installent au lancement. Vous pourrez en ajouter ou en retirer à tout
                    moment depuis la page Modules.
                  </StepTitle>
                  <div role="group" aria-label="Modules à installer" className="grid gap-3">
                    {availableModules.map((mod) => {
                      const Icon = NAV[mod.id as Route]?.icon ?? Blocks;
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
                                {mod.installed ? 'Déjà installé' : mod.category}
                              </Tag>
                            </span>
                          }
                          hint={
                            <>
                              {mod.description}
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
                  <StepTitle ref={titleRef} title="Tout est prêt">
                    Vérifiez vos choix, puis ouvrez le panel. Tout reste modifiable dans les Paramètres.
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
                    Vos réglages restent sur ce serveur, dans des fichiers que lui seul peut lire (
                    <code className="code">chmod 600</code>).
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
                    Serveur prêt
                  </Status>
                ) : (
                  <Button
                    variant="ghost"
                    icon={ArrowLeft}
                    disabled={submitting}
                    onClick={() => goBackTo(stepIndex - 1)}
                    className="-ml-3.5"
                  >
                    Précédent
                  </Button>
                )}
                <Button type="submit" variant="primary" className="h-10 px-5" loading={submitting}>
                  {step.id === 'welcome' && 'Commencer'}
                  {step.id === 'ready' && (submitting ? 'Application…' : 'Terminer et ouvrir le panel')}
                  {step.id !== 'welcome' && step.id !== 'ready' && 'Continuer'}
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
