import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Blocks, Gauge, Play, RefreshCw, Save } from 'lucide-react';
import { InteractiveChart } from '../components/Charts';
import {
  getSpeedtestDetails,
  runSpeedtestNow,
  updateSpeedtestConfig,
  type SpeedtestDetails,
} from '../lib/apiService';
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
        text: err instanceof Error ? err.message : 'Erreur lors du chargement de Speedtest.',
      });
    } finally {
      setLoading(false);
    }
  }, [cfgSynced]);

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
        new Date(h.timestamp).toLocaleString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      ),
      series: [
        { id: 'dl', label: 'Download', color: hue('net'), values: hist.map((h) => h.downloadMbps) },
        { id: 'ul', label: 'Upload', color: hue('alt'), values: hist.map((h) => h.uploadMbps) },
      ],
      max: Number(maxVal.toFixed(1)),
    };
  }, [data?.history]);

  if (loading && !data) return <Loading>Chargement des mesures de débit…</Loading>;

  if (data && !data.summary.installed) {
    return (
      <Empty icon={Gauge} title="Le module Speedtest n'est pas installé">
        <p>Installez Linux-Monitor Speedtest depuis le catalogue pour mesurer votre bande passante.</p>
        <Button variant="primary" icon={Blocks} className="mt-5" onClick={() => navigate('modules')}>
          Ouvrir les modules
        </Button>
      </Empty>
    );
  }

  const latest = data?.latest;
  const history = data?.history ?? [];

  return (
    <>
      <Band
        title={data?.testRunning ? 'Test en cours, environ 12 secondes…' : 'Dernier test'}
        hint={
          latest
            ? `${new Date(latest.timestamp).toLocaleString('fr-FR')}, ${
                latest.trigger === 'scheduled' ? 'planifié' : 'lancé à la main'
              }. Mesure faite avec le réseau de Cloudflare.`
            : 'Aucune mesure pour le moment. Le test utilise le réseau de Cloudflare.'
        }
        actions={
          <>
            <Button
              variant="primary"
              icon={Play}
              loading={Boolean(data?.testRunning)}
              onClick={() => void handleRun()}
            >
              {data?.testRunning ? 'Test en cours…' : 'Lancer un test'}
            </Button>
            <IconButton icon={RefreshCw} label="Actualiser" onClick={() => void load(true)} />
          </>
        }
      />

      {feedback && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      {data?.lastError && (
        <Notice band tone="crit" title="Le dernier test a échoué">
          {data.lastError}
        </Notice>
      )}

      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          large
          label={
            <span className="inline-flex items-center gap-1.5">
              <ArrowDown size={14} className="text-fg-3" /> Download
            </span>
          }
          value={latest ? `${latest.downloadMbps.toFixed(1)} Mbps` : '—'}
          sub={`Moyenne ${data?.avgDownloadMbps.toFixed(1) ?? 0} Mbps`}
        />
        <Figure
          large
          label={
            <span className="inline-flex items-center gap-1.5">
              <ArrowUp size={14} className="text-fg-3" /> Upload
            </span>
          }
          value={latest ? `${latest.uploadMbps.toFixed(1)} Mbps` : '—'}
          sub={`Moyenne ${data?.avgUploadMbps.toFixed(1) ?? 0} Mbps`}
        />
        <Figure
          large
          label="Ping"
          value={latest ? `${latest.pingMs.toFixed(1)} ms` : '—'}
          sub={`Moyenne ${data?.avgPingMs.toFixed(1) ?? 0} ms`}
        />
        <Figure
          large
          label="Jitter"
          value={latest ? `${latest.jitterMs.toFixed(1)} ms` : '—'}
          sub={`${history.length} mesures enregistrées`}
        />
      </div>

      <Band
        title="Évolution du débit"
        hint="30 dernières mesures"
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
          emptyText="Lancez un premier test pour afficher la courbe."
        />
      </Band>

      <Section
        title="Planification & Alertes Discord"
        hint="Un test régulier montre si le débit fourni par votre hébergeur reste stable et vous alerte en cas de chute."
      >
        <SettingRow title="Tests automatiques" hint="Lance un test de débit à intervalle régulier.">
          <Select
            className="w-56"
            aria-label="Intervalle entre deux tests"
            disabled={savingCfg}
            value={intervalHours}
            onChange={(e) => setIntervalHours(Number(e.target.value))}
          >
            <option value={6}>Toutes les 6 heures</option>
            <option value={12}>Toutes les 12 heures</option>
            <option value={24}>Une fois par jour</option>
          </Select>
          <Switch
            checked={scheduleEnabled}
            onChange={setScheduleEnabled}
            label="Activer les tests automatiques"
            disabled={savingCfg}
          />
        </SettingRow>

        <SettingRow
          title="Alertes Discord"
          hint="Envoie les résultats (Download, Upload, Ping, Jitter) ou les erreurs sur Discord."
        >
          <Switch
            checked={notifyDiscord}
            onChange={setNotifyDiscord}
            label="Activer les alertes Discord Speedtest"
            disabled={savingCfg}
          />
        </SettingRow>

        {notifyDiscord && (
          <>
            <SettingRow
              title="Uniquement si le débit chute"
              hint="N'envoie l'embed Discord que si le Download passe sous le seuil défini."
            >
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100000}
                  aria-label="Seuil minimum en Mbps"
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
                label="Notifier uniquement si le débit Download passe sous le seuil"
                disabled={savingCfg}
              />
            </SettingRow>

            <div className="border-t border-line pt-4">
              <Field
                label="Webhook Discord spécifique (optionnel)"
                hint="Laissez vide pour utiliser le webhook global configuré dans les Paramètres."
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
          Enregistrer la configuration
        </Button>
      </Section>

      {history.length > 0 && (
        <Band title="Historique" hint="15 dernières mesures" flush className="pb-0">
          <div className="tbl-fit">
            <table className="tbl tbl-stack">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="num">Download</th>
                  <th className="num">Upload</th>
                  <th className="num">Ping</th>
                  <th className="num">Jitter</th>
                  <th className="num">Lancement</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().slice(0, 15).map((h) => (
                  <tr key={h.timestamp}>
                    <td className="cell-main whitespace-nowrap text-fg-2">
                      {new Date(h.timestamp).toLocaleString('fr-FR')}
                    </td>
                    <td className="num font-semibold">
                      <span className="hidden font-normal text-fg-2 narrow:inline">Download </span>
                      {h.downloadMbps.toFixed(1)} Mbps
                    </td>
                    <td className="num font-semibold">
                      <span className="hidden font-normal text-fg-2 narrow:inline">Upload </span>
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
                    <td className="cell-end num text-fg-2">{h.trigger === 'scheduled' ? 'Planifié' : 'Manuel'}</td>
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
