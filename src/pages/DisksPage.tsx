import { useCallback, useEffect, useState } from 'react';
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
import { useMonitor } from '../lib/MonitorContext';
import {
  getDiskFolders,
  getDiskPrediction,
  type DiskItem,
  type DiskFoldersSnapshot,
  type DiskPrediction,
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

function seriesPoints(
  samples: Array<{ read: number; write: number }>,
  key: 'read' | 'write',
  maxValue: number
) {
  return samples
    .map((sample, index) => {
      const x = samples.length < 2 ? 0 : (index / (samples.length - 1)) * 800;
      const y = 190 - (Math.min(sample[key], maxValue) / maxValue) * 170;
      return `${x},${y}`;
    })
    .join(' ');
}

export function DisksPage() {
  const { disk, status } = useMonitor();

  const [scanPath, setScanPath] = useState('/');
  const [foldersData, setFoldersData] = useState<DiskFoldersSnapshot | null>(null);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<DiskPrediction | null>(null);
  const [selectedDiskId, setSelectedDiskId] = useState('');
  const [ioHistory, setIoHistory] = useState<Array<{ read: number; write: number }>>([]);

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
      setFolderError(err instanceof Error ? err.message : "Impossible d'analyser ce dossier.");
    } finally {
      setLoadingFolders(false);
    }
  }, []);

  useEffect(() => {
    void loadFolders('/');
    getDiskPrediction()
      .then((p) => setPrediction(p))
      .catch(() => {});
  }, [loadFolders]);

  useEffect(() => {
    if (!selectedDisk) return;
    const id = `${selectedDisk.device}|${selectedDisk.mount}`;
    if (selectedDiskId && id !== selectedDiskId) {
      setSelectedDiskId(id);
      setIoHistory([]);
      return;
    }
    setSelectedDiskId((current) => current || id);
    setIoHistory((current) => {
      return [...current.slice(-59), { read: selectedDisk.readMBps, write: selectedDisk.writeMBps }];
    });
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
  const maxIo = Math.max(0.1, ...ioHistory.flatMap((sample) => [sample.read, sample.write]));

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
            <h2 className="text-sm font-semibold text-white">Activité lecture / écriture</h2>
            <p className="mt-1 text-xs text-ink-400">Débit du disque sélectionné · 60 derniers relevés</p>
          </div>
          <label className="min-w-[220px] text-xs text-ink-400">
            Disque à analyser
            <select
              className="input mt-1.5"
              value={selectedDisk ? `${selectedDisk.device}|${selectedDisk.mount}` : ''}
              onChange={(event) => {
                setIoHistory([]);
                setSelectedDiskId(event.target.value);
              }}
              disabled={disks.length === 0}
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
          </label>
        </div>

        {selectedDisk ? (
          <>
            <div className="flex flex-wrap gap-4 text-xs">
              <span className="font-mono text-brand-300">↓ Lecture {selectedDisk.readMBps.toFixed(2)} MB/s</span>
              <span className="font-mono text-accent-400">↑ Écriture {selectedDisk.writeMBps.toFixed(2)} MB/s</span>
              <span className="text-ink-500">{selectedDisk.model} · {selectedDisk.mount}</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-ink-700/60 bg-ink-950/60 p-2">
              <svg
                viewBox="0 0 800 210"
                role="img"
                aria-label={`Débits de lecture et d’écriture du disque ${selectedDisk.device}`}
                className="h-52 w-full"
                preserveAspectRatio="none"
              >
                {[20, 62.5, 105, 147.5, 190].map((y) => (
                  <line key={y} x1="0" x2="800" y1={y} y2={y} stroke="#27334f" strokeDasharray="4 6" />
                ))}
                <polyline
                  points={seriesPoints(ioHistory, 'read', maxIo)}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                />
                <polyline
                  points={seriesPoints(ioHistory, 'write', maxIo)}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div className="flex justify-between px-2 text-[10px] text-ink-500">
                <span>{ioHistory.length} échantillon(s)</span>
                <span>Échelle max. {maxIo.toFixed(2)} MB/s</span>
              </div>
            </div>
          </>
        ) : (
          <p className="py-8 text-center text-xs text-ink-400">Aucun disque détecté.</p>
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
