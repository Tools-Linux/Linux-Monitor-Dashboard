import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, CornerLeftUp, FileText, Folder, RefreshCw } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import {
  getDiskFolders,
  getDiskPrediction,
  type DiskFoldersSnapshot,
  type DiskItem,
  type DiskPrediction,
} from '../lib/apiService';
import { count, fmtBytes, pct, type Level, usageLevel } from '../lib/format';
import { historyLabel, RANGE_OPTIONS, useMetricsHistory, type HistoryRange } from '../lib/history';
import { LEVEL_INK, hue } from '../lib/palette';
import { InteractiveChart } from '../components/Charts';
import { TickMeter } from '../components/Meters';
import { Band, Button, Empty, Figure, Loading, Notice, Rate, Segmented, Select, Stats, Tag } from '../components/ui';

const HEALTH: Record<string, { tone: 'neutral' | 'warn' | 'crit'; text: string }> = {
  ok: { tone: 'neutral', text: 'Sain' },
  warn: { tone: 'warn', text: 'Attention' },
  critical: { tone: 'crit', text: 'Critique' },
  unknown: { tone: 'neutral', text: 'Inconnue' },
};

const CONFIDENCE: Record<string, string> = { high: 'Haute', medium: 'Moyenne' };

const QUICK_PATHS = ['/', '/var', '/usr', '/home', '/opt', '/root', '/tmp'];
const EMPTY_DISKS: DiskItem[] = [];

const healthLevel = (p: number): Level => (p < 50 ? 'crit' : p < 80 ? 'warn' : 'ok');

function HealthTag({ health, percent }: { health: string; percent?: number | null }) {
  const meta = HEALTH[health] ?? { tone: 'neutral' as const, text: health };
  return (
    <Tag tone={meta.tone}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${health === 'ok' ? 'bg-ok' : meta.tone === 'neutral' ? 'bg-fg-3' : 'bg-current'}`}
      />
      {meta.text}
      {percent != null && ` ${percent}%`}
    </Tag>
  );
}

function fmtSizeFromBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function DisksPage() {
  const { disk, activeNodeId } = useMonitor();

  const [scanPath, setScanPath] = useState('/');
  const [foldersData, setFoldersData] = useState<DiskFoldersSnapshot | null>(null);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<DiskPrediction | null>(null);
  const [selectedDiskId, setSelectedDiskId] = useState('');
  const [ioHistory, setIoHistory] = useState<Array<{ time: string; read: number; write: number }>>([]);
  const [chartRange, setChartRange] = useState<HistoryRange>('live');
  const { data: historyData, loading: loadingHistory } = useMetricsHistory(chartRange);

  const disks = disk?.disks ?? EMPTY_DISKS;
  const physicalDisks = disk?.physicalDisks ?? [];
  const selectedDisk =
    disks.find((item) => `${item.device}|${item.mount}` === selectedDiskId) ?? disks[0] ?? null;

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

  const chart = useMemo(() => {
    if (chartRange === 'live') {
      return {
        labels: ioHistory.map((s) => s.time),
        series: [
          { id: 'read', label: 'Lecture', color: hue('disk'), values: ioHistory.map((s) => s.read) },
          { id: 'write', label: 'Écriture', color: hue('alt'), fill: false, values: ioHistory.map((s) => s.write) },
        ],
        max: undefined as number | undefined,
        unit: ' MB/s',
      };
    }
    const pts = historyData?.points ?? [];
    return {
      labels: pts.map((p) => historyLabel(p.timestamp, chartRange)),
      series: [{ id: 'disk', label: 'Occupation disque', color: hue('disk'), values: pts.map((p) => p.disk) }],
      max: 100,
      unit: '%',
    };
  }, [chartRange, ioHistory, historyData]);

  const daysLeft = prediction?.status === 'filling' ? (prediction.daysUntilFull ?? 999) : null;
  const predictionTone = daysLeft === null || daysLeft > 45 ? 'neutral' : daysLeft <= 14 ? 'crit' : 'warn';

  const breadcrumbs = scanPath === '/' ? ['/'] : ['/', ...scanPath.split('/').filter(Boolean)];

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          ready={disk != null}
          label="Capacité totale"
          value={fmtBytes(totalGb)}
          sub={count(disks.length, 'volume monté', 'volumes montés')}
        />
        <Figure
          ready={disk != null}
          label="Espace utilisé"
          value={fmtBytes(usedGb)}
          tone={usageLevel(usage)}
          sub={`${usage.toFixed(1)}% de la capacité`}
        />
        <Figure
          ready={disk != null}
          label="Espace libre"
          value={fmtBytes(freeGb)}
          sub={`${(100 - usage).toFixed(1)}% de la capacité`}
        />
        <Figure
          ready={disk != null}
          label="Santé globale"
          value={disks.length > 0 ? `${avgHealth}%` : '—'}
          tone={disks.length > 0 ? healthLevel(avgHealth) : 'ok'}
          sub={disks.length > 0 ? (hasUnreliableHealth ? 'Estimation' : 'Mesurée par S.M.A.R.T.') : undefined}
        />
      </div>

      <div className="gutter py-6">
        <TickMeter value={usage} hue="disk" className="h-14" label="Occupation de tout le stockage" />
      </div>

      {hasUnreliableHealth && (
        <Notice band tone="warn" title="La santé d'au moins un disque est une estimation">
          Les capteurs S.M.A.R.T. n&apos;y sont pas accessibles (volume virtuel, conteneur, ou outil{' '}
          <code className="code">smartctl</code> absent). Le pourcentage affiché n&apos;est donc pas fiable à 100 %.
        </Notice>
      )}

      {prediction && (
        <Band
          title={
            <>
              Prévision de remplissage
              <Tag tone={predictionTone}>
                {prediction.status === 'filling' && prediction.daysUntilFull != null
                  ? `Plein dans environ ${count(Math.round(prediction.daysUntilFull), 'jour')}`
                  : prediction.status === 'stable'
                    ? 'Tendance stable'
                    : 'Collecte en cours'}
              </Tag>
            </>
          }
          hint={prediction.summary}
        >
          {prediction.status !== 'insufficient_data' && (
            <Stats
              items={[
                {
                  label: 'Rythme',
                  value: `${prediction.dailyGrowthGb >= 0 ? '+' : ''}${prediction.dailyGrowthGb.toFixed(2)} GB/j`,
                },
                ...(prediction.daysUntil90Pct != null && prediction.status === 'filling'
                  ? [
                      {
                        label: 'Seuil de 90 %',
                        value:
                          prediction.daysUntil90Pct <= 0 ? 'Dépassé' : count(Math.round(prediction.daysUntil90Pct), 'jour'),
                        tone: (prediction.daysUntil90Pct <= 45 ? 'warn' : 'ok') as Level,
                      },
                    ]
                  : []),
                { label: 'Durée observée', value: `${prediction.observationHours.toFixed(1)} h` },
                { label: 'Confiance', value: CONFIDENCE[prediction.confidence] ?? 'Faible' },
              ]}
            />
          )}
        </Band>
      )}

      <Band
        title={chartRange === 'live' ? 'Lecture et écriture' : "Historique d'occupation"}
        hint={
          chartRange === 'live'
            ? selectedDisk
              ? `${selectedDisk.model}, monté sur ${selectedDisk.mount}`
              : 'Débit du disque choisi'
            : 'Occupation de tout le stockage'
        }
        flush
        actions={
          <>
            {chartRange === 'live' && disks.length > 0 && (
              <Select
                className="w-64 max-w-full"
                aria-label="Disque affiché"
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
              </Select>
            )}
            <Segmented label="Période" value={chartRange} onChange={setChartRange} options={RANGE_OPTIONS} />
          </>
        }
      >
        <InteractiveChart
          key={`${chartRange}-${selectedDiskId}`}
          labels={chart.labels}
          series={chart.series}
          max={chart.max}
          unit={chart.unit}
          height={260}
          bleed
          loading={loadingHistory}
        />
      </Band>

      {physicalDisks.length > 0 && (
        <Band
          title={`Disques physiques (${physicalDisks.length})`}
          hint="Tous les disques branchés, même ceux sans volume monté (machines virtuelles, LVM…)."
          flush
          className="pb-0"
        >
          <div className="tbl-fit">
            <table className="tbl tbl-stack">
              <thead>
                <tr>
                  <th>Disque</th>
                  <th className="num">Capacité</th>
                  <th className="num">Température</th>
                  <th className="num">Lecture</th>
                  <th className="num">Écriture</th>
                  <th className="num">Santé S.M.A.R.T.</th>
                </tr>
              </thead>
              <tbody>
                {physicalDisks.map((d) => (
                  <tr key={d.device}>
                    <td className="cell-main wide:min-w-40">
                      <p className="font-medium">{d.model}</p>
                      <p className="font-mono text-xs text-fg-2">{d.device}</p>
                    </td>
                    <td className="num">{fmtBytes(d.sizeGB)}</td>
                    <td className={`num ${d.tempC == null ? 'narrow:hidden' : ''}`}>
                      {d.tempC != null ? `${d.tempC.toFixed(0)}°C` : '—'}
                    </td>
                    <td className="num text-fg-2">
                      <Rate dir="in">{d.readMBps.toFixed(2)} MB/s</Rate>
                    </td>
                    <td className="num text-fg-2">
                      <Rate dir="out">{d.writeMBps.toFixed(2)} MB/s</Rate>
                    </td>
                    <td className="cell-end text-right">
                      <HealthTag health={d.health} percent={d.healthPercent} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Band>
      )}

      <Band title="Volumes et partitions" flush className="pb-0">
        <div className="tbl-fit">
          <table className="tbl tbl-stack">
            <thead>
              <tr>
                <th>Volume</th>
                <th>Montage</th>
                <th>Occupation</th>
                <th className="num">Lecture / écriture</th>
                <th>Santé</th>
              </tr>
            </thead>
            <tbody>
              {disks.map((d) => {
                const p = d.usage ?? pct(d.usedGB, d.sizeGB);
                const health = Math.min(100, Math.max(0, d.healthPercent ?? 0));
                return (
                  <tr key={`${d.device}-${d.mount}`}>
                    <td className="cell-main wide:min-w-40">
                      <p className="font-medium">{d.model}</p>
                      <p className="font-mono text-xs text-fg-2">{d.device}</p>
                    </td>
                    <td className="cell-full wide:min-w-28">
                      <p className="break-all font-mono text-sm narrow:inline">{d.mount}</p>
                      <p className="text-xs text-fg-2 narrow:ml-2.5 narrow:inline">{d.fstype ?? d.fsType ?? '-'}</p>
                    </td>
                    <td className="cell-full w-2/5 py-3 narrow:py-1.5 wide:min-w-40">
                      <div className="mb-1.5 flex items-baseline justify-between gap-3">
                        <span className="text-sm text-fg-2">
                          {d.usedGB.toFixed(1)} / {d.sizeGB.toFixed(1)} GB
                        </span>
                        <span className={`font-semibold ${LEVEL_INK[usageLevel(p)]}`}>{p.toFixed(1)}%</span>
                      </div>
                      <TickMeter value={p} hue="disk" className="h-3" label={`Occupation de ${d.mount}`} />
                    </td>
                    <td className="num text-sm text-fg-2">
                      <p className="narrow:inline">
                        <Rate dir="in">{d.readMBps.toFixed(2)} MB/s</Rate>
                      </p>
                      <p className="narrow:ml-4 narrow:inline">
                        <Rate dir="out">{d.writeMBps.toFixed(2)} MB/s</Rate>
                      </p>
                    </td>
                    <td
                      className="cell-end whitespace-nowrap narrow:max-w-36 narrow:whitespace-normal narrow:text-right"
                      title={
                        d.healthNote ??
                        (d.healthReliable
                          ? 'Valeur issue des capteurs S.M.A.R.T. matériels'
                          : 'Estimation sans S.M.A.R.T., valeur non fiable à 100 %')
                      }
                    >
                      <HealthTag health={d.health} percent={health} />
                      <p className={`mt-1 text-xs ${d.healthReliable ? 'text-fg-2' : 'text-warn-ink'}`}>
                        {d.healthReliable ? 'Vérifiée par S.M.A.R.T.' : 'Estimation, non fiable à 100 %'}
                      </p>
                    </td>
                  </tr>
                );
              })}
              {disks.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-fg-2">
                    En attente des mesures de stockage…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>

      <Band
        title="Explorateur de dossiers"
        hint="Ce qui prend de la place, du plus gros au plus petit. Cliquez sur un dossier pour l'ouvrir."
        flush
        className="pb-0"
        actions={
          <>
            {foldersData?.parentPath && (
              <Button
                small
                variant="ghost"
                icon={CornerLeftUp}
                disabled={loadingFolders}
                onClick={() => void loadFolders(foldersData.parentPath!)}
              >
                Dossier parent
              </Button>
            )}
            <Button small icon={RefreshCw} loading={loadingFolders} onClick={() => void loadFolders(scanPath)}>
              Analyser
            </Button>
          </>
        }
      >
        <div className="gutter flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-4">
          <nav aria-label="Dossier ouvert" className="flex min-w-0 flex-wrap items-center gap-0.5 font-mono text-sm">
            {breadcrumbs.map((segment, idx) => {
              const target = idx === 0 ? '/' : `/${breadcrumbs.slice(1, idx + 1).join('/')}`;
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <span key={target} className="inline-flex items-center gap-0.5">
                  {idx > 0 && <ChevronRight size={13} className="text-fg-3" />}
                  <button
                    type="button"
                    onClick={() => void loadFolders(target)}
                    disabled={loadingFolders}
                    aria-current={isLast ? 'location' : undefined}
                    className={`break-all rounded-md px-1.5 py-0.5 transition-colors hover:bg-fg/[0.07] ${
                      isLast ? 'font-semibold text-fg' : 'text-fg-2 hover:text-fg'
                    }`}
                  >
                    {segment}
                  </button>
                </span>
              );
            })}
            {foldersData && (
              <span className="ml-3 font-sans text-fg-2">
                {fmtSizeFromBytes(foldersData.totalBytes)} au total
              </span>
            )}
          </nav>
          <Segmented
            label="Accès rapides"
            value={scanPath}
            onChange={(p) => void loadFolders(p)}
            options={QUICK_PATHS.map((p) => ({ value: p, label: <span className="font-mono">{p}</span> }))}
          />
        </div>

        {folderError && (
          <div className="gutter pb-5">
            <Notice tone="crit">{folderError}</Notice>
          </div>
        )}

        {loadingFolders && !foldersData ? (
          <Loading>Analyse de {scanPath} en cours…</Loading>
        ) : (
          <ul className={loadingFolders ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            {(foldersData?.folders ?? []).map((f) => {
              const isDirectory = f.isDirectory !== false;
              const Icon = isDirectory ? Folder : FileText;
              const content = (
                <>
                  <Icon size={17} className="shrink-0 text-fg-3" />
                  <span className="min-w-0 flex-1 basis-40">
                    <span className="block break-all font-medium">{f.name}</span>
                    <span className="block break-all font-mono text-xs text-fg-2">{f.path}</span>
                  </span>
                  <span className="order-last w-full pl-7 sm:order-none sm:w-2/5 sm:pl-0">
                    <TickMeter value={f.percent} hue="disk" severity={false} className="h-2.5" />
                  </span>
                  <span className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-3">
                    <span className="figure w-20 text-right text-base">{fmtSizeFromBytes(f.sizeBytes)}</span>
                    <span className="w-12 text-right text-sm text-fg-2">{f.percent.toFixed(1)}%</span>
                  </span>
                  <ChevronRight size={15} className={isDirectory ? 'text-fg-3' : 'invisible'} />
                </>
              );
              const row = 'gutter flex w-full flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-left sm:flex-nowrap';
              return (
                <li key={f.path} className="border-t border-line">
                  {isDirectory ? (
                    <button
                      type="button"
                      onClick={() => void loadFolders(f.path)}
                      disabled={loadingFolders}
                      className={`${row} transition-colors hover:bg-fg/[0.035]`}
                    >
                      {content}
                    </button>
                  ) : (
                    <div className={row}>{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {foldersData?.truncated && (
          <p className="gutter border-t border-line py-4 text-sm text-fg-2">
            Seules les 100 premières entrées sont affichées. Ouvrez un sous-dossier pour aller plus loin.
          </p>
        )}
        {!loadingFolders && (foldersData?.folders.length ?? 0) === 0 && !folderError && (
          <Empty title="Dossier vide">
            Rien à afficher dans <code className="font-mono">{scanPath}</code>.
          </Empty>
        )}
      </Band>
    </>
  );
}
