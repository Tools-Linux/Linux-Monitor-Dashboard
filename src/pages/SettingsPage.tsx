import { useState } from 'react';
import { Check } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { getApiBaseUrl } from '../lib/apiService';

export function SettingsPage() {
  const { cpu, info, status, settings, updateSettings, updateThresholds } = useMonitor();
  const [apiInput, setApiInput] = useState(settings.apiOrigin);
  const [savedNotice, setSavedNotice] = useState(false);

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
            label="Alertes et notifications"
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
        </Section>

        <Section title="À propos">
          <p className="text-sm text-ink-300">
            <span className="font-semibold text-white">Linux-Monitor</span> est un tableau de bord de supervision
            Linux connecté en temps réel à <span className="font-mono text-brand-300">Linux-Monitor-API</span> (.NET 8 +
            WebSockets).
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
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
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card card-pad">
      <h2 className="text-sm font-semibold text-white">{title}</h2>
      <div className="mt-4 space-y-2">{children}</div>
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
