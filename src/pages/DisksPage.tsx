import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  ChevronRight,
  FileText,
  Folder,
  FolderSearch,
  HardDrive,
  Loader2,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { InteractiveChart } from '../components/Charts';
import { useMonitor } from '../lib/MonitorContext';
import {
  getDiskFolders,
  getDiskPrediction,
  getMetricsHistory,
  type DiskItem,
  type DiskFoldersSnapshot,
  type DiskPrediction,
  type MetricHistoryResponse,
} from '../lib/apiService';
import { fmtBytes, pct, usageTone } from '../lib/format';

const healthMeta: Record<string, { cls: string; text: string }> = {
  ok: { cls: 'bg-brand-500/10 text-brand-300 ring-brand-500/30', text: 'Sain' },
  warn: { cls: 'bg-warn-500/10 text-warn-300 ring-warn-500/30', text: 'Attention' },
  critical: { cls: 'bg-err-500/10 text-err-300 ring-err-500/30', text: 'Critique' },
  unknown: { cls: 'bg-ink-700 text-ink-300 ring-ink-600', text: 'Inconnue' },
};

const QUICK_PATHS = ['/', '/var', '/usr', '/home', '/opt', '/root', '/tmp'];
const EMPTY_DISKS: DiskItem[] = [];

function healthPercentTone(p: number): { bar: string; text: string } {
  if (p < 50) return { bar: 'bg-err-500', text: 'text-err-400' };
  if (p < 80) return { bar: 'bg-warn-500', text: 'text-warn-400' };
  return { bar: 'bg-brand-500', text: 'text-brand-300' };
}

function fmtSizeFromBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

type DiskHistoryRange = '1h' | '24h' | '7d' | '30d';
type DiskChartRange = 'live' | DiskHistoryRange;

function formatHistoryLabel(ts: number, range: DiskHistoryRange): string {
  const d = new Date(ts * 1000);
  if (range === '1h' || range === '24h') {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit' });
}

export function DisksPage() {
  const { disk, status, activeNodeId } = useMonitor();

  const [scanPath, setScanPath] = useState('/');
  const [foldersData, setFoldersData] = useState<DiskFoldersSnapshot | null>(null);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<DiskPrediction | null>(null);
  const [selectedDiskId, setSelectedDiskId] = useState('');
  const [ioHistory, setIoHistory] = useState<Array<{ time: string; read: number; write: number }>>([]);
  const [chartRange, setChartRange] = useState<DiskChartRange>('live');
  const [historyData, setHistoryData] = useState<MetricHistoryResponse | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const disks = disk?.disks ?? EMPTY_DISKS;
  const physicalDisks = disk?.physicalDisks ?? [];
  const selectedDisk = disks.find((item) => `${item.device}|${item.mount}` === selectedDiskId)
    ?? disks[0]
    ?? null;

  const loadFolders = useCallback(async (targetPath: string) => {
    setLoadingFolders(true);
    setFolderError(null);
    try {
      const res = await getDiskFolders(targetPath, 100);
      setFoldersData(res);
      setScanPath(res.path);
    } catch (err) {
      if (err instanceof Error && err.message === 'HTTP 403') {
        setFolderError('Accès bloqué : ce node distant est en mode Lecture seule strict.');
      } else {
        setFolderError(err instanceof Error ? err.message : "Impossible d'analyser ce dossier.");
      }
    } finally {
      setLoadingFolders(false);
    }
  }, []);

  useEffect(() => {
    setFoldersData(null);
    setPrediction(null);
    setIoHistory([]);
    void loadFolders('/');
    getDiskPrediction()
      .then((p) => setPrediction(p))
      .catch(() => {});
  }, [loadFolders, activeNodeId]);

  useEffect(() => {
    if (chartRange === 'live') return;
    let cancelled = false;
    setLoadingHistory(true);
    getMetricsHistory(chartRange)
      .then((res) => {
        if (!cancelled) setHistoryData(res);
      })
      .catch(() => {
        if (!cancelled) setHistoryData(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [chartRange, activeNodeId]);

  useEffect(() => {
    if (!selectedDisk) return;
    const id = `${selectedDisk.device}|${selectedDisk.mount}`;
    if (selectedDiskId && id !== selectedDiskId) {
      setSelectedDiskId(id);
      setIoHistory([]);
      return;
    }
    setSelectedDiskId((current) => current || id);
    const nowLabel = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setIoHistory((current) => [
      ...current.slice(-59),
      { time: nowLabel, read: selectedDisk.readMBps, write: selectedDisk.writeMBps },
    ]);
  }, [selectedDisk, selectedDiskId]);

  const totalGb = disk?.totalGb ?? 0;
  const usedGb = disk?.usedGb ?? 0;
  const freeGb = disk?.freeGb ?? 0;
  const usage = disk?.usage ?? pct(usedGb, totalGb);
  const avgHealth =
    disks.length > 0
      ? Math.round(disks.reduce((acc, d) => acc + (d.healthPercent ?? 0), 0) / disks.length)
      : 0;
  const hasUnreliableHealth = disks.some((d) => !d.healthReliable);
  const avgHealthTone = healthPercentTone(avgHealth);
  const tone = usageTone(usage);

  const chartConfig = useMemo(() => {
    if (chartRange === 'live') {
      const maxIo = Math.max(1, ...ioHistory.flatMap((s) => [s.read, s.write])) * 1.15;
      return {
        labels: ioHistory.map((s) => s.time),
        series: [
          { id: 'read', label: 'Lecture', color: '#34d399', values: ioHistory.map((s) => s.read) },
          { id: 'write', label: 'Écriture', color: '#38bdf8', values: ioHistory.map((s) => s.write) },
        ],
        max: Number(maxIo.toFixed(2)),
        unit: ' MB/s',
      };
    }
    const pts = historyData?.points ?? [];
    return {
      labels: pts.map((p) => formatHistoryLabel(p.ts, chartRange)),
      series: [{ id: 'disk', label: 'Occupation disque', color: '#34d399', values: pts.map((p) => p.disk) }],
      max: 100,
      unit: '%',
    };
  }, [chartRange, ioHistory, historyData]);

  const breadcrumbs =
    scanPath === '/'
      ? ['/']
      : ['/', ...scanPath.split('/').filter(Boolean)];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Capacité totale</p>
          <p className="mt-1 text-2xl font-semibold text-white">{fmtBytes(totalGb)}</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Espace utilisé</p>
          <p className="mt-1 text-2xl font-semibold text-white">{fmtBytes(usedGb)}</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Espace libre</p>
          <p className="mt-1 text-2xl font-semibold text-brand-300">{fmtBytes(freeGb)}</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Santé globale</p>
          <div className="mt-1 flex items-baseline gap-2">
            <p className={`font-mono text-2xl font-semibold ${avgHealthTone.text}`}>
              {disks.length > 0 ? `${avgHealth}%` : '—'}
            </p>
            {disks.length > 0 && (
              <span
                className={`text-[11px] ${
                  hasUnreliableHealth ? 'text-warn-300' : 'text-brand-300'
                }`}
              >
                {hasUnreliableHealth ? 'Estimation' : 'S.M.A.R.T.'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Predictive Disk Space Card (SQLite) */}
      {prediction && (
        <div
          className={`card card-pad border ${
            prediction.status === 'filling' && (prediction.daysUntilFull ?? 999) <= 14
              ? 'border-err-500/40 bg-err-500/5'
              : prediction.status === 'filling' && (prediction.daysUntilFull ?? 999) <= 45
                ? 'border-warn-500/35 bg-warn-500/5'
                : 'border-ink-700/70'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${
                  prediction.status === 'filling' && (prediction.daysUntilFull ?? 999) <= 14
                    ? 'bg-err-500/15 text-err-300 ring-err-500/30'
                    : prediction.status === 'filling'
                      ? 'bg-warn-500/15 text-warn-300 ring-warn-500/30'
                      : 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                }`}
              >
                <TrendingUp size={18} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">Espace disque prédictif (SQLite)</h2>
                  <span
                    className={`chip py-0.5 text-[10px] ring-1 ring-inset ${
                      prediction.status === 'filling' && (prediction.daysUntilFull ?? 999) <= 14
                        ? 'bg-err-500/15 text-err-300 ring-err-500/30'
                        : prediction.status === 'filling'
                          ? 'bg-warn-500/15 text-warn-300 ring-warn-500/30'
                          : prediction.status === 'stable'
                            ? 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                            : 'bg-ink-800 text-ink-300 ring-ink-700'
                    }`}
                  >
                    {prediction.status === 'filling' && prediction.daysUntilFull != null
                      ? `Saturation estimée : ~${Math.round(prediction.daysUntilFull)} j`
                      : prediction.status === 'stable'
                        ? 'Tendance stable'
                        : 'Collecte en cours'}
                  </span>
                  <span className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[10px] text-ink-400">
                    Confiance :{' '}
                    {prediction.confidence === 'high'
                      ? 'Haute'
                      : prediction.confidence === 'medium'
                        ? 'Moyenne'
                        : 'Faible'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-300">{prediction.summary}</p>
              </div>
            </div>

            {prediction.status !== 'insufficient_data' && (
              <div className="flex flex-wrap gap-2 text-xs">
                <div className="rounded-lg border border-ink-700/50 bg-ink-900/60 px-3 py-1.5">
                  <p className="text-[10px] uppercase text-ink-500">Rythme</p>
                  <p className="font-mono font-semibold text-ink-100">
                    {prediction.dailyGrowthGb >= 0 ? '+' : ''}
                    {prediction.dailyGrowthGb.toFixed(2)} GB/j
                  </p>
                </div>
                {prediction.daysUntil90Pct != null && prediction.status === 'filling' && (
                  <div className="rounded-lg border border-ink-700/50 bg-ink-900/60 px-3 py-1.5">
                    <p className="text-[10px] uppercase text-ink-500">Seuil 90%</p>
                    <p className="font-mono font-semibold text-warn-300">
                      {prediction.daysUntil90Pct <= 0 ? 'Dépassé' : `~${Math.round(prediction.daysUntil90Pct)} j`}
                    </p>
                  </div>
                )}
                <div className="rounded-lg border border-ink-700/50 bg-ink-900/60 px-3 py-1.5">
                  <p className="text-[10px] uppercase text-ink-500">Fenêtre SQLite</p>
                  <p className="font-mono font-semibold text-ink-200">{prediction.observationHours.toFixed(1)}h</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {hasUnreliableHealth && (
        <div className="flex items-start gap-3 rounded-xl border border-warn-500/35 bg-warn-500/10 px-4 py-3 text-xs text-warn-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn-400" />
          <div>
            <p className="font-semibold text-white">
              Fiabilité de la santé disque non garantie à 100 %
            </p>
            <p className="mt-0.5 text-ink-200">
              Les capteurs matériels S.M.A.R.T. ne sont pas accessibles pour au moins un disque (volume virtuel,
              conteneur ou outil <code className="rounded bg-ink-900/70 px-1 py-0.5 font-mono">smartctl</code>{' '}
              absent). Le pourcentage de santé affiché est donc une estimation indicative et{' '}
              <span className="font-medium text-warn-300">ne peut pas être fiable à 100 %</span>.
            </p>
          </div>
        </div>
      )}

      <section className="card card-pad space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              {chartRange === 'live' ? 'Activité lecture / écriture (Temps réel)' : 'Historique d’occupation disque (SQLite)'}
            </h2>
            <p className="mt-1 text-xs text-ink-400">
              {chartRange === 'live'
                ? 'Débit I/O du disque sélectionné · 60 derniers relevés (survol interactif)'
                : 'Évolution persistante de l’espace disque global · zoom & survol précis'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {chartRange === 'live' && disks.length > 0 && (
              <select
                className="input py-1.5 text-xs"
                value={selectedDisk ? `${selectedDisk.device}|${selectedDisk.mount}` : ''}
                onChange={(event) => {
                  setIoHistory([]);
                  setSelectedDiskId(event.target.value);
                }}
              >
                {disks.map((item) => {
                  const id = `${item.device}|${item.mount}`;
                  return (
                    <option key={id} value={id}>
                      {item.device} · {item.mount}
                    </option>
                  );
                })}
              </select>
            )}

            <div className="flex items-center rounded-lg border border-ink-700/70 bg-ink-900/70 p-0.5 text-[11px]">
              {(
                [
                  { id: 'live', label: 'I/O Live' },
                  { id: '1h', label: '1h' },
                  { id: '24h', label: '24h' },
                  { id: '7d', label: '7j' },
                  { id: '30d', label: '30j' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setChartRange(r.id)}
                  className={`rounded-md px-2 py-1 font-mono font-medium transition ${
                    chartRange === r.id ? 'bg-brand-500 text-ink-950' : 'text-ink-400 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {chartRange === 'live' && selectedDisk && (
          <div className="flex flex-wrap gap-4 text-xs">
            <span className="font-mono text-brand-300">↓ Lecture {selectedDisk.readMBps.toFixed(2)} MB/s</span>
            <span className="font-mono text-accent-400">↑ Écriture {selectedDisk.writeMBps.toFixed(2)} MB/s</span>
            <span className="text-ink-500">{selectedDisk.model} · {selectedDisk.mount}</span>
          </div>
        )}

        {loadingHistory && chartRange !== 'live' ? (
          <div className="flex h-[192px] items-center justify-center gap-2 text-xs text-ink-400">
            <Loader2 size={15} className="animate-spin text-brand-300" /> Chargement de l&apos;historique SQLite…
          </div>
        ) : (
          <InteractiveChart
            key={`${chartRange}-${selectedDiskId}`}
            labels={chartConfig.labels}
            series={chartConfig.series}
            max={chartConfig.max}
            unit={chartConfig.unit}
            height={192}
          />
        )}
      </section>

      <div className="card card-pad">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-ink-800 text-ink-200 ring-1 ring-inset ring-ink-700">
              <HardDrive size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Stockage global du serveur</p>
              <p className="text-xs text-ink-400">
                {disks.length} volume(s) monté(s) ·{' '}
                {status === 'connected' ? 'Flux temps réel actif' : 'Connexion en cours…'}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-ink-400">Occupation</p>
            <p className={`mt-1 font-mono text-2xl font-semibold ${tone.text}`}>{usage.toFixed(1)}%</p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs">
            <span className="text-ink-300">Utilisation cumulée</span>
            <span className={`font-mono ${tone.text}`}>{usage.toFixed(1)}%</span>
          </div>

          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-ink-700">
            <div
              className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
              style={{ width: `${Math.min(100, usage)}%` }}
            />
          </div>
        </div>
      </div>

      {physicalDisks.length > 0 && (
        <div className="card overflow-hidden">
          <div className="border-b border-ink-700/60 px-4 py-3">
            <h2 className="text-sm font-semibold text-white">Disques physiques ({physicalDisks.length})</h2>
            <p className="mt-0.5 text-xs text-ink-300">
              Tous les disques branchés, même ceux sans volume monté (stockage de machines virtuelles, LVM…).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase text-ink-400">
                  <th className="px-4 py-3">Disque</th>
                  <th className="px-4 py-3">Capacité</th>
                  <th className="px-4 py-3">Température</th>
                  <th className="px-4 py-3 text-right">Lecture / Écriture</th>
                  <th className="px-4 py-3">Santé (S.M.A.R.T.)</th>
                </tr>
              </thead>
              <tbody>
                {physicalDisks.map((d) => {
                  const health = healthMeta[d.health] ?? healthMeta.unknown;
                  return (
                    <tr key={d.device} className="table-row-hover border-b border-ink-800/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-100">{d.model}</p>
                        <p className="font-mono text-xs text-ink-400">{d.device}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-200">{fmtBytes(d.sizeGB)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-200">
                        {d.tempC != null ? `${d.tempC.toFixed(0)} °C` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                        <span className="text-brand-400">↓ {d.readMBps.toFixed(2)} MB/s</span>
                        <span className="mx-1.5 text-ink-600">/</span>
                        <span className="text-accent-400">↑ {d.writeMBps.toFixed(2)} MB/s</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`chip py-0.5 text-[10px] ring-1 ring-inset ${health.cls}`}>
                          {health.text}
                          {d.healthPercent != null && ` · ${d.healthPercent}%`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="border-b border-ink-700/60 px-4 py-3">
          <h2 className="text-sm font-semibold text-white">Volumes & partitions</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase text-ink-400">
                <th className="px-4 py-3">Périphérique / Modèle</th>
                <th className="px-4 py-3">Montage</th>
                <th className="px-4 py-3">Système</th>
                <th className="px-4 py-3">Occupation</th>
                <th className="px-4 py-3 text-right">Lecture / Écriture</th>
                <th className="px-4 py-3">Santé (%)</th>
              </tr>
            </thead>
            <tbody>
              {disks.map((d) => {
                const p = d.usage ?? pct(d.usedGB, d.sizeGB);
                const dTone = usageTone(p);
                const hPct = Math.min(100, Math.max(0, d.healthPercent ?? 0));
                const hTone = healthPercentTone(hPct);
                const health = healthMeta[d.health] ?? {
                  cls: 'bg-ink-700 text-ink-300 ring-ink-600',
                  text: d.health,
                };
                return (
                  <tr
                    key={`${d.device}-${d.mount}`}
                    className="table-row-hover border-b border-ink-800/60"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-100">{d.model}</p>
                      <p className="font-mono text-xs text-ink-400">{d.device}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-200">{d.mount}</td>
                    <td className="px-4 py-3 font-mono text-xs uppercase text-ink-300">
                      {d.fstype ?? d.fsType ?? '-'}
                    </td>
                    <td className="min-w-[170px] px-4 py-3">
                      <div className="mb-1 flex justify-between font-mono text-xs">
                        <span className="text-ink-300">
                          {d.usedGB.toFixed(1)} / {d.sizeGB.toFixed(1)} GB
                        </span>
                        <span className={dTone.text}>{p.toFixed(1)}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                        <div
                          className={`h-full rounded-full ${dTone.bar} transition-all duration-500`}
                          style={{ width: `${Math.min(100, p)}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs">
                      <span className="text-brand-400">↓ {d.readMBps.toFixed(2)} MB/s</span>
                      <span className="mx-1.5 text-ink-600">/</span>
                      <span className="text-accent-400">↑ {d.writeMBps.toFixed(2)} MB/s</span>
                    </td>
                    <td className="min-w-[200px] px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono text-sm font-semibold ${hTone.text}`}>
                          {hPct}%
                        </span>
                        <span className={`chip py-0.5 text-[10px] ring-1 ring-inset ${health.cls}`}>
                          {health.text}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                        <div
                          className={`h-full rounded-full ${hTone.bar} transition-all duration-500`}
                          style={{ width: `${hPct}%` }}
                        />
                      </div>
                      <div
                        className={`mt-1 flex items-center gap-1 text-[10px] ${
                          d.healthReliable ? 'text-brand-300' : 'text-warn-300'
                        }`}
                        title={
                          d.healthNote ??
                          (d.healthReliable
                            ? 'Valeur issue des capteurs S.M.A.R.T. matériels'
                            : 'Estimation sans S.M.A.R.T. — valeur non fiable à 100 %')
                        }
                      >
                        {d.healthReliable ? (
                          <>
                            <CheckCircle2 size={11} className="shrink-0" />
                            <span>S.M.A.R.T. vérifié</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert size={11} className="shrink-0" />
                            <span>Non fiable à 100 % (estimation)</span>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {disks.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-ink-400">
                    En attente des métriques de stockage…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Largest Folders Analyzer */}
      <div className="card card-pad space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/30">
              <FolderSearch size={18} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Explorateur de fichiers et dossiers
              </h2>
              <p className="text-xs text-ink-400">
                Les dossiers sont ouvrables ; les fichiers et leur chemin complet restent visibles.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {foldersData?.parentPath && (
              <button
                onClick={() => void loadFolders(foldersData.parentPath!)}
                disabled={loadingFolders}
                className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
              >
                <ArrowUp size={13} /> Parent
              </button>
            )}
            <button
              onClick={() => void loadFolders(scanPath)}
              disabled={loadingFolders}
              className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
            >
              <RefreshCw size={13} className={loadingFolders ? 'animate-spin text-brand-300' : ''} />
              Analyser
            </button>
          </div>
        </div>

        {/* Quick shortcuts + Breadcrumbs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-y border-ink-800/80 py-2.5">
          <div className="flex flex-wrap items-center gap-1 font-mono text-xs">
            {breadcrumbs.map((segment, idx) => {
              const target =
                idx === 0 ? '/' : `/${breadcrumbs.slice(1, idx + 1).join('/')}`;
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <span key={target} className="inline-flex items-center gap-1">
                  {idx > 0 && <ChevronRight size={12} className="text-ink-500" />}
                  <button
                    onClick={() => void loadFolders(target)}
                    disabled={loadingFolders}
                    className={`rounded px-1.5 py-0.5 transition ${
                      isLast
                        ? 'bg-brand-500/15 font-semibold text-brand-300'
                        : 'text-ink-300 hover:bg-ink-800 hover:text-white'
                    }`}
                  >
                    {segment}
                  </button>
                </span>
              );
            })}
            {foldersData && (
              <span className="ml-2 text-[11px] text-ink-400">
                (Total : {fmtSizeFromBytes(foldersData.totalBytes)})
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PATHS.map((p) => (
              <button
                key={p}
                onClick={() => void loadFolders(p)}
                disabled={loadingFolders}
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] transition ${
                  scanPath === p
                    ? 'bg-ink-700 text-white'
                    : 'bg-ink-850/60 text-ink-400 hover:bg-ink-800 hover:text-ink-100'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {folderError && (
          <div className="rounded-lg border border-err-500/30 bg-err-500/10 px-3 py-2 text-xs text-err-300">
            {folderError}
          </div>
        )}

        {loadingFolders && !foldersData ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-ink-400">
            <Loader2 size={16} className="animate-spin text-brand-400" />
            Analyse du dossier {scanPath} en cours…
          </div>
        ) : (
          <div className="space-y-2">
            {(foldersData?.folders ?? []).map((f) => {
              const barTone = usageTone(f.percent);
              const isDirectory = f.isDirectory !== false;
              const content = (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      {isDirectory ? (
                        <Folder size={16} className="mt-0.5 shrink-0 text-warn-400" />
                      ) : (
                        <FileText size={16} className="mt-0.5 shrink-0 text-ink-400" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block break-all font-mono text-sm font-medium text-ink-100">
                          {f.name}
                        </span>
                        <code className="mt-1 block break-all text-[11px] leading-relaxed text-ink-400">
                          {f.path}
                        </code>
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 font-mono text-xs">
                      <span className="text-ink-100">{fmtSizeFromBytes(f.sizeBytes)}</span>
                      <span className={`w-12 text-right font-semibold ${barTone.text}`}>
                        {f.percent.toFixed(1)}%
                      </span>
                      {isDirectory && <ChevronRight size={14} className="text-ink-500" />}
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                    <div
                      className={`h-full rounded-full ${barTone.bar} transition-all duration-500`}
                      style={{ width: `${Math.min(100, Math.max(1, f.percent))}%` }}
                    />
                  </div>
                </>
              );

              return isDirectory ? (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => void loadFolders(f.path)}
                  disabled={loadingFolders}
                  className="group block w-full rounded-xl border border-ink-700/50 bg-ink-850/40 px-3.5 py-3 text-left transition hover:border-brand-500/40 hover:bg-ink-800/60 disabled:opacity-60"
                >
                  {content}
                </button>
              ) : (
                <div
                  key={f.path}
                  className="rounded-xl border border-ink-800/80 bg-ink-950/40 px-3.5 py-3"
                >
                  {content}
                </div>
              );
            })}

            {foldersData?.truncated && (
              <p className="rounded-lg border border-warn-500/30 bg-warn-500/10 px-3 py-2 text-xs text-warn-200">
                Affichage limité aux 100 premières entrées de ce dossier. Ouvrez un sous-dossier pour poursuivre l’exploration.
              </p>
            )}

            {!loadingFolders && (foldersData?.folders.length ?? 0) === 0 && !folderError && (
              <p className="py-6 text-center text-xs text-ink-400">
                Aucun sous-dossier trouvé dans <code className="font-mono">{scanPath}</code>.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
