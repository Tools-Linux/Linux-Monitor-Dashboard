import { useCallback, useEffect, useRef, useState } from 'react';
import { Blocks, CalendarClock, Loader2, Play, Save } from 'lucide-react';
import {
  getUpdateSchedulerDetails,
  runSystemUpdateScheduler,
  saveUpdateSchedulerConfig,
  type UpdateSchedulerDetails,
} from '../lib/apiService';
import { apiText } from '../lib/apiText';
import { t } from '../lib/i18n';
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
        message: error instanceof Error ? error.message : t('systemUpdates.couldNotLoadTheSystem'),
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
        message: error instanceof Error ? error.message : t('systemUpdates.couldNotSaveTheSchedule'),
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
        message: error instanceof Error ? error.message : t('systemUpdates.couldNotStartTheSystem'),
      });
    }
  }

  const busy = Boolean(details?.summary.busy);

  if (loading && !details) return <Loading>{t('systemUpdates.loadingTheScheduler')}</Loading>;

  const notice = feedback && (
    <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
      {feedback.message}
    </Notice>
  );

  if (!details?.summary.installed) {
    return (
      <>
        {notice}
        <Empty icon={CalendarClock} title={t('systemUpdates.theSchedulerIsNotInstalled')}>
          <p>{t('systemUpdates.installLinuxMonitorSystemUpdates')}</p>
          <Button variant="primary" icon={Blocks} className="mt-5" onClick={() => navigate('modules')}>
            {t('common.openModules')}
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
          label={t('common.systemdTimer')}
          value={timerStatus === 'active' ? t('common.active') : timerStatus}
          tone={timerStatus === 'active' ? 'ok' : 'warn'}
          sub={timerStatus === 'active' ? undefined : t('systemUpdates.noAutomaticUpdateWillRun')}
        />
        <Figure
          label={t('systemUpdates.schedule')}
          value={config.schedule === 'weekly' ? t('common.weekly') : t('common.daily')}
          sub={t('systemUpdates.at', {
            schedule: config.schedule === 'weekly' ? t('systemUpdates.mondays') : t('systemUpdates.everyDay'),
            time: config.time,
          })}
        />
        <Figure
          label={t('systemUpdates.moduleVersion')}
          value={summary.installedVersion ?? t('common.unknown')}
          sub={
            summary.latestVersion && (
              <>
                {t('common.latestRelease')}{' '}
                <a href={summary.releaseUrl} target="_blank" rel="noreferrer" className="link">
                  {summary.latestVersion}
                </a>
              </>
            )
          }
        />
      </div>

      <Section title={t('systemUpdates.scheduledUpdates')} hint={t('systemUpdates.forDebianAndUbuntuWith')}>
        <SettingRow title={t('systemUpdates.automaticUpdates')} hint={t('systemUpdates.installsUpdatesAtTheChosen')}>
          <Switch
            checked={enabled}
            onChange={setEnabled}
            label={t('systemUpdates.turnOnScheduledAutomaticUpdates')}
            disabled={busy}
          />
        </SettingRow>
        <SettingRow
          title={t('systemUpdates.rebootIfTheSystemRequests')}
          hint={t('systemUpdates.onlyAfterAScheduledUpdate')}
        >
          <Switch
            checked={rebootIfRequired}
            onChange={setRebootIfRequired}
            label={t('systemUpdates.rebootIfTheSystemRequests')}
            disabled={busy}
          />
        </SettingRow>
        <SettingRow title={t('common.discordAlerts')} hint={t('systemUpdates.sendsAnEmbedAfterAn')}>
          <Switch
            checked={notifyDiscord}
            onChange={setNotifyDiscord}
            label={t('systemUpdates.turnOnDiscordAlertsFor')}
            disabled={busy}
          />
        </SettingRow>
        {notifyDiscord && (
          <div className="border-t border-line pt-4">
            <Field label={t('common.specificDiscordWebhookOptional')} hint={t('common.leaveEmptyToUseThe')}>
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
          <Field label={t('common.frequency')}>
            <Select
              value={schedule}
              onChange={(event) => setSchedule(event.target.value as 'daily' | 'weekly')}
              disabled={busy}
            >
              <option value="daily">{t('systemUpdates.everyDayOption')}</option>
              <option value="weekly">{t('systemUpdates.everyMonday')}</option>
            </Select>
          </Field>
          <Field label={t('systemUpdates.serverLocalTime')}>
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
          {t('common.saveTheSchedule')}
        </Button>
      </Section>

      <Section
        title={t('systemUpdates.manualUpdate')}
        hint={t('systemUpdates.installsTheAvailableUpdatesRight')}
        actions={
          <Button
            icon={Play}
            loading={busy && summary.busyAction === 'run'}
            disabled={busy}
            onClick={() => void handleRun()}
          >
            {t('systemUpdates.runNow')}
          </Button>
        }
      >
        {busy && (
          <p className="mb-3 flex items-center gap-2.5 font-medium" role="status">
            <Loader2 size={15} className="shrink-0 animate-spin" />
            {apiText(summary, 'lastTaskMessage')}
          </p>
        )}
        {summary.lastTaskLog ? (
          <>
            <p className="mb-2 text-sm text-fg-2">{t('systemUpdates.logOfTheLastOperation')}</p>
            <pre className="log max-h-80">{summary.lastTaskLog}</pre>
          </>
        ) : (
          !busy && <p className="text-fg-2">{t('systemUpdates.theOperationLogWillAppear')}</p>
        )}
      </Section>
    </>
  );
}
