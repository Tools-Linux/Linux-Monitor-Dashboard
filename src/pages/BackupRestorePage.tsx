import { useCallback, useEffect, useRef, useState } from 'react';
import { Archive, Blocks, CheckCircle2, Download, Loader2, RefreshCw, RotateCcw, Save } from 'lucide-react';
import {
  createBackup,
  exportBackup,
  getBackupRestoreDetails,
  restoreBackup,
  saveBackupRestoreConfig,
  type BackupRestoreDetails,
} from '../lib/apiService';
import { apiText } from '../lib/apiText';
import { locale, t } from '../lib/i18n';
import {
  Band,
  Button,
  Confirm,
  Empty,
  Field,
  Figure,
  IconButton,
  Loading,
  Notice,
  Select,
  SettingRow,
  Switch,
} from '../components/ui';

const getGoodToKnow = () => [
  {
    title: t('backup.whatIsBackedUp'),
    text: t('backup.onlyTheListedPathsBy'),
  },
  {
    title: t('backup.whereArchivesGo'),
    text: t('backup.intoTarGzFilesOn'),
  },
  {
    title: t('backup.sensitiveData'),
    text: t('backup.somePathsEtcInParticular'),
  },
  {
    title: t('backup.retention'),
    text: t('backup.contentOwnersAndPermissionsAre'),
  },
  {
    title: t('backup.exportAndRestore'),
    text: t('backup.exportDownloadsACopyAnd'),
  },
];

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

export function BackupRestorePage() {
  const [details, setDetails] = useState<BackupRestoreDetails | null>(null);
  const [sourcesText, setSourcesText] = useState('');
  const [destination, setDestination] = useState('/var/backups/linux-monitor');
  const [automaticEnabled, setAutomaticEnabled] = useState(true);
  const [retention, setRetention] = useState(7);
  const [schedule, setSchedule] = useState<'daily' | 'weekly'>('daily');
  const [notifyDiscord, setNotifyDiscord] = useState(false);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState('');
  const [confirmRestore, setConfirmRestore] = useState<string | null>(null);
  const [exportingBackupId, setExportingBackupId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const initialized = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const next = await getBackupRestoreDetails();
      setDetails(next);
      if (!initialized.current && next.summary.installed) {
        setSourcesText(next.config.sources.join('\n'));
        setDestination(next.config.destination);
        setAutomaticEnabled(next.config.enabled ?? true);
        setRetention(next.config.retention);
        setSchedule(next.config.schedule === 'weekly' ? 'weekly' : 'daily');
        setNotifyDiscord(Boolean(next.config.notifyDiscord));
        setDiscordWebhookUrl(next.config.discordWebhookUrl ?? '');
        initialized.current = true;
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : t('backup.couldNotLoadTheBackup'),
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

  async function handleBackup() {
    setFeedback(null);
    try {
      const result = await createBackup();
      setFeedback({ ok: result.ok, message: result.message });
      await refresh();
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : t('backup.couldNotStartTheBackup'),
      });
    }
  }

  async function handleRestore(backupId: string) {
    setConfirmRestore(null);
    setFeedback(null);
    try {
      const result = await restoreBackup(backupId);
      setFeedback({ ok: result.ok, message: result.message });
      await refresh();
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : t('backup.couldNotStartTheRestore'),
      });
    }
  }

  async function handleExport(backupId: string) {
    setExportingBackupId(backupId);
    setFeedback(null);
    try {
      await exportBackup(backupId);
      setFeedback({ ok: true, message: t('backup.archiveDownloaded', { backupId }) });
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : t('backup.couldNotExportThisArchive'),
      });
    } finally {
      setExportingBackupId(null);
    }
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveBackupRestoreConfig({
        enabled: automaticEnabled,
        sources: sourcesText.split(/\r?\n/).map((path) => path.trim()).filter(Boolean),
        destination,
        retention,
        schedule,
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
        message: error instanceof Error ? error.message : t('backup.couldNotSaveTheConfiguration'),
      });
    } finally {
      setSaving(false);
      await refresh();
    }
  }

  const busy = Boolean(details?.summary.busy);
  const configuredAutomaticEnabled = details?.config.enabled ?? true;

  if (loading && !details) return <Loading>{t('backup.loadingBackups')}</Loading>;

  const notice = feedback && (
    <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
      {feedback.message}
    </Notice>
  );

  if (!details?.summary.installed) {
    return (
      <>
        {notice}
        <Empty icon={Archive} title={t('backup.theBackupModuleIsNot')}>
          <p>{t('backup.installLinuxMonitorBackupFrom')}</p>
          <a href="#/modules" className="btn btn-primary mt-5">
            <Blocks size={15} /> {t('common.openModules')}
          </a>
        </Empty>
      </>
    );
  }

  const totalSize = details.backups.reduce((sum, backup) => sum + backup.sizeBytes, 0);
  const { lastTaskState } = details.summary;
  const lastTaskMessage = apiText(details.summary, 'lastTaskMessage');
  const timerOk = !configuredAutomaticEnabled || details.timerStatus === 'active';

  return (
    <>
      {notice}

      <div className="cells sm:grid-cols-3">
        <Figure
          label={t('backup.availableArchives')}
          value={String(details.backups.length)}
          sub={
            details.backups.length > 0
              ? t('backup.inTotal', { totalSize: formatBytes(totalSize) })
              : t('backup.noneYet')
          }
        />
        <Figure
          label={t('common.frequency')}
          value={
            !configuredAutomaticEnabled
              ? t('backup.manual')
              : details.config.schedule === 'weekly'
                ? t('common.weekly')
                : t('common.daily')
          }
          sub={
            !configuredAutomaticEnabled
              ? t('backup.automaticBackupsAreOff')
              : details.config.schedule === 'weekly'
                ? t('backup.mondaysAt0200')
                : t('backup.everyNightAt0200')
          }
        />
        <Figure
          label={t('common.systemdTimer')}
          value={
            !configuredAutomaticEnabled
              ? t('common.disabled')
              : details.timerStatus === 'active'
                ? t('common.active')
                : details.timerStatus
          }
          tone={timerOk ? 'ok' : 'warn'}
          sub={timerOk ? undefined : t('backup.automaticBackupsWillNotRun')}
        />
      </div>

      <Band
        title={t('backup.archives')}
        hint={t('backup.aRestoreReplacesTheServers')}
        flush
        className="pb-0"
        actions={
          <>
            <Button
              variant="primary"
              icon={Archive}
              loading={busy && details.summary.busyAction === 'backup'}
              disabled={busy}
              onClick={() => void handleBackup()}
            >
              {t('backup.startABackup')}
            </Button>
            <IconButton icon={RefreshCw} label={t('common.refresh')} onClick={() => void refresh()} />
          </>
        }
      >
        {busy ? (
          <p className="gutter flex items-center gap-2.5 pb-5 font-medium" role="status">
            <Loader2 size={15} className="shrink-0 animate-spin" />
            {lastTaskMessage}
          </p>
        ) : lastTaskState === 'failed' ? (
          <div className="gutter pb-5">
            <Notice tone="crit">{lastTaskMessage}</Notice>
          </div>
        ) : (
          lastTaskState === 'succeeded' && (
            <p className="gutter flex items-center gap-2 pb-5 text-sm text-fg-2">
              <CheckCircle2 size={15} className="shrink-0 text-ok" />
              {lastTaskMessage}
            </p>
          )
        )}

        {details.backups.length === 0 ? (
          <p className="border-t border-line px-6 py-12 text-center text-fg-2">{t('backup.noArchivesStartABackup')}</p>
        ) : (
          <ul>
            {details.backups.map((backup) => (
              <li
                key={backup.id}
                className="gutter flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line py-3 transition-colors hover:bg-fg/[0.035]"
              >
                <div className="min-w-0">
                  <p className="break-all font-mono text-sm font-medium">{backup.id}</p>
                  <p className="mt-0.5 text-sm text-fg-2">
                    {new Date(backup.createdAt).toLocaleString(locale())}, {formatBytes(backup.sizeBytes)}
                  </p>
                </div>
                {confirmRestore === backup.id ? (
                  <Confirm
                    danger
                    question={t('backup.replaceTheCurrentFiles')}
                    confirmLabel={t('backup.restore')}
                    onConfirm={() => void handleRestore(backup.id)}
                    onCancel={() => setConfirmRestore(null)}
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    <Button
                      small
                      variant="ghost"
                      icon={Download}
                      loading={exportingBackupId === backup.id}
                      disabled={busy || exportingBackupId !== null}
                      onClick={() => void handleExport(backup.id)}
                    >
                      {t('backup.export')}
                    </Button>
                    <Button small icon={RotateCcw} disabled={busy} onClick={() => setConfirmRestore(backup.id)}>
                      {t('backup.restore')}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Band>

      <div className="cells xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Band title={t('backup.scheduleAndRetention')}>
          <SettingRow title={t('backup.automaticBackups')} hint={t('backup.at0200UsingA')}>
            <Switch
              checked={automaticEnabled}
              onChange={setAutomaticEnabled}
              label={t('backup.turnOnAutomaticBackups')}
              disabled={busy}
            />
          </SettingRow>
          <div className="grid gap-x-6 gap-y-5 border-t border-line pt-5 sm:grid-cols-2">
            <Field label={t('common.frequency')}>
              <Select
                value={schedule}
                onChange={(event) => setSchedule(event.target.value as 'daily' | 'weekly')}
                disabled={busy}
              >
                <option value="daily">{t('backup.everyDayAt0200')}</option>
                <option value="weekly">{t('backup.everyMondayAt0200')}</option>
              </Select>
            </Field>
            <Field label={t('backup.archivesToKeep1To')}>
              <input
                className="input"
                type="number"
                min={1}
                max={365}
                value={retention}
                onChange={(event) => setRetention(Number(event.target.value))}
                disabled={busy}
              />
            </Field>
            <Field
              className="sm:col-span-2"
              label={t('backup.pathsToBackUp')}
              hint={t('backup.oneAbsolutePathPerLine')}
            >
              <textarea
                className="input min-h-24 font-mono text-sm"
                value={sourcesText}
                onChange={(event) => setSourcesText(event.target.value)}
                disabled={busy}
                placeholder="/etc&#10;/home"
              />
            </Field>
            <Field className="sm:col-span-2" label={t('backup.archiveFolder')}>
              <input
                className="input font-mono text-sm"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                disabled={busy}
              />
            </Field>
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <SettingRow title={t('common.discordAlerts')} hint={t('backup.sendsAnEmbedAfterA')}>
              <Switch
                checked={notifyDiscord}
                onChange={setNotifyDiscord}
                label={t('backup.turnOnDiscordAlertsFor')}
                disabled={busy}
              />
            </SettingRow>
            {notifyDiscord && (
              <Field
                className="mt-3"
                label={t('common.specificDiscordWebhookOptional')}
                hint={t('common.leaveEmptyToUseThe')}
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
            )}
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
        </Band>

        <Band title={t('backup.goodToKnow')}>
          <dl className="space-y-4">
            {getGoodToKnow().map((item) => (
              <div key={item.title}>
                <dt className="font-medium">{item.title}</dt>
                <dd className="mt-0.5 max-w-[60ch] text-sm text-fg-2">{item.text}</dd>
              </div>
            ))}
          </dl>
        </Band>
      </div>
    </>
  );
}
