import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  HardDrive,
  Loader2,
  Lock,
  Network,
  Package,
  Power,
  RefreshCw,
  Server,
  Shield,
  ShieldAlert,
  Thermometer,
  Zap,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import {
  getDiskPrediction,
  getMetricsHistory,
  getPowerStatus,
  getSystemUpdates,
  getSystemUpdatesStatus,
  triggerSystemUpgrade,
  type DiskPrediction,
  type MetricHistoryResponse,
  type PowerStatusSnapshot,
  type SystemUpdatesSnapshot,
} from '../lib/apiService';
import { fmtBytes, fmtMbps, pct, usageTone } from '../lib/format';
import { InteractiveChart, Ring } from '../components/Charts';
import { ServerNoteCard } from '../components/ServerNoteCard';
import { StatTile } from '../components/StatTile';
import type { Route } from '../lib/router';

const diskHealthMeta: Record<string, { cls: string; text: string }> = {
  ok: { cls: 'bg-brand-500/10 text-brand-300 ring-brand-500/30', text: 'Sain' },
  warn: { cls: 'bg-warn-500/10 text-warn-300 ring-warn-500/30', text: 'Attention' },
  critical: { cls: 'bg-err-500/10 text-err-300 ring-err-500/30', text: 'Critique' },
};

type HistoryRange = 'live' | '1h' | '24h' | '7d' | '30d';
type HistoryMetric = 'cpumem' | 'disk' | 'network';

function formatHistoryTick(iso: string, range: HistoryRange): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (range === '7d' || range === '30d') {
    return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function DashboardPage({ navigate }: { navigate?: (r: Route) => void }) {
  const {
    cpu,
    memory,
    disk,
    info,
    network,
    services,
    sshMonitor,
    cpuHistory,
    memHistory,
    netRxHistory,
    netTxHistory,
    totalRxMbps,
    totalTxMbps,
    status,
  } = useMonitor();

  // Persistent SQLite history state
  const [range, setRange] = useState<HistoryRange>('live');
  const [metricView, setMetricView] = useState<HistoryMetric>('cpumem');
  const [historyData, setHistoryData] = useState<MetricHistoryResponse | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Linux apt updates state
  const [updates, setUpdates] = useState<SystemUpdatesSnapshot | null>(null);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [showPackages, setShowPackages] = useState(false);
  const [confirmUpgrade, setConfirmUpgrade] = useState(false);
  const [upgradeFeedback, setUpgradeFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Power / reboot-required & predictive disk alert
  const [powerStatus, setPowerStatus] = useState<PowerStatusSnapshot | null>(null);
  const [diskPred, setDiskPred] = useState<DiskPrediction | null>(null);

  const loadHistory = useCallback(async (r: HistoryRange) => {
    if (r === 'live') return;
    setLoadingHistory(true);
    try {
      const res = await getMetricsHistory(r);
      setHistoryData(res);
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (range === 'live') return;
    void loadHistory(range);
    const id = window.setInterval(() => void loadHistory(range), 30000);
    return () => window.clearInterval(id);
  }, [range, loadHistory]);

  const loadUpdates = useCallback(async (refresh = false) => {
    setLoadingUpdates(true);
    try {
      const snap = await getSystemUpdates(refresh);
      setUpdates(snap);
    } catch {
      // ignore
    } finally {
      setLoadingUpdates(false);
    }
  }, []);

  useEffect(() => {
    void loadUpdates(false);
    getPowerStatus()
      .then((p) => setPowerStatus(p))
      .catch(() => {});
    getDiskPrediction()
      .then((d) => setDiskPred(d))
      .catch(() => {});
  }, [loadUpdates]);

  // Poll live apt upgrade logs while busy
  useEffect(() => {
    if (!updates?.busy) return;
    const id = window.setInterval(async () => {
      try {
        const snap = await getSystemUpdatesStatus();
        setUpdates(snap);
        if (!snap.busy) {
          setUpgradeFeedback({
            ok: snap.status === 'success',
            text: snap.message || 'Opération terminée.',
          });
        }
      } catch {
        // ignore
      }
    }, 2500);
    return () => window.clearInterval(id);
  }, [updates?.busy]);

  async function handleStartUpgrade() {
    setConfirmUpgrade(false);
    setUpgradeFeedback(null);
    try {
      const res = await triggerSystemUpgrade();
      setUpgradeFeedback({ ok: res.ok, text: res.message });
      if (res.status) setUpdates(res.status);
    } catch (err) {
      setUpgradeFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors du lancement de apt upgrade.',
      });
    }
  }

  const cpuPct = cpu?.usage ?? 0;
  const cpuName = cpu?.name ?? 'Chargement…';
  const cpuCore = cpu?.core ?? 0;
  const cpuArch = cpu?.arch ?? '—';
  const cpuProcesses = cpu?.processes ?? 0;
  const cpuThreads = cpu?.threads ?? 0;
  const hostname = cpu?.host || info?.hostname || '—';
  const osname = cpu?.os || info?.os || '—';
  const kernel = cpu?.kernel || info?.kernel || '—';
  const cpuTemp = cpu?.tempCpu ?? null;
  const powerWatts = cpu?.powerWatts ?? null;
  const cpuCharge = cpu?.charge ?? [];
  const uptime = info?.time ?? '—';

  const memPct = memory?.usage ?? 0;
  const memTotal = memory?.totalGb ?? 0;
  const memUsed = memory?.usedGb ?? 0;
  const memFree = memory?.freeGb ?? 0;
  const swapPct = memory?.swapUsage ?? 0;

  const diskTotal = disk?.totalGb ?? 0;
  const diskUsed = disk?.usedGb ?? 0;
  const diskFree = disk?.freeGb ?? 0;
  const diskList = disk?.disks ?? [];

  const primaryNet = network.find((n) => n.name !== 'lo' && n.status === 'up') ?? network[0];
  const healthyDisks = diskList.filter((d) => d.health === 'ok').length;

  const svcTotal = services?.total ?? 0;
  const svcActive = services?.active ?? 0;
  const svcFailed = services?.failed ?? 0;

  // Chart data preparation (live vs SQLite)
  const chartConfig = useMemo(() => {
    if (range === 'live') {
      const len = cpuHistory.length;
      const labels = Array.from({ length: len }, (_, i) => {
        const secsAgo = (len - 1 - i) * 2;
        return secsAgo === 0 ? 'Maintenant' : `-${secsAgo}s`;
      });

      if (metricView === 'network') {
        const netLen = netRxHistory.length;
        const netLabels = Array.from({ length: netLen }, (_, i) => {
          const secsAgo = (netLen - 1 - i) * 2;
          return secsAgo === 0 ? 'Maintenant' : `-${secsAgo}s`;
        });
        return {
          labels: netLabels,
          unit: ' Mbps',
          max: undefined as number | undefined,
          series: [
            { id: 'rx', label: 'Reçu (↓)', color: '#10b981', values: netRxHistory },
            { id: 'tx', label: 'Émis (↑)', color: '#0ea5e9', values: netTxHistory },
          ],
        };
      }

      if (metricView === 'disk') {
        const diskPct = disk?.usage ?? 0;
        return {
          labels,
          unit: '%',
          max: 100,
          series: [{ id: 'disk', label: 'Disque', color: '#f59e0b', values: labels.map(() => diskPct) }],
        };
      }

      return {
        labels,
        unit: '%',
        max: 100,
        series: [
          { id: 'cpu', label: 'CPU', color: '#10b981', values: cpuHistory },
          { id: 'mem', label: 'RAM', color: '#0ea5e9', values: memHistory },
        ],
      };
    }

    const pts = historyData?.points ?? [];
    const labels = pts.map((p) => formatHistoryTick(p.timestamp, range));

    if (metricView === 'network') {
      return {
        labels,
        unit: ' Mbps',
        max: undefined as number | undefined,
        series: [
          { id: 'rx', label: 'Reçu (↓)', color: '#10b981', values: pts.map((p) => p.netRx) },
          { id: 'tx', label: 'Émis (↑)', color: '#0ea5e9', values: pts.map((p) => p.netTx) },
        ],
      };
    }

    if (metricView === 'disk') {
      return {
        labels,
        unit: '%',
        max: 100,
        series: [{ id: 'disk', label: 'Disque', color: '#f59e0b', values: pts.map((p) => p.disk) }],
      };
    }

    return {
      labels,
      unit: '%',
      max: 100,
      series: [
        { id: 'cpu', label: 'CPU', color: '#10b981', values: pts.map((p) => p.cpu) },
        { id: 'mem', label: 'RAM', color: '#0ea5e9', values: pts.map((p) => p.mem) },
      ],
    };
  }, [range, metricView, cpuHistory, memHistory, netRxHistory, netTxHistory, disk?.usage, historyData]);

  return (
    <div className="space-y-6">
      {/* Reboot Required Banner (/var/run/reboot-required) */}
      {powerStatus?.rebootRequired && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn-500/40 bg-warn-500/10 px-4 py-3 text-xs text-warn-100">
          <div className="flex items-start gap-2.5">
            <Power size={16} className="mt-0.5 shrink-0 text-warn-400" />
            <div>
              <p className="font-semibold text-white">Redémarrage du serveur requis</p>
              <p className="mt-0.5 text-warn-200/90">
                Des mises à jour système ou noyau nécessitent un redémarrage
                {powerStatus.packages.length > 0 && (
                  <>
                    {' : '}
                    <span className="font-mono text-warn-300">
                      {powerStatus.packages.slice(0, 4).join(', ')}
                      {powerStatus.packages.length > 4 ? ` (+${powerStatus.packages.length - 4})` : ''}
                    </span>
                  </>
                )}
                .
              </p>
            </div>
          </div>
          {navigate && (
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="rounded-lg bg-warn-500/20 px-3 py-1.5 font-semibold text-warn-200 transition hover:bg-warn-500/30"
            >
              Redémarrer (Sécurité)
            </button>
          )}
        </div>
      )}

      {/* Predictive Disk Saturation Early Warning (<= 14 days) */}
      {diskPred?.status === 'filling' && diskPred.daysUntilFull != null && diskPred.daysUntilFull <= 14 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-err-500/40 bg-err-500/10 px-4 py-3 text-xs text-err-200">
          <div className="flex items-center gap-2.5">
            <HardDrive size={16} className="shrink-0 text-err-400" />
            <span>
              <strong className="text-white">Alerte espace disque prédictif :</strong> {diskPred.summary}
            </span>
          </div>
          {navigate && (
            <button
              type="button"
              onClick={() => navigate('disks')}
              className="rounded-lg bg-err-500/20 px-3 py-1.5 font-semibold text-err-200 hover:bg-err-500/30"
            >
              Analyser les dossiers
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Charge CPU"
          value={`${cpuPct.toFixed(1)}%`}
          sub={`${cpuName} · ${cpuCore} cœurs`}
          icon={<Cpu size={18} />}
          accent="bg-brand-500"
        />

        <StatTile
          label="Mémoire RAM"
          value={`${memPct.toFixed(1)}%`}
          sub={`${memFree.toFixed(1)} GB libres`}
          used={memUsed}
          total={memTotal}
          icon={<Server size={18} />}
          accent="bg-accent-500"
        />

        <StatTile
          label="Stockage"
          value={fmtBytes(diskUsed)}
          sub={`${fmtBytes(diskFree)} libres`}
          used={diskUsed}
          total={diskTotal}
          icon={<HardDrive size={18} />}
          accent="bg-warn-500"
        />

        <StatTile
          label="Réseau"
          value={fmtMbps(totalRxMbps)}
          sub={
            primaryNet
              ? `↑ ${fmtMbps(totalTxMbps)} · ↓ ${primaryNet.rxTotalGB.toFixed(2)} GB (${primaryNet.name})`
              : status === 'connected'
                ? 'Aucune interface active'
                : 'WebSocket en attente…'
          }
          icon={<Network size={18} />}
          accent="bg-accent-500"
        />
      </div>

      {/* Interactive Chart with SQLite Persistent History (Live / 1h / 24h / 7j / 30j) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Historique & Activité système</h2>
              <p className="text-xs text-ink-400">
                {range === 'live'
                  ? 'Flux WebSocket temps réel · survolez ou glissez pour zoomer'
                  : `Historique persistant SQLite (${historyData?.stats.sampleCount ?? 0} relevés)`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border border-ink-700/70 bg-ink-900/70 p-0.5 text-[11px]">
                {(
                  [
                    { id: 'cpumem', label: 'CPU/RAM' },
                    { id: 'disk', label: 'Disque' },
                    { id: 'network', label: 'Réseau' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetricView(m.id)}
                    className={`rounded-md px-2 py-1 font-medium transition ${
                      metricView === m.id ? 'bg-ink-700 text-white' : 'text-ink-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex rounded-lg border border-ink-700/70 bg-ink-900/70 p-0.5 text-[11px]">
                {(
                  [
                    { id: 'live', label: 'Direct' },
                    { id: '1h', label: '1h' },
                    { id: '24h', label: '24h' },
                    { id: '7d', label: '7j' },
                    { id: '30d', label: '30j' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRange(r.id)}
                    className={`rounded-md px-2 py-1 font-mono font-medium transition ${
                      range === r.id ? 'bg-brand-500 text-ink-950' : 'text-ink-400 hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingHistory && range !== 'live' ? (
            <div className="flex h-[184px] items-center justify-center gap-2 text-xs text-ink-400">
              <Loader2 size={15} className="animate-spin text-brand-300" /> Chargement de l&apos;historique SQLite…
            </div>
          ) : (
            <InteractiveChart
              key={`${range}-${metricView}`}
              labels={chartConfig.labels}
              series={chartConfig.series}
              max={chartConfig.max}
              unit={chartConfig.unit}
              height={184}
              emptyText="L'historique SQLite enregistre un relevé toutes les 60s. Patientez quelques instants…"
            />
          )}

          {range !== 'live' && historyData && historyData.stats.sampleCount > 0 && (
            <div className="grid grid-cols-2 gap-2 border-t border-ink-800 pt-3 sm:grid-cols-4">
              <MiniStat label="Moy. CPU" value={`${historyData.stats.avgCpu.toFixed(1)}%`} tone="text-brand-300" />
              <MiniStat label="Pic CPU" value={`${historyData.stats.maxCpu.toFixed(1)}%`} tone="text-warn-300" />
              <MiniStat label="Moy. RAM" value={`${historyData.stats.avgMem.toFixed(1)}%`} tone="text-accent-400" />
              <MiniStat label="Pic RAM" value={`${historyData.stats.maxMem.toFixed(1)}%`} tone="text-warn-300" />
            </div>
          )}
        </div>

        <div className="card card-pad">
          <h2 className="text-sm font-semibold text-white">Synthèse système</h2>
          <div className="mt-4 flex flex-col items-center gap-4">
            <Ring value={cpuPct} color="#10b981" sublabel="CPU" />
            <div className="grid w-full grid-cols-2 gap-3">
              <Ring value={memPct} size={92} stroke={8} color="#0ea5e9" sublabel="RAM" />
              <Ring value={swapPct} size={92} stroke={8} color="#f59e0b" sublabel="SWAP" />
            </div>
          </div>
        </div>
      </div>

      {/* Linux System Updates (apt) Card */}
      {updates?.supported && (
        <div className="card card-pad space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`grid h-10 w-10 place-items-center rounded-xl ring-1 ring-inset ${
                  updates.securityCount > 0
                    ? 'bg-err-500/10 text-err-300 ring-err-500/30'
                    : updates.totalCount > 0
                      ? 'bg-warn-500/10 text-warn-300 ring-warn-500/30'
                      : 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                }`}
              >
                {updates.securityCount > 0 ? <ShieldAlert size={18} /> : <Package size={18} />}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">Mises à jour système Linux (apt)</h2>
                  {updates.totalCount === 0 ? (
                    <span className="chip bg-brand-500/10 py-0.5 text-[10px] text-brand-300 ring-1 ring-inset ring-brand-500/30">
                      <CheckCircle2 size={11} /> Système à jour
                    </span>
                  ) : (
                    <>
                      <span className="chip bg-warn-500/15 py-0.5 text-[10px] text-warn-300 ring-1 ring-inset ring-warn-500/30">
                        {updates.totalCount} paquet(s) en attente
                      </span>
                      {updates.securityCount > 0 && (
                        <span className="chip bg-err-500/15 py-0.5 text-[10px] text-err-300 ring-1 ring-inset ring-err-500/30">
                          {updates.securityCount} correctif(s) de sécurité
                        </span>
                      )}
                    </>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink-400">
                  {updates.checkedAt
                    ? `Dernière vérification : ${new Date(updates.checkedAt).toLocaleString('fr-FR')}`
                    : 'Vérification des paquets Debian / Ubuntu'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadUpdates(true)}
                disabled={loadingUpdates || updates.busy}
                className="btn btn-ghost border border-ink-700 py-1.5 text-xs disabled:opacity-40"
              >
                <RefreshCw size={13} className={loadingUpdates ? 'animate-spin text-brand-300' : ''} />
                Vérifier
              </button>

              {updates.totalCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPackages((v) => !v)}
                  className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
                >
                  {showPackages ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  Paquets ({updates.totalCount})
                </button>
              )}

              {updates.totalCount > 0 && !confirmUpgrade && (
                <button
                  type="button"
                  onClick={() => setConfirmUpgrade(true)}
                  disabled={updates.busy || !updates.upgradeAllowed}
                  title={
                    updates.upgradeAllowed
                      ? 'Lancer apt-get upgrade en mode non-interactif'
                      : 'Définissez d’abord un mot de passe dans Paramètres pour autoriser apt upgrade'
                  }
                  className="btn btn-primary py-1.5 text-xs disabled:opacity-40"
                >
                  {updates.busy ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : updates.upgradeAllowed ? (
                    <Download size={13} />
                  ) : (
                    <Lock size={13} />
                  )}
                  {updates.busy ? 'Mise à jour en cours…' : 'Lancer apt upgrade'}
                </button>
              )}

              {confirmUpgrade && (
                <div className="flex items-center gap-1.5 rounded-lg border border-warn-500/40 bg-warn-500/10 px-2.5 py-1">
                  <span className="text-[11px] text-warn-200">Confirmer apt upgrade ?</span>
                  <button
                    type="button"
                    onClick={() => void handleStartUpgrade()}
                    className="rounded-md bg-brand-500 px-2 py-0.5 text-[11px] font-semibold text-ink-950"
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmUpgrade(false)}
                    className="rounded-md bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300"
                  >
                    Annuler
                  </button>
                </div>
              )}
            </div>
          </div>

          {!updates.upgradeAllowed && updates.totalCount > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-warn-500/30 bg-warn-500/10 px-3 py-2 text-xs text-warn-200">
              <Lock size={13} className="shrink-0 text-warn-400" />
              <span>
                Sécurité : définissez un mot de passe dans <strong>Paramètres</strong> pour déverrouiller le bouton{' '}
                <code className="font-mono">apt upgrade</code>.
              </span>
            </div>
          )}

          {upgradeFeedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                upgradeFeedback.ok
                  ? 'border-brand-500/30 bg-brand-500/10 text-brand-200'
                  : 'border-err-500/30 bg-err-500/10 text-err-300'
              }`}
            >
              {upgradeFeedback.text}
            </div>
          )}

          {showPackages && updates.packages.length > 0 && (
            <div className="max-h-56 overflow-auto rounded-xl border border-ink-700/60 bg-ink-950/60">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-ink-800 bg-ink-900/80 text-left text-[10px] uppercase text-ink-400">
                    <th className="px-3 py-2">Paquet</th>
                    <th className="px-3 py-2">Version actuelle</th>
                    <th className="px-3 py-2">Nouvelle version</th>
                    <th className="px-3 py-2 text-right">Type</th>
                  </tr>
                </thead>
                <tbody>
                  {updates.packages.map((pkg) => (
                    <tr key={pkg.name} className="border-b border-ink-800/50">
                      <td className="px-3 py-1.5 font-mono text-ink-100">{pkg.name}</td>
                      <td className="px-3 py-1.5 font-mono text-ink-400">{pkg.currentVersion}</td>
                      <td className="px-3 py-1.5 font-mono text-brand-300">{pkg.newVersion}</td>
                      <td className="px-3 py-1.5 text-right">
                        {pkg.isSecurity ? (
                          <span className="rounded bg-err-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-err-300">
                            Sécurité
                          </span>
                        ) : (
                          <span className="rounded bg-ink-800 px-1.5 py-0.5 text-[10px] text-ink-400">Standard</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {updates.log && (updates.busy || updates.status === 'success' || updates.status === 'failed') && (
            <pre className="max-h-44 overflow-auto rounded-xl border border-ink-800 bg-ink-950/90 p-3 font-mono text-[11px] text-ink-300">
              {updates.log}
            </pre>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <h2 className="text-sm font-semibold text-white">Informations système</h2>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            <Info label="Hôte" value={hostname} />
            <Info label="OS" value={osname} />
            <Info label="Noyau" value={kernel} mono />
            <Info label="Architecture" value={cpuArch} mono />
            <Info label="Uptime" value={uptime} mono />
            <Info label="Processus" value={`${cpuProcesses} (${cpuThreads} threads)`} />
            <Info label="CPU" value={cpuName} span={2} />
            <Info label="Cœurs logiques" value={String(cpuCore)} mono />
          </div>
        </div>

        <div className="card card-pad">
          <h2 className="text-sm font-semibold text-white">Capteurs & État</h2>
          <div className="mt-4 space-y-3">
            <Sensor
              icon={<Thermometer size={16} />}
              label="Temp. CPU"
              value={cpuTemp == null ? 'N/A' : `${cpuTemp.toFixed(1)}°C`}
              tone={
                cpuTemp == null
                  ? 'text-ink-400'
                  : cpuTemp > 75
                    ? 'text-err-400'
                    : cpuTemp > 65
                      ? 'text-warn-400'
                      : 'text-brand-300'
              }
            />
            <Sensor
              icon={<Zap size={16} />}
              label="Consommation"
              value={powerWatts == null ? 'N/A' : `${powerWatts.toFixed(1)} W`}
              tone={powerWatts == null ? 'text-ink-400' : 'text-warn-400'}
            />
            <Sensor
              icon={<Power size={16} />}
              label="Disques sains"
              value={`${healthyDisks}/${diskList.length}`}
              tone={healthyDisks === diskList.length ? 'text-brand-300' : 'text-warn-400'}
            />
            <Sensor
              icon={<Activity size={16} />}
              label="Services actifs"
              value={`${svcActive}/${svcTotal}`}
              tone={svcFailed > 0 ? 'text-err-400' : 'text-brand-300'}
            />
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Charge par cœur</h2>
          <span className="text-xs text-ink-400">{cpuCore} cœurs logiques</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {cpuCharge.map((c) => {
            const val = Number(c.usage ?? 0);
            const tone = usageTone(val);
            return (
              <div key={c.core} className="rounded-xl border border-ink-700/70 bg-ink-850/60 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-ink-400">{c.core.toUpperCase()}</span>
                  <span className="font-mono text-ink-100">{val.toFixed(0)}%</span>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                  <div
                    className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
                    style={{ width: `${Math.min(val, 100)}%` }}
                  />
                </div>

                <div className="mt-2 font-mono text-[10px] text-ink-400">
                  {c.freqGHz != null ? `${c.freqGHz.toFixed(2)} GHz` : 'Cœur actif'}
                </div>
              </div>
            );
          })}
          {cpuCharge.length === 0 && (
            <p className="col-span-full py-4 text-center text-xs text-ink-400">
              En attente des métriques CPU…
            </p>
          )}
        </div>
      </div>

      {/* Installed Modules Summary Card (SSH Monitor) */}
      {sshMonitor?.summary.installed && (
        <div className="card card-pad">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/30">
                <Shield size={18} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">Module : SSH Monitor</h2>
                  <span
                    className={`chip py-0.5 text-[10px] ring-1 ring-inset ${
                      sshMonitor.summary.running
                        ? 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                        : 'bg-ink-700/60 text-ink-300 ring-ink-600'
                    }`}
                  >
                    <span
                      className={`dot ${
                        sshMonitor.summary.running ? 'bg-brand-500' : 'bg-ink-400'
                      }`}
                    />
                    {sshMonitor.summary.running ? 'Actif' : 'Arrêté'}
                  </span>
                  {sshMonitor.summary.installedVersion && (
                    <span className="font-mono text-[11px] text-ink-400">
                      {sshMonitor.summary.installedVersion}
                    </span>
                  )}
                  {sshMonitor.summary.updateAvailable && (
                    <span className="chip bg-warn-500/15 py-0.5 text-[10px] text-warn-300 ring-1 ring-inset ring-warn-500/30">
                      <ArrowUpCircle size={11} /> MAJ {sshMonitor.summary.latestVersion}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink-400">
                  Surveillance temps réel des connexions SSH & alertes Discord
                </p>
              </div>
            </div>

            {navigate && (
              <button
                onClick={() => navigate('ssh-monitor')}
                className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
              >
                Ouvrir SSH Monitor
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-ink-500">Sessions SSH</p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-accent-400">
                {sshMonitor.stats.activeSessionsCount}
              </p>
            </div>
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-ink-500">IPs Whitelist</p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-brand-300">
                {sshMonitor.stats.whitelistCount}
              </p>
            </div>
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-ink-500">Alertes récentes</p>
              <p
                className={`mt-0.5 font-mono text-lg font-semibold ${
                  sshMonitor.stats.recentAlertsCount > 0 ? 'text-warn-400' : 'text-ink-200'
                }`}
              >
                {sshMonitor.stats.recentAlertsCount}
              </p>
            </div>
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-ink-500">Webhook Discord</p>
              <p
                className={`mt-0.5 text-sm font-semibold ${
                  sshMonitor.stats.webhookConfigured ? 'text-brand-300' : 'text-warn-400'
                }`}
              >
                {sshMonitor.stats.webhookConfigured ? 'Configuré' : 'Non configuré'}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        <div className="card card-pad">
          <h2 className="text-sm font-semibold text-white">Occupation & Performance des disques</h2>
          <div className="mt-4 space-y-4">
            {diskList.map((d) => {
              const p = d.usage ?? pct(d.usedGB, d.sizeGB);
              const tone = usageTone(p);
              const health = diskHealthMeta[d.health] ?? {
                cls: 'bg-ink-700 text-ink-300 ring-ink-600',
                text: d.health,
              };

              return (
                <div
                  key={`${d.device}-${d.mount}`}
                  className="space-y-2 rounded-xl border border-ink-700/40 bg-ink-850/20 p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-ink-100">{d.model}</span>
                      <span className={`chip px-1.5 py-0.5 text-[10px] ring-1 ring-inset ${health.cls}`}>
                        {health.text} · {d.healthPercent ?? 100}%{!d.healthReliable ? ' (est.)' : ''}
                      </span>
                      <span className="font-mono text-[11px] text-ink-400">{d.mount}</span>
                    </div>
                    <span className="font-mono text-ink-400">
                      {d.usedGB.toFixed(1)} / {d.sizeGB.toFixed(1)} GB
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-ink-700">
                    <div
                      className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
                      style={{ width: `${Math.min(100, p)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-700/30 pt-1 text-[11px] text-ink-400">
                    <div>
                      <span className="font-medium text-ink-300">{d.device}</span> ·{' '}
                      <span className="font-mono text-[10px] uppercase">{d.fstype ?? d.fsType ?? '-'}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      {d.tempC != null && <span>{d.tempC}°C</span>}
                      <span className="text-brand-400">↓ {d.readMBps.toFixed(2)} MB/s</span>
                      <span className="text-accent-400">↑ {d.writeMBps.toFixed(2)} MB/s</span>
                      <span className={`font-semibold ${tone.text}`}>{p.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
            {diskList.length === 0 && (
              <p className="py-4 text-center text-xs text-ink-400">En attente des données de stockage…</p>
            )}
          </div>
        </div>
      </div>

      <ServerNoteCard />
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-2.5 py-1.5">
      <p className="text-[10px] uppercase text-ink-500">{label}</p>
      <p className={`font-mono text-xs font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function Info({ label, value, mono, span }: { label: string; value: string; mono?: boolean; span?: number }) {
  return (
    <div className={span === 3 ? 'col-span-2 sm:col-span-3' : span === 2 ? 'col-span-2' : ''}>
      <p className="text-[11px] uppercase tracking-wider text-ink-500">{label}</p>
      <p className={`mt-0.5 truncate text-sm text-ink-100 ${mono ? 'font-mono' : ''}`} title={value}>
        {value}
      </p>
    </div>
  );
}

function Sensor({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
      <span className="flex items-center gap-2 text-sm text-ink-300">
        <span className="text-ink-400">{icon}</span>
        {label}
      </span>
      <span className={`font-mono text-sm font-semibold ${tone}`}>{value}</span>
    </div>
  );
}
