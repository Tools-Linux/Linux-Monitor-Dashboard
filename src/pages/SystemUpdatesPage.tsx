import { useCallback, useEffect, useRef, useState } from 'react';
import { Blocks, CalendarClock, Loader2, Play, Save } from 'lucide-react';
import {
  getUpdateSchedulerDetails,
  runSystemUpdateScheduler,
  saveUpdateSchedulerConfig,
  type UpdateSchedulerDetails,
} from '../lib/apiService';
import type { Route } from '../lib/router';
import {
  Button,
  Empty,
  Field,
  Figure,
  Loading,
  Notice,
  Section,
  Select,
  SettingRow,
  Switch,
} from '../components/ui';

export function SystemUpdatesPage({ navigate }: { navigate: (route: Route) => void }) {
  const [details, setDetails] = useState<UpdateSchedulerDetails | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [schedule, setSchedule] = useState<'daily' | 'weekly'>('daily');
  const [time, setTime] = useState('03:00');
  const [rebootIfRequired, setRebootIfRequired] = useState(true);
  const [notifyDiscord, setNotifyDiscord] = useState(false);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const initialized = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const next = await getUpdateSchedulerDetails();
      setDetails(next);
      if (!initialized.current && next.summary.installed) {
        setEnabled(next.config.enabled);
        setSchedule(next.config.schedule === 'weekly' ? 'weekly' : 'daily');
        setTime(next.config.time);
        setRebootIfRequired(next.config.rebootIfRequired);
        setNotifyDiscord(Boolean(next.config.notifyDiscord));
        setDiscordWebhookUrl(next.config.discordWebhookUrl ?? '');
        initialized.current = true;
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de charger le planificateur système.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), details?.summary.busy ? 2000 : 15000);
    return () => window.clearInterval(timer);
  }, [details?.summary.busy, refresh]);

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveUpdateSchedulerConfig({
        enabled,
        schedule,
        time,
        rebootIfRequired,
        notifyDiscord,
        discordWebhookUrl: discordWebhookUrl.trim(),
      });
      setFeedback({ ok: result.ok, message: result.message });
      if (result.ok && result.config) {
        setDetails((current) => current
          ? { ...current, config: result.config! }
          : current);
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible d’enregistrer la planification.',
      });
    } finally {
      setSaving(false);
      await refresh();
    }
  }

  async function handleRun() {
    setFeedback(null);
    try {
      const result = await runSystemUpdateScheduler();
      setFeedback({ ok: result.ok, message: result.message });
      await refresh();
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de lancer les mises à jour système.',
      });
    }
  }

  const busy = Boolean(details?.summary.busy);

  if (loading && !details) return <Loading>Chargement du planificateur…</Loading>;

  const notice = feedback && (
    <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
      {feedback.message}
    </Notice>
  );

  if (!details?.summary.installed) {
    return (
      <>
        {notice}
        <Empty icon={CalendarClock} title="Le planificateur n'est pas installé">
          <p>Installez Linux-Monitor System Updates depuis le catalogue pour programmer les mises à jour APT.</p>
          <Button variant="primary" icon={Blocks} className="mt-5" onClick={() => navigate('modules')}>
            Ouvrir les modules
          </Button>
        </Empty>
      </>
    );
  }

  const { summary, config, timerStatus } = details;

  return (
    <>
      {notice}

      <div className="cells sm:grid-cols-3">
        <Figure
          label="Minuteur systemd"
          value={timerStatus === 'active' ? 'Actif' : timerStatus}
          tone={timerStatus === 'active' ? 'ok' : 'warn'}
          sub={timerStatus === 'active' ? undefined : 'Aucune mise à jour automatique ne partira'}
        />
        <Figure
          label="Planification"
          value={config.schedule === 'weekly' ? 'Hebdomadaire' : 'Quotidienne'}
          sub={`${config.schedule === 'weekly' ? 'Le lundi' : 'Chaque jour'} à ${config.time}`}
        />
        <Figure
          label="Version du module"
          value={summary.installedVersion ?? 'Inconnue'}
          sub={
            summary.latestVersion && (
              <>
                Dernière release :{' '}
                <a href={summary.releaseUrl} target="_blank" rel="noreferrer" className="link">
                  {summary.latestVersion}
                </a>
              </>
            )
          }
        />
      </div>

      <Section
        title="Mises à jour planifiées"
        hint="Pour Debian et Ubuntu, avec APT. L'heure est celle du serveur."
      >
        <SettingRow title="Mises à jour automatiques" hint="Installe les mises à jour à l'heure choisie.">
          <Switch
            checked={enabled}
            onChange={setEnabled}
            label="Activer les mises à jour automatiques planifiées"
            disabled={busy}
          />
        </SettingRow>
        <SettingRow
          title="Redémarrer si le système le demande"
          hint="Seulement après une mise à jour planifiée. Un redémarrage interrompt les services hébergés."
        >
          <Switch
            checked={rebootIfRequired}
            onChange={setRebootIfRequired}
            label="Redémarrer si le système le demande"
            disabled={busy}
          />
        </SettingRow>
        <SettingRow
          title="Alertes Discord"
          hint="Envoie un embed après une mise à jour APT (succès, échec ou redémarrage requis)."
        >
          <Switch
            checked={notifyDiscord}
            onChange={setNotifyDiscord}
            label="Activer les alertes Discord pour les mises à jour système"
            disabled={busy}
          />
        </SettingRow>
        {notifyDiscord && (
          <div className="border-t border-line pt-4">
            <Field
              label="Webhook Discord spécifique (optionnel)"
              hint="Laissez vide pour utiliser le webhook global configuré dans les Paramètres."
            >
              <input
                type="url"
                className="input font-mono text-sm"
                value={discordWebhookUrl}
                onChange={(event) => setDiscordWebhookUrl(event.target.value)}
                disabled={busy}
                placeholder="https://discord.com/api/webhooks/..."
              />
            </Field>
          </div>
        )}
        <div className="grid gap-x-6 gap-y-5 border-t border-line pt-5 sm:grid-cols-2">
          <Field label="Fréquence">
            <Select
              value={schedule}
              onChange={(event) => setSchedule(event.target.value as 'daily' | 'weekly')}
              disabled={busy}
            >
              <option value="daily">Tous les jours</option>
              <option value="weekly">Chaque lundi</option>
            </Select>
          </Field>
          <Field label="Heure locale du serveur">
            <input
              className="input"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              disabled={busy}
            />
          </Field>
        </div>
        <Button
          variant="primary"
          className="mt-6"
          icon={Save}
          loading={saving}
          disabled={busy}
          onClick={() => void handleSave()}
        >
          Enregistrer la planification
        </Button>
      </Section>

      <Section
        title="Mise à jour manuelle"
        hint="Installe tout de suite les mises à jour disponibles. Elle ne redémarre jamais le serveur."
        actions={
          <Button
            icon={Play}
            loading={busy && summary.busyAction === 'run'}
            disabled={busy}
            onClick={() => void handleRun()}
          >
            Lancer maintenant
          </Button>
        }
      >
        {busy && (
          <p className="mb-3 flex items-center gap-2.5 font-medium" role="status">
            <Loader2 size={15} className="shrink-0 animate-spin" />
            {summary.lastTaskMessage}
          </p>
        )}
        {summary.lastTaskLog ? (
          <>
            <p className="mb-2 text-sm text-fg-2">Journal de la dernière opération</p>
            <pre className="log max-h-80">{summary.lastTaskLog}</pre>
          </>
        ) : (
          !busy && <p className="text-fg-2">Le journal de l&apos;opération s&apos;affichera ici.</p>
        )}
      </Section>
    </>
  );
}
