import { useEffect, useState } from 'react';
import { BellRing, Check, Loader2, Save, Send } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import {
  getAlertConfig,
  getApiBaseUrl,
  saveAlertConfig,
  testDiscordWebhook,
} from '../lib/apiService';

export function SettingsPage() {
  const { cpu, info, status, settings, updateSettings, updateThresholds } = useMonitor();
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
      })
      .catch(() => {
        // Keep local defaults if API unavailable
      })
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

  async function handleSaveAlerts() {
    setSavingAlerts(true);
    setAlertFeedback(null);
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
      });
      setAlertFeedback({ ok: res.ok, text: res.message });
    } catch (err) {
      setAlertFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
      });
    } finally {
      setSavingAlerts(false);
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

  return (
    <div className="space-y-5">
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
          title="Notifications Discord (Webhook Embed)"
          icon={<BellRing size={16} className="text-brand-300" />}
        >
          <p className="text-xs text-ink-400">
            Configurez un webhook Discord pour recevoir automatiquement les alertes du serveur sous forme d’embed
            riche (CPU, RAM, Disque, Température et services en échec), même lorsque le panel est fermé.
          </p>

          <ToggleRow
            label="Activer les alertes Discord"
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
              Enregistrer alertes & seuils
            </button>

            <button
              onClick={() => void handleTestWebhook()}
              disabled={testingWebhook || !webhookUrl.trim()}
              className="btn btn-ghost border border-ink-700 py-2 text-xs disabled:opacity-40"
            >
              {testingWebhook ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Envoyer un embed de test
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
            Cliquez sur « Enregistrer alertes & seuils » dans la section Discord pour synchroniser ces seuils côté serveur.
          </p>
        </Section>

        <div className="lg:col-span-2">
          <Section title="À propos">
            <p className="text-sm text-ink-300">
              <span className="font-semibold text-white">Linux-Monitor</span> est un tableau de bord de supervision
              Linux connecté en temps réel à <span className="font-mono text-brand-300">Linux-Monitor-API</span> (.NET 8 +
              WebSockets + alertes Discord).
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <Meta k="Version" v="1.0.0" />
              <Meta
                k="État API"
                v={status === 'connected' ? 'Connecté (WS)' : status === 'connecting' ? 'Connexion…' : 'Hors ligne'}
              />
              <Meta k="Endpoint" v={getApiBaseUrl()} />
              <Meta k="Licence" v="MIT" />
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="card card-pad">
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-semibold text-white">{title}</h2>
      </div>
      <div className="mt-4 space-y-2.5">{children}</div>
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
        className={`relative h-6 w-11 rounded-full transition ${value ? 'bg-brand-500' : 'bg-ink-700'}`}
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
