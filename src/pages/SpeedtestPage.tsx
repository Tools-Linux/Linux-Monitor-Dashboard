import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Blocks, Gauge, Play, RefreshCw, Save } from 'lucide-react';
import { InteractiveChart } from '../components/Charts';
import {
  getSpeedtestDetails,
  runSpeedtestNow,
  updateSpeedtestConfig,
  type SpeedtestDetails,
} from '../lib/apiService';
import { locale, useT } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { hue } from '../lib/palette';
import type { Route } from '../lib/router';
import {
  Band,
  Button,
  Empty,
  Field,
  Figure,
  IconButton,
  Loading,
  Notice,
  Section,
  Select,
  SettingRow,
  Switch,
} from '../components/ui';

interface SpeedtestPageProps {
  navigate: (r: Route) => void;
}

export function SpeedtestPage({ navigate }: SpeedtestPageProps) {
  const t = useT();
  const { activeNodeId } = useMonitor();
  const [data, setData] = useState<SpeedtestDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingCfg, setSavingCfg] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [intervalHours, setIntervalHours] = useState(24);
  const [notifyDiscord, setNotifyDiscord] = useState(false);
  const [notifyOnlyIfSlow, setNotifyOnlyIfSlow] = useState(false);
  const [minDownloadMbps, setMinDownloadMbps] = useState(50);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState('');
  const [cfgSynced, setCfgSynced] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      const res = await getSpeedtestDetails(force);
      setData(res);
      if (!cfgSynced) {
        setScheduleEnabled(Boolean(res.config.scheduleEnabled));
        setIntervalHours(res.config.intervalHours || 24);
        setNotifyDiscord(Boolean(res.config.notifyDiscord));
        setNotifyOnlyIfSlow(Boolean(res.config.notifyOnlyIfSlow));
        setMinDownloadMbps(res.config.minDownloadMbps || 50);
        setDiscordWebhookUrl(res.config.discordWebhookUrl ?? '');
        setCfgSynced(true);
      }
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : t('speedtest.errorWhileLoadingSpeedtest'),
      });
    } finally {
      setLoading(false);
    }
  }, [t, cfgSynced]);

  useEffect(() => {
    setLoading(true);
    setCfgSynced(false);
    void load(false);
  }, [activeNodeId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!data?.testRunning) return;
    const id = window.setInterval(() => void load(false), 2500);
    return () => window.clearInterval(id);
  }, [data?.testRunning, load]);

  async function handleRun() {
    setFeedback(null);
    const res = await runSpeedtestNow();
    setFeedback({ ok: res.ok, text: res.message });
    await load(false);
  }

  async function handleSaveConfig() {
    setSavingCfg(true);
    setFeedback(null);
    try {
      const res = await updateSpeedtestConfig({
        scheduleEnabled,
        intervalHours,
        notifyDiscord,
        notifyOnlyIfSlow,
        minDownloadMbps: Number(minDownloadMbps) || 50,
        discordWebhookUrl: discordWebhookUrl.trim(),
      });
      setFeedback({ ok: res.ok, text: res.message });
      await load(false);
    } finally {
      setSavingCfg(false);
    }
  }

  const chartData = useMemo(() => {
    const hist = (data?.history ?? []).slice(-30);
    const maxVal = Math.max(10, ...hist.flatMap((h) => [h.downloadMbps, h.uploadMbps])) * 1.15;
    return {
      labels: hist.map((h) =>
        new Date(h.timestamp).toLocaleString(locale(), {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      ),
      series: [
        { id: 'dl', label: t('speedtest.download'), color: hue('net'), values: hist.map((h) => h.downloadMbps) },
        { id: 'ul', label: t('speedtest.upload'), color: hue('alt'), values: hist.map((h) => h.uploadMbps) },
      ],
      max: Number(maxVal.toFixed(1)),
    };
  }, [t, data?.history]);

  if (loading && !data) return <Loading>{t('speedtest.loadingSpeedReadings')}</Loading>;

  if (data && !data.summary.installed) {
    return (
      <Empty icon={Gauge} title={t('speedtest.theSpeedtestModuleIsNot')}>
        <p>{t('speedtest.installLinuxMonitorSpeedtestFrom')}</p>
        <Button variant="primary" icon={Blocks} className="mt-5" onClick={() => navigate('modules')}>
          {t('common.openModules')}
        </Button>
      </Empty>
    );
  }

  const latest = data?.latest;
  const history = data?.history ?? [];

  return (
    <>
      <Band
        title={data?.testRunning ? t('speedtest.testInProgressAbout12') : t('speedtest.lastTest')}
        hint={
          latest
            ? t('speedtest.measuredWithTheCloudflareNetwork', {
                timestamp: new Date(latest.timestamp).toLocaleString(locale()),
                trigger: latest.trigger === 'scheduled' ? t('speedtest.scheduledLower') : t('speedtest.startedManually'),
              })
            : t('speedtest.noReadingsYetTheTest')
        }
        actions={
          <>
            <Button
              variant="primary"
              icon={Play}
              loading={Boolean(data?.testRunning)}
              onClick={() => void handleRun()}
            >
              {data?.testRunning ? t('speedtest.testInProgress') : t('speedtest.runATest')}
            </Button>
            <IconButton icon={RefreshCw} label={t('common.refresh')} onClick={() => void load(true)} />
          </>
        }
      />

      {feedback && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      {data?.lastError && (
        <Notice band tone="crit" title={t('speedtest.theLastTestFailed')}>
          {data.lastError}
        </Notice>
      )}

      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          large
          label={
            <span className="inline-flex items-center gap-1.5">
              <ArrowDown size={14} className="text-fg-3" />{' '}{t('speedtest.download')}
            </span>
          }
          value={latest ? `${latest.downloadMbps.toFixed(1)} Mbps` : '—'}
          sub={t('speedtest.averageMbps', { avg: data?.avgDownloadMbps.toFixed(1) ?? 0 })}
        />
        <Figure
          large
          label={
            <span className="inline-flex items-center gap-1.5">
              <ArrowUp size={14} className="text-fg-3" />{' '}{t('speedtest.upload')}
            </span>
          }
          value={latest ? `${latest.uploadMbps.toFixed(1)} Mbps` : '—'}
          sub={t('speedtest.averageMbps', { avg: data?.avgUploadMbps.toFixed(1) ?? 0 })}
        />
        <Figure
          large
          label="Ping"
          value={latest ? `${latest.pingMs.toFixed(1)} ms` : '—'}
          sub={t('speedtest.averageMs', { avgPingMs: data?.avgPingMs.toFixed(1) ?? 0 })}
        />
        <Figure
          large
          label="Jitter"
          value={latest ? `${latest.jitterMs.toFixed(1)} ms` : '—'}
          sub={t('speedtest.readingsRecorded', { history: history.length })}
        />
      </div>

      <Band
        title={t('speedtest.speedOverTime')}
        hint={t('speedtest.last30Readings')}
        flush
        className="pb-2"
      >
        <InteractiveChart
          bleed
          labels={chartData.labels}
          series={chartData.series}
          max={chartData.max}
          unit=" Mbps"
          height={240}
          emptyText={t('speedtest.runAFirstTestTo')}
        />
      </Band>

      <Section
        title={t('speedtest.scheduleDiscordAlerts')}
        hint={t('speedtest.regularTestsShowWhetherThe')}
      >
        <SettingRow title={t('speedtest.automaticTests')} hint={t('speedtest.runsASpeedTestAt')}>
          <Select
            className="w-56"
            aria-label={t('speedtest.intervalBetweenTwoTests')}
            disabled={savingCfg}
            value={intervalHours}
            onChange={(e) => setIntervalHours(Number(e.target.value))}
          >
            <option value={6}>{t('speedtest.every6Hours')}</option>
            <option value={12}>{t('speedtest.every12Hours')}</option>
            <option value={24}>{t('speedtest.onceADay')}</option>
          </Select>
          <Switch
            checked={scheduleEnabled}
            onChange={setScheduleEnabled}
            label={t('speedtest.turnOnAutomaticTests')}
            disabled={savingCfg}
          />
        </SettingRow>

        <SettingRow
          title={t('common.discordAlerts')}
          hint={t('speedtest.sendsTheResultsDownloadUpload')}
        >
          <Switch
            checked={notifyDiscord}
            onChange={setNotifyDiscord}
            label={t('speedtest.turnOnSpeedtestDiscordAlerts')}
            disabled={savingCfg}
          />
        </SettingRow>

        {notifyDiscord && (
          <>
            <SettingRow
              title={t('speedtest.onlyIfTheSpeedDrops')}
              hint={t('speedtest.sendsTheDiscordEmbedOnly')}
            >
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100000}
                  aria-label={t('speedtest.minimumThresholdInMbps')}
                  disabled={savingCfg}
                  value={minDownloadMbps}
                  onChange={(e) => setMinDownloadMbps(Number(e.target.value))}
                  className="input w-24 font-mono text-sm"
                />
                <span className="font-mono text-xs text-fg-2">Mbps</span>
              </div>
              <Switch
                checked={notifyOnlyIfSlow}
                onChange={setNotifyOnlyIfSlow}
                label={t('speedtest.notifyOnlyIfTheDownload')}
                disabled={savingCfg}
              />
            </SettingRow>

            <div className="border-t border-line pt-4">
              <Field
                label={t('common.specificDiscordWebhookOptional')}
                hint={t('common.leaveEmptyToUseThe')}
              >
                <input
                  type="url"
                  className="input font-mono text-sm"
                  disabled={savingCfg}
                  value={discordWebhookUrl}
                  onChange={(e) => setDiscordWebhookUrl(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/..."
                />
              </Field>
            </div>
          </>
        )}

        <Button
          variant="primary"
          className="mt-6"
          icon={Save}
          loading={savingCfg}
          disabled={savingCfg}
          onClick={() => void handleSaveConfig()}
        >
          {t('speedtest.saveTheConfiguration')}
        </Button>
      </Section>

      {history.length > 0 && (
        <Band title={t('common.history')} hint={t('speedtest.last15Readings')} flush className="pb-0">
          <div className="tbl-fit">
            <table className="tbl tbl-stack">
              <thead>
                <tr>
                  <th>{t('common.date')}</th>
                  <th className="num">{t('speedtest.download')}</th>
                  <th className="num">{t('speedtest.upload')}</th>
                  <th className="num">Ping</th>
                  <th className="num">Jitter</th>
                  <th className="num">{t('speedtest.startedBy')}</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().slice(0, 15).map((h) => (
                  <tr key={h.timestamp}>
                    <td className="cell-main whitespace-nowrap text-fg-2">
                      {new Date(h.timestamp).toLocaleString(locale())}
                    </td>
                    <td className="num font-semibold">
                      <span className="hidden font-normal text-fg-2 narrow:inline">{t('speedtest.download')}{' '}</span>
                      {h.downloadMbps.toFixed(1)} Mbps
                    </td>
                    <td className="num font-semibold">
                      <span className="hidden font-normal text-fg-2 narrow:inline">{t('speedtest.upload')}{' '}</span>
                      {h.uploadMbps.toFixed(1)} Mbps
                    </td>
                    <td className="num text-fg-2">
                      <span className="hidden font-normal text-fg-2 narrow:inline">Ping </span>
                      {h.pingMs.toFixed(1)} ms
                    </td>
                    <td className="num text-fg-2">
                      <span className="hidden font-normal text-fg-2 narrow:inline">Jitter </span>
                      {h.jitterMs.toFixed(1)} ms
                    </td>
                    <td className="cell-end num text-fg-2">{h.trigger === 'scheduled' ? t('speedtest.scheduled') : t('speedtest.manualTrigger')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Band>
      )}
    </>
  );
}
