import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Blocks,
  CalendarClock,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Palette,
  Send,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Unlock,
  X,
} from 'lucide-react';
import {
  completeSetup,
  getAlertConfig,
  PANEL_VERSION,
  skipSetup,
  testSetupDiscordWebhook,
  type SetupStatusResponse,
} from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';
import { formatCurrentTimeInTz, getBrowserTimeZone, getTimeZoneOptions } from '../lib/timezones';

const STEPS = [
  { id: 'welcome', label: 'Bienvenue' },
  { id: 'appearance', label: 'Apparence' },
  { id: 'security', label: 'Sécurité' },
  { id: 'discord', label: 'Discord' },
  { id: 'protection', label: 'Protection' },
  { id: 'modules', label: 'Modules' },
  { id: 'ready', label: 'Prêt' },
] as const;

type ThresholdPreset = 'strict' | 'balanced' | 'relaxed';

const THRESHOLD_PRESETS: Record<
  ThresholdPreset,
  { label: string; desc: string; cpu: number; memory: number; disk: number; temp: number }
> = {
  strict: { label: 'Prudent', desc: 'Alertes rapides', cpu: 75, memory: 80, disk: 75, temp: 70 },
  balanced: { label: 'Équilibré', desc: 'Recommandé', cpu: 85, memory: 90, disk: 80, temp: 75 },
  relaxed: { label: 'Tolérant', desc: 'Serveurs chargés', cpu: 92, memory: 95, disk: 90, temp: 82 },
};

function evaluatePasswordStrength(pwd: string): { score: number; label: string; color: string } {
  if (!pwd) return { score: 0, label: '', color: 'bg-ink-700' };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { score: 1, label: 'Faible', color: 'bg-err-500' };
  if (score === 2) return { score: 2, label: 'Moyen', color: 'bg-warn-500' };
  if (score === 3) return { score: 3, label: 'Bon', color: 'bg-accent-500' };
  return { score: 4, label: 'Excellent', color: 'bg-brand-500' };
}

interface SetupWizardPageProps {
  setupInfo: SetupStatusResponse | null;
  isRerun?: boolean;
  onFinished: () => void;
  onCancel?: () => void;
}

export function SetupWizardPage({ setupInfo, isRerun = false, onFinished, onCancel }: SetupWizardPageProps) {
  const { settings, auth, updateSettings, updateThresholds, refreshAuth, refreshSetup, refreshModules } =
    useMonitor();

  const [stepIndex, setStepIndex] = useState(0);

  // Step 2: Appearance
  const [theme, setTheme] = useState<'dark' | 'midnight'>(settings.theme);
  const [uiNotifications, setUiNotifications] = useState(settings.notificationsEnabled);

  // Step 3: Security
  const [authEnabled, setAuthEnabled] = useState(isRerun ? auth.enabled : true);
  const [username, setUsername] = useState(auth.username || 'admin');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  // Step 4: Discord & Thresholds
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

  // Step 5: Sensitive Commands & Daily Digest
  const [sensitiveEnabled, setSensitiveEnabled] = useState(true);
  const [monitorAllAccounts, setMonitorAllAccounts] = useState(true);
  const [accountsText, setAccountsText] = useState('');
  const [digestEnabled, setDigestEnabled] = useState(false);
  const [digestTimeZone, setDigestTimeZone] = useState(getBrowserTimeZone());
  const [digestHour, setDigestHour] = useState(8);
  const [digestMinute, setDigestMinute] = useState(0);

  // Step 6: Modules
  const sshAlreadyInstalled = Boolean(setupInfo?.sshMonitorInstalled);
  const [installSshMonitor, setInstallSshMonitor] = useState(false);

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Preload current alert settings if rerunning while authenticated
  useEffect(() => {
    if (!isRerun) return;
    getAlertConfig()
      .then((cfg) => {
        setDiscordEnabled(cfg.enabled);
        setWebhookUrl(cfg.discordWebhookUrl || '');
        setCooldownMinutes(cfg.cooldownMinutes || 5);
        setNotifyFailedServices(cfg.thresholds?.notifyFailedServices ?? true);
        if (cfg.thresholds) {
          setThresholds({
            cpu: cfg.thresholds.cpu,
            memory: cfg.thresholds.memory,
            disk: cfg.thresholds.disk,
            temp: cfg.thresholds.temp,
          });
        }
        if (cfg.sensitiveCommands) {
          setSensitiveEnabled(cfg.sensitiveCommands.enabled);
          setMonitorAllAccounts(cfg.sensitiveCommands.monitorAllAccounts);
          setAccountsText((cfg.sensitiveCommands.accounts ?? []).join(', '));
        }
        if (cfg.dailyDigest) {
          setDigestEnabled(cfg.dailyDigest.enabled);
          setDigestTimeZone(cfg.dailyDigest.timeZone || getBrowserTimeZone());
          setDigestHour(cfg.dailyDigest.hour ?? 8);
          setDigestMinute(cfg.dailyDigest.minute ?? 0);
        }
      })
      .catch(() => {});
  }, [isRerun]);

  const pwdStrength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const hasExistingPassword = Boolean(auth.hasPassword || setupInfo?.hasPassword);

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
    if (current === 'security' && authEnabled) {
      if (username.trim().length < 2) {
        return "Le nom d'utilisateur doit contenir au moins 2 caractères.";
      }
      if (!hasExistingPassword && password.length < 8) {
        return 'Définissez un mot de passe de 8 caractères minimum pour sécuriser le panel.';
      }
      if (password && password.length < 8) {
        return 'Le nouveau mot de passe doit contenir au moins 8 caractères.';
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

  function handleBack() {
    setStepError(null);
    setStepIndex((i) => Math.max(0, i - 1));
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

  async function handleSkip() {
    if (isRerun && onCancel) {
      onCancel();
      return;
    }
    setSkipping(true);
    setStepError(null);
    try {
      await skipSetup();
      await refreshSetup();
      onFinished();
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Impossible de passer le setup.');
    } finally {
      setSkipping(false);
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
          enabled: authEnabled,
          username: username.trim() || 'admin',
          password: password || undefined,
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
        installSshMonitor: !sshAlreadyInstalled && installSshMonitor,
      });

      if (!res.ok) {
        setStepError(res.message);
        return;
      }

      await Promise.all([refreshAuth(), refreshSetup()]);
      void refreshModules(true);
      onFinished();
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde finale.');
    } finally {
      setSubmitting(false);
    }
  }

  const step = STEPS[stepIndex];
  const progressPct = ((stepIndex + 1) / STEPS.length) * 100;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-between overflow-x-hidden px-4 py-6 sm:py-10">
      {/* Ambient Phone-Setup Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-[420px] w-[620px] -translate-x-1/2 rounded-full bg-brand-500/12 blur-[120px]" />
        <div className="absolute -bottom-32 right-1/4 h-[360px] w-[520px] rounded-full bg-accent-500/12 blur-[120px]" />
      </div>

      {/* Top minimal bar with iOS/Android segmented progress */}
      <div className="relative z-10 w-full max-w-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-brand-500/15 ring-1 ring-inset ring-brand-500/35">
              <Terminal size={16} className="text-brand-300" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-white">Linux-Monitor</span>
            <span className="rounded-full bg-ink-800/80 px-2 py-0.5 font-mono text-[10px] text-ink-400">
              {PANEL_VERSION}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-ink-400">
              Étape {stepIndex + 1}/{STEPS.length}
            </span>
            {isRerun && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-full border border-ink-700/70 bg-ink-900/70 p-1.5 text-ink-400 transition hover:text-white"
                title="Fermer l'assistant"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Segmented pill progress bar */}
        <div className="grid grid-cols-7 gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              disabled={idx > stepIndex}
              onClick={() => idx < stepIndex && setStepIndex(idx)}
              className={`h-1.5 rounded-full transition-all duration-500 ${
                idx < stepIndex
                  ? 'bg-brand-500 cursor-pointer hover:bg-brand-400'
                  : idx === stepIndex
                    ? 'bg-gradient-to-r from-brand-400 to-accent-400 shadow-glow'
                    : 'bg-ink-800'
              }`}
              title={s.label}
            />
          ))}
        </div>
      </div>

      {/* Main Glassmorphism Phone-Onboarding Card */}
      <div className="relative z-10 my-6 w-full max-w-2xl">
        <div
          key={step.id}
          className="animate-wizard rounded-3xl border border-ink-700/70 bg-ink-900/75 p-6 shadow-2xl backdrop-blur-xl sm:p-9"
        >
          {/* STEP 1: WELCOME ("Bonjour.") */}
          {step.id === 'welcome' && (
            <div className="flex flex-col items-center text-center">
              <div className="animate-float-slow relative mb-6">
                <div className="absolute inset-0 rounded-3xl bg-brand-500/25 blur-2xl" />
                <div className="relative grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-brand-500/25 via-ink-900 to-accent-500/25 ring-1 ring-inset ring-brand-400/40 shadow-glow">
                  <Terminal size={36} className="text-brand-300" />
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-[11px] font-medium text-brand-300">
                <Sparkles size={12} />
                {isRerun ? 'Assistant de configuration' : 'Première configuration · ~1 minute'}
              </span>

              <h1 className="mt-4 bg-gradient-to-b from-white to-ink-300 bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">
                Bonjour.
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-300">
                Préparons ton panneau <strong className="text-white">Linux-Monitor</strong> étape par étape :
                apparence, sécurité d&apos;accès, alertes Discord, surveillance des commandes sensibles et modules.
              </p>

              {/* Detected Server Pill Card */}
              <div className="mt-7 grid w-full grid-cols-1 gap-2.5 rounded-2xl border border-ink-700/60 bg-ink-950/60 p-4 text-left sm:grid-cols-3">
                <div className="flex items-center gap-2.5">
                  <Server size={16} className="shrink-0 text-brand-300" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-ink-500">Serveur détecté</p>
                    <p className="truncate font-mono text-xs font-semibold text-white">
                      {setupInfo?.hostname || 'Linux Server'}
                    </p>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-ink-500">Système</p>
                  <p className="truncate text-xs text-ink-200">{setupInfo?.os || 'Linux'}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-ink-500">Versions</p>
                  <p className="truncate font-mono text-xs text-brand-300">
                    Panel {PANEL_VERSION} · API {setupInfo?.apiVersion || PANEL_VERSION}
                  </p>
                </div>
              </div>

              <div className="mt-8 flex w-full flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={handleNext}
                  className="btn btn-primary w-full justify-center rounded-2xl py-3.5 text-sm font-semibold sm:w-auto sm:px-10"
                >
                  Commencer la configuration
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleSkip()}
                  disabled={skipping}
                  className="text-xs text-ink-400 transition hover:text-ink-200"
                >
                  {skipping
                    ? 'Redirection…'
                    : isRerun
                      ? 'Annuler et retourner aux paramètres'
                      : 'Configurer plus tard'}
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: APPEARANCE */}
          {step.id === 'appearance' && (
            <div className="space-y-6">
              <StepHeader
                icon={<Palette size={22} className="text-brand-300" />}
                title="Choisis ton apparence"
                subtitle="Sélectionne l'ambiance visuelle de ton tableau de bord. L'aperçu s'applique instantanément."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      id: 'dark',
                      title: 'Sombre Émeraude',
                      desc: 'Contraste équilibré avec accents vert émeraude',
                      bg: 'bg-[#070b14]',
                      card: 'bg-[#101726]',
                      accent: 'bg-emerald-500',
                      bar: 'from-emerald-500 to-cyan-500',
                    },
                    {
                      id: 'midnight',
                      title: 'Minuit Saphir',
                      desc: 'Noir profond bleuté, idéal pour les écrans OLED',
                      bg: 'bg-[#03060f]',
                      card: 'bg-[#0b1224]',
                      accent: 'bg-sky-400',
                      bar: 'from-sky-400 to-indigo-400',
                    },
                  ] as const
                ).map((t) => {
                  const selected = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectTheme(t.id)}
                      className={`group relative flex flex-col rounded-2xl border p-4 text-left transition ${
                        selected
                          ? 'border-brand-400 bg-brand-500/10 ring-2 ring-brand-500/30'
                          : 'border-ink-700/70 bg-ink-950/50 hover:border-ink-600'
                      }`}
                    >
                      {/* Mini Dashboard Preview */}
                      <div className={`mb-4 overflow-hidden rounded-xl border border-ink-800 p-3 ${t.bg}`}>
                        <div className="flex gap-2">
                          <div className={`w-10 space-y-1.5 rounded-lg p-1.5 ${t.card}`}>
                            <div className={`h-1.5 w-6 rounded-full ${t.accent}`} />
                            <div className="h-1 w-5 rounded-full bg-ink-700" />
                            <div className="h-1 w-4 rounded-full bg-ink-800" />
                            <div className="h-1 w-5 rounded-full bg-ink-800" />
                          </div>
                          <div className="flex-1 space-y-2">
                            <div className="grid grid-cols-2 gap-1.5">
                              <div className={`h-7 rounded-lg p-1.5 ${t.card}`}>
                                <div className="h-1 w-6 rounded-full bg-ink-600" />
                                <div className={`mt-1.5 h-1.5 w-10 rounded-full ${t.accent}`} />
                              </div>
                              <div className={`h-7 rounded-lg p-1.5 ${t.card}`}>
                                <div className="h-1 w-6 rounded-full bg-ink-600" />
                                <div className="mt-1.5 h-1.5 w-8 rounded-full bg-sky-400/80" />
                              </div>
                            </div>
                            <div className={`h-9 rounded-lg p-2 ${t.card}`}>
                              <div className={`h-full w-full rounded bg-gradient-to-r opacity-30 ${t.bar}`} />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-white">{t.title}</p>
                          <p className="mt-0.5 text-xs text-ink-400">{t.desc}</p>
                        </div>
                        <span
                          className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${
                            selected
                              ? 'border-brand-400 bg-brand-500 text-ink-950'
                              : 'border-ink-600 bg-transparent'
                          }`}
                        >
                          {selected && <Check size={12} strokeWidth={3} />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-ink-700/60 bg-ink-950/50 px-4 py-3.5">
                <div>
                  <p className="text-sm font-medium text-white">Alertes visuelles dans le panel</p>
                  <p className="text-xs text-ink-400">
                    Afficher la cloche de notifications en temps réel lorsque CPU/RAM/Disque dépassent tes seuils.
                  </p>
                </div>
                <WizardSwitch value={uiNotifications} onChange={setUiNotifications} />
              </div>
            </div>
          )}

          {/* STEP 3: SECURITY / LOCK SCREEN */}
          {step.id === 'security' && (
            <div className="space-y-5">
              <StepHeader
                icon={<Lock size={22} className="text-brand-300" />}
                title="Sécurise l'accès au panel"
                subtitle="Comme le code de verrouillage de ton téléphone : protège ton serveur et déverrouille apt upgrade."
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setAuthEnabled(true)}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    authEnabled
                      ? 'border-brand-400 bg-brand-500/10 ring-2 ring-brand-500/30'
                      : 'border-ink-700/70 bg-ink-950/40 hover:border-ink-600'
                  }`}
                >
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
                    <ShieldCheck size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-white">Page de connexion</span>
                      <span className="rounded-full bg-brand-500/20 px-2 py-0.5 text-[9px] font-semibold text-brand-300">
                        Recommandé
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-400">
                      Session signée PBKDF2 + anti-brute-force + journal d&apos;audit + déverrouille apt upgrade.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthEnabled(false)}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    !authEnabled
                      ? 'border-warn-400 bg-warn-500/10 ring-2 ring-warn-500/25'
                      : 'border-ink-700/70 bg-ink-950/40 hover:border-ink-600'
                  }`}
                >
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink-800 text-ink-300">
                    <Unlock size={18} />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-white">Accès direct</span>
                    <p className="mt-1 text-xs text-ink-400">
                      Uniquement conseillé sur réseau privé isolé / VPN. Le bouton apt upgrade reste bloqué.
                    </p>
                  </div>
                </button>
              </div>

              {authEnabled && (
                <div className="space-y-3 rounded-2xl border border-ink-700/60 bg-ink-950/50 p-4">
                  <div>
                    <label className="block text-xs font-medium text-ink-200">Identifiant administrateur</label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin"
                      className="input mt-1.5 rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-ink-200">
                        {hasExistingPassword ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe (min. 8 car.)'}
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          type={showPwd ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={hasExistingPassword ? 'Laisser vide pour conserver' : '••••••••••••'}
                          className="input rounded-xl pr-9"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPwd((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-white"
                        >
                          {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-200">Confirmer le mot de passe</label>
                      <input
                        type={showPwd ? 'text' : 'password'}
                        value={passwordConfirm}
                        onChange={(e) => setPasswordConfirm(e.target.value)}
                        placeholder="••••••••••••"
                        className="input mt-1.5 rounded-xl"
                      />
                    </div>
                  </div>

                  {password && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-ink-400">Robustesse du mot de passe</span>
                        <span className="font-semibold text-ink-200">{pwdStrength.label}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((lvl) => (
                          <div
                            key={lvl}
                            className={`h-1.5 rounded-full transition-all ${
                              pwdStrength.score >= lvl ? pwdStrength.color : 'bg-ink-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 4: DISCORD WEBHOOK & THRESHOLDS */}
          {step.id === 'discord' && (
            <div className="space-y-5">
              <StepHeader
                icon={<BellRing size={22} className="text-brand-300" />}
                title="Notifications Discord & Seuils"
                subtitle="Connecte un webhook Discord pour recevoir des embeds en temps réel si le serveur chauffe ou sature."
              />

              <div className="space-y-3 rounded-2xl border border-ink-700/60 bg-ink-950/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-white">Activer les alertes seuils Discord</span>
                  <WizardSwitch value={discordEnabled} onChange={setDiscordEnabled} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-300">URL du Webhook Discord</label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={(e) => {
                        setWebhookUrl(e.target.value);
                        if (!discordEnabled && e.target.value.startsWith('https://discord')) {
                          setDiscordEnabled(true);
                        }
                      }}
                      placeholder="https://discord.com/api/webhooks/..."
                      className="input rounded-xl font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleTestWebhook()}
                      disabled={testingWebhook || !webhookUrl.trim()}
                      className="btn btn-ghost shrink-0 rounded-xl border border-ink-700 px-3 text-xs disabled:opacity-40"
                    >
                      {testingWebhook ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                      Tester
                    </button>
                  </div>
                </div>

                {webhookFeedback && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      webhookFeedback.ok
                        ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                        : 'border-err-500/30 bg-err-500/10 text-err-300'
                    }`}
                  >
                    {webhookFeedback.text}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <label className="flex items-center gap-2 text-ink-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifyFailedServices}
                      onChange={(e) => setNotifyFailedServices(e.target.checked)}
                      className="accent-brand-500"
                    />
                    Alerter immédiatement si un service systemd échoue
                  </label>

                  <select
                    value={cooldownMinutes}
                    onChange={(e) => setCooldownMinutes(Number(e.target.value))}
                    className="rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 font-mono text-xs text-ink-200"
                  >
                    <option value={1}>Cooldown 1 min</option>
                    <option value={5}>Cooldown 5 min</option>
                    <option value={15}>Cooldown 15 min</option>
                    <option value={30}>Cooldown 30 min</option>
                  </select>
                </div>
              </div>

              {/* Threshold Presets + Sliders */}
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(THRESHOLD_PRESETS) as ThresholdPreset[]).map((key) => {
                    const p = THRESHOLD_PRESETS[key];
                    const active =
                      thresholds.cpu === p.cpu &&
                      thresholds.memory === p.memory &&
                      thresholds.disk === p.disk;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyPreset(key)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? 'border-brand-400 bg-brand-500/10 text-white'
                            : 'border-ink-700/60 bg-ink-950/40 text-ink-300 hover:border-ink-600'
                        }`}
                      >
                        <p className="text-xs font-semibold">{p.label}</p>
                        <p className="text-[10px] text-ink-400">{p.desc}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <CompactSlider
                    label="CPU"
                    unit="%"
                    value={thresholds.cpu}
                    onChange={(v) => setThresholds((t) => ({ ...t, cpu: v }))}
                  />
                  <CompactSlider
                    label="RAM"
                    unit="%"
                    value={thresholds.memory}
                    onChange={(v) => setThresholds((t) => ({ ...t, memory: v }))}
                  />
                  <CompactSlider
                    label="Disque"
                    unit="%"
                    value={thresholds.disk}
                    onChange={(v) => setThresholds((t) => ({ ...t, disk: v }))}
                  />
                  <CompactSlider
                    label="Température"
                    unit="°C"
                    value={thresholds.temp}
                    onChange={(v) => setThresholds((t) => ({ ...t, temp: v }))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: SENSITIVE COMMANDS & DAILY DIGEST */}
          {step.id === 'protection' && (
            <div className="space-y-5">
              <StepHeader
                icon={<ShieldAlert size={22} className="text-err-400" />}
                title="Protection proactive & Rapport matinal"
                subtitle="Surveille automatiquement les commandes critiques sur la machine et reçois un bilan quotidien."
              />

              {/* Sensitive commands card */}
              <div className="space-y-3 rounded-2xl border border-ink-700/60 bg-ink-950/50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">Alertes sur commandes sensibles</p>
                    <p className="text-xs text-ink-400">
                      Détecte les commandes critiques avec masquage automatique des mots de passe/tokens.
                    </p>
                  </div>
                  <WizardSwitch value={sensitiveEnabled} onChange={setSensitiveEnabled} />
                </div>

                {sensitiveEnabled && (
                  <>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {['rm -rf', 'passwd', 'useradd', 'chmod 777', 'sudo su', 'visudo', 'curl | sh', 'ufw disable'].map(
                        (cmd) => (
                          <span
                            key={cmd}
                            className="rounded-lg border border-err-500/25 bg-err-500/10 px-2 py-0.5 font-mono text-[11px] text-err-300"
                          >
                            {cmd}
                          </span>
                        )
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-ink-800 pt-2.5 text-xs">
                      <span className="text-ink-300">Surveiller tous les comptes Linux (+ root)</span>
                      <WizardSwitch value={monitorAllAccounts} onChange={setMonitorAllAccounts} />
                    </div>

                    {!monitorAllAccounts && (
                      <input
                        value={accountsText}
                        onChange={(e) => setAccountsText(e.target.value)}
                        placeholder="Comptes séparés par virgule (ex: root, ubuntu)"
                        className="input rounded-xl py-1.5 font-mono text-xs"
                      />
                    )}
                  </>
                )}
              </div>

              {/* Daily Digest card */}
              <div className="space-y-3 rounded-2xl border border-ink-700/60 bg-ink-950/50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CalendarClock size={18} className="mt-0.5 shrink-0 text-accent-400" />
                    <div>
                      <p className="text-sm font-semibold text-white">Rapport quotidien Discord (Daily Digest)</p>
                      <p className="text-xs text-ink-400">
                        Embed matinal : uptime, pics CPU/RAM 24h, disque libre, paquets apt, SSH-Monitor & audit.
                      </p>
                    </div>
                  </div>
                  <WizardSwitch value={digestEnabled} onChange={setDigestEnabled} />
                </div>

                {digestEnabled && (
                  <div className="space-y-3 border-t border-ink-800 pt-3">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <label className="font-medium text-ink-200">1. Choisis ton fuseau horaire</label>
                        <span className="font-mono text-[11px] text-brand-300">
                          Maintenant : {formatCurrentTimeInTz(digestTimeZone)}
                        </span>
                      </div>
                      <select
                        value={digestTimeZone}
                        onChange={(e) => setDigestTimeZone(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-ink-700 bg-ink-900 px-3 py-2 text-xs text-ink-100 focus:border-brand-500 focus:outline-none"
                      >
                        {getTimeZoneOptions(digestTimeZone).map((tz) => (
                          <option key={tz.id} value={tz.id}>
                            {tz.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="mr-1 text-xs text-ink-300">2. Heure :</span>
                        {[7, 8, 9].map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => {
                              setDigestHour(h);
                              setDigestMinute(0);
                            }}
                            className={`rounded-lg px-2.5 py-1 font-mono text-xs transition ${
                              digestHour === h && digestMinute === 0
                                ? 'bg-brand-500 font-semibold text-ink-950'
                                : 'border border-ink-700 bg-ink-900 text-ink-300 hover:text-white'
                            }`}
                          >
                            {String(h).padStart(2, '0')}:00
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <select
                          value={digestHour}
                          onChange={(e) => setDigestHour(Number(e.target.value))}
                          className="rounded-lg border border-ink-700 bg-ink-900 px-2 py-1 font-mono text-xs text-ink-100"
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
                          className="rounded-lg border border-ink-700 bg-ink-900 px-2 py-1 font-mono text-xs text-ink-100"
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
                )}
              </div>
            </div>
          )}

          {/* STEP 6: MODULES (SSH-MONITOR) */}
          {step.id === 'modules' && (
            <div className="space-y-5">
              <StepHeader
                icon={<Blocks size={22} className="text-accent-400" />}
                title="Modules Tools-Linux"
                subtitle="Ajoute des extensions de sécurité directement intégrées dans la barre latérale du panel."
              />

              <button
                type="button"
                disabled={sshAlreadyInstalled}
                onClick={() => setInstallSshMonitor((v) => !v)}
                className={`flex w-full items-start justify-between gap-4 rounded-2xl border p-5 text-left transition ${
                  sshAlreadyInstalled
                    ? 'border-brand-500/35 bg-brand-500/5 cursor-default'
                    : installSshMonitor
                      ? 'border-brand-400 bg-brand-500/10 ring-2 ring-brand-500/30'
                      : 'border-ink-700/70 bg-ink-950/50 hover:border-ink-600'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-500/15 text-brand-300 ring-1 ring-inset ring-brand-500/30">
                    <Shield size={22} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-white">SSH Monitor</span>
                      <span className="rounded-full bg-ink-800 px-2 py-0.5 font-mono text-[10px] text-ink-300">
                        Tools-Linux/SSH-Monitor
                      </span>
                      {sshAlreadyInstalled && (
                        <span className="chip bg-brand-500/15 py-0.5 text-[10px] text-brand-300 ring-1 ring-inset ring-brand-500/30">
                          <CheckCircle2 size={11} /> Déjà installé
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-300">
                      Surveille les connexions SSH en temps réel, compare les adresses IP à ta whitelist et envoie une
                      alerte Discord instantanée dès qu&apos;une IP inconnue se connecte.
                    </p>
                  </div>
                </div>

                {!sshAlreadyInstalled && (
                  <span
                    className={`mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition ${
                      installSshMonitor
                        ? 'border-brand-400 bg-brand-500 text-ink-950'
                        : 'border-ink-600 bg-transparent'
                    }`}
                  >
                    {installSshMonitor && <Check size={14} strokeWidth={3} />}
                  </span>
                )}
              </button>

              <p className="text-center text-xs text-ink-400">
                Tu pourras toujours installer, configurer ou désinstaller tes modules à tout moment depuis l&apos;onglet{' '}
                <strong className="text-ink-200">Modules</strong>.
              </p>
            </div>
          )}

          {/* STEP 7: READY SUMMARY */}
          {step.id === 'ready' && (
            <div className="space-y-6">
              <div className="flex flex-col items-center text-center">
                <div className="grid h-16 w-16 place-items-center rounded-3xl bg-brand-500/15 text-brand-300 ring-1 ring-inset ring-brand-400/40 shadow-glow">
                  <CheckCircle2 size={32} />
                </div>
                <h2 className="mt-4 text-2xl font-bold text-white">Tout est prêt !</h2>
                <p className="mt-1 text-sm text-ink-400">
                  Vérifie tes choix ci-dessous puis lance ton panneau Linux-Monitor.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <SummaryItem
                  label="Apparence"
                  value={theme === 'dark' ? 'Sombre Émeraude' : 'Minuit Saphir'}
                  ok
                />
                <SummaryItem
                  label="Page de connexion"
                  value={authEnabled ? `Activée (${username.trim() || 'admin'})` : 'Désactivée'}
                  ok={authEnabled}
                />
                <SummaryItem
                  label="Alertes Discord"
                  value={
                    webhookUrl.trim()
                      ? discordEnabled
                        ? `Actives (CPU ${thresholds.cpu}% / RAM ${thresholds.memory}%)`
                        : 'Webhook enregistré (seuils off)'
                      : 'Non configuré'
                  }
                  ok={Boolean(webhookUrl.trim())}
                />
                <SummaryItem
                  label="Commandes sensibles"
                  value={sensitiveEnabled ? 'Surveillance active (12 règles)' : 'Désactivée'}
                  ok={sensitiveEnabled}
                />
                <SummaryItem
                  label="Rapport quotidien"
                  value={
                    digestEnabled
                      ? `${String(digestHour).padStart(2, '0')}:${String(digestMinute).padStart(2, '0')} (${digestTimeZone})`
                      : 'Désactivé'
                  }
                  ok={digestEnabled}
                />
                <SummaryItem
                  label="Module SSH-Monitor"
                  value={
                    sshAlreadyInstalled
                      ? 'Déjà installé'
                      : installSshMonitor
                        ? 'Installation au lancement'
                        : 'Non sélectionné'
                  }
                  ok={sshAlreadyInstalled || installSshMonitor}
                />
              </div>
            </div>
          )}

          {/* Error banner */}
          {stepError && (
            <div className="mt-5 rounded-xl border border-err-500/35 bg-err-500/10 px-4 py-2.5 text-xs text-err-300">
              {stepError}
            </div>
          )}

          {/* Footer Navigation (Steps 2..7) */}
          {step.id !== 'welcome' && (
            <div className="mt-8 flex items-center justify-between gap-3 border-t border-ink-800/80 pt-5">
              <button
                type="button"
                onClick={handleBack}
                disabled={submitting}
                className="btn btn-ghost rounded-xl border border-ink-700/70 px-4 py-2.5 text-xs"
              >
                <ArrowLeft size={15} />
                Précédent
              </button>

              {step.id !== 'ready' ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="btn btn-primary rounded-xl px-6 py-2.5 text-xs font-semibold"
                >
                  Continuer
                  <ArrowRight size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleComplete()}
                  disabled={submitting}
                  className="btn btn-primary rounded-xl px-6 py-2.5 text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                  {submitting ? 'Application…' : 'Terminer et ouvrir le panel'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom subtle progress hint */}
      <div className="relative z-10 text-center text-[11px] text-ink-500">
        Configuration locale chiffrée (<span className="font-mono">chmod 600</span>) · {Math.round(progressPct)}%
      </div>
    </div>
  );
}

function StepHeader({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex items-start gap-3.5">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink-850 ring-1 ring-inset ring-ink-700">
        {icon}
      </div>
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white">{title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-400">{subtitle}</p>
      </div>
    </div>
  );
}

function WizardSwitch({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${value ? 'bg-brand-500' : 'bg-ink-700'}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          value ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  );
}

function CompactSlider({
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
    <div className="rounded-xl border border-ink-700/60 bg-ink-950/50 px-3 py-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-ink-300">{label}</span>
        <span className="font-mono font-semibold text-brand-300">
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
        className="mt-2 w-full accent-brand-500"
      />
    </div>
  );
}

function SummaryItem({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-ink-700/60 bg-ink-950/50 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wider text-ink-500">{label}</p>
        <p className="truncate text-xs font-medium text-ink-100">{value}</p>
      </div>
      <span
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${
          ok ? 'bg-brand-500/15 text-brand-300' : 'bg-ink-800 text-ink-500'
        }`}
      >
        <Check size={12} />
      </span>
    </div>
  );
}
