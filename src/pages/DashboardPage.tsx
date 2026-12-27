import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download, HardDrive, Lock, Power, RefreshCw } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import {
  getDiskPrediction,
  getPowerStatus,
  getSystemUpdates,
  getSystemUpdatesStatus,
  triggerSystemUpgrade,
  type DiskPrediction,
  type PowerStatusSnapshot,
  type SystemUpdatesSnapshot,
} from '../lib/apiService';
import { count, fmtBytes, fmtMbps, pct, type Level, usageLevel } from '../lib/format';
import { historyLabel, liveLabels, RANGE_OPTIONS, useMetricsHistory, type HistoryRange } from '../lib/history';
import { LEVEL_INK, hue } from '../lib/palette';
import type { Route } from '../lib/router';
import { InteractiveChart, Sparkline } from '../components/Charts';
import { CoreBars, TickMeter } from '../components/Meters';
import {
  Band,
  Button,
  Confirm,
  FactGrid,
  Facts,
  Figure,
  Loading,
  Notice,
  Rate,
  Segmented,
  Stats,
  Status,
  Tag,
} from '../components/ui';

const DISK_HEALTH: Record<string, { tone: Level; text: string }> = {
  ok: { tone: 'ok', text: 'Sain' },
  warn: { tone: 'warn', text: 'Attention' },
  critical: { tone: 'crit', text: 'Critique' },
};

type HistoryMetric = 'cpumem' | 'disk' | 'network';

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

  const [range, setRange] = useState<HistoryRange>('live');
  const [metricView, setMetricView] = useState<HistoryMetric>('cpumem');
  const { data: historyData, loading: loadingHistory } = useMetricsHistory(range);

  const [updates, setUpdates] = useState<SystemUpdatesSnapshot | null>(null);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [showPackages, setShowPackages] = useState(false);
  const [confirmUpgrade, setConfirmUpgrade] = useState(false);
  const [upgradeFeedback, setUpgradeFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [powerStatus, setPowerStatus] = useState<PowerStatusSnapshot | null>(null);
  const [diskPred, setDiskPred] = useState<DiskPrediction | null>(null);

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
  const cpuName = cpu?.name ?? 'Processeur inconnu';
  const cpuCore = cpu?.core ?? 0;
  const cpuTemp = cpu?.tempCpu ?? null;
  const powerWatts = cpu?.powerWatts ?? null;
  const cpuCharge = cpu?.charge ?? [];

  const memPct = memory?.usage ?? 0;
  const memTotal = memory?.totalGb ?? 0;
  const memFree = memory?.freeGb ?? 0;
  const swapPct = memory?.swapUsage ?? 0;

  const diskTotal = disk?.totalGb ?? 0;
  const diskUsed = disk?.usedGb ?? 0;
  const diskFree = disk?.freeGb ?? 0;
  const diskPct = pct(diskUsed, diskTotal);
  const diskList = disk?.disks ?? [];

  const primaryNet = network.find((n) => n.name !== 'lo' && n.status === 'up') ?? network[0];
  const healthyDisks = diskList.filter((d) => d.health === 'ok').length;

  const svcTotal = services?.total ?? 0;
  const svcActive = services?.active ?? 0;
  const svcFailed = services?.failed ?? 0;

  const chart = useMemo(() => {
    const live = range === 'live';
    const pts = historyData?.points ?? [];
    const labels = live
      ? liveLabels(metricView === 'network' ? netRxHistory.length : cpuHistory.length)
      : pts.map((p) => historyLabel(p.timestamp, range));

    if (metricView === 'network') {
      return {
        labels,
        unit: ' Mbps',
        max: undefined as number | undefined,
        series: [
          { id: 'rx', label: 'Reçu', color: hue('net'), values: live ? netRxHistory : pts.map((p) => p.netRx) },
          {
            id: 'tx',
            label: 'Émis',
            color: hue('alt'),
            fill: false,
            values: live ? netTxHistory : pts.map((p) => p.netTx),
          },
        ],
      };
    }
    if (metricView === 'disk') {
      const now = disk?.usage ?? 0;
      return {
        labels,
        unit: '%',
        max: 100,
        series: [
          {
            id: 'disk',
            label: 'Espace occupé',
            color: hue('disk'),
            values: live ? labels.map(() => now) : pts.map((p) => p.disk),
          },
        ],
      };
    }
    return {
      labels,
      unit: '%',
      max: 100,
      series: [
        { id: 'mem', label: 'RAM', color: hue('mem'), values: live ? memHistory : pts.map((p) => p.mem) },
        { id: 'cpu', label: 'CPU', color: hue('cpu'), values: live ? cpuHistory : pts.map((p) => p.cpu) },
      ],
    };
  }, [range, metricView, cpuHistory, memHistory, netRxHistory, netTxHistory, disk?.usage, historyData]);

  const coreFreqs = cpuCharge.flatMap((c) => (c.freqGHz != null ? [c.freqGHz] : []));
  const busiest = cpuCharge.reduce((best, c, i) => (c.usage > (cpuCharge[best]?.usage ?? -1) ? i : best), 0);

  const tempLevel: Level = cpuTemp == null || cpuTemp <= 65 ? 'ok' : cpuTemp > 75 ? 'crit' : 'warn';

  return (
    <>
      {powerStatus?.rebootRequired && (
        <Notice
          band
          tone="warn"
          icon={Power}
          title="Redémarrage du serveur requis"
          actions={
            <a href="#/settings/security" className="btn btn-secondary btn-sm">
              Redémarrer
            </a>
          }
        >
          Des mises à jour système ou noyau attendent un redémarrage
          {powerStatus.packages.length > 0 && (
            <>
              {' : '}
              <span className="font-mono">
                {powerStatus.packages.slice(0, 4).join(', ')}
                {powerStatus.packages.length > 4 ? ` (+${powerStatus.packages.length - 4})` : ''}
              </span>
            </>
          )}
          .
        </Notice>
      )}

      {diskPred?.status === 'filling' && diskPred.daysUntilFull != null && diskPred.daysUntilFull <= 14 && (
        <Notice
          band
          tone="crit"
          icon={HardDrive}
          title="Le disque sera bientôt plein"
          actions={
            navigate && (
              <Button small onClick={() => navigate('disks')}>
                Analyser les dossiers
              </Button>
            )
          }
        >
          {diskPred.summary}
        </Notice>
      )}

      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          large
          label="Processeur"
          ready={cpu != null}
          value={`${cpuPct.toFixed(1)}%`}
          tone={usageLevel(cpuPct)}
          sub={
            <p className="truncate" title={cpuName}>
              {count(cpuCore, 'cœur')} · {cpuName}
            </p>
          }
        >
          <Sparkline lines={[{ values: cpuHistory, color: hue('cpu') }]} max={100} />
        </Figure>
        <Figure
          large
          label="Mémoire RAM"
          ready={memory != null}
          value={`${memPct.toFixed(1)}%`}
          tone={usageLevel(memPct)}
          sub={
            <p className="flex flex-wrap gap-x-3">
              <span>
                {memFree.toFixed(1)} GB libres sur {memTotal.toFixed(1)}
              </span>
              <span className={LEVEL_INK[usageLevel(swapPct)]}>swap {swapPct.toFixed(1)}%</span>
            </p>
          }
        >
          <Sparkline lines={[{ values: memHistory, color: hue('mem') }]} max={100} />
        </Figure>
        <Figure
          large
          label="Stockage"
          ready={disk != null}
          value={fmtBytes(diskUsed)}
          tone={usageLevel(diskPct)}
          sub={
            <p>
              {fmtBytes(diskFree)} libres sur {fmtBytes(diskTotal)}
            </p>
          }
        >
          <div className="gutter flex h-[72px] items-end gap-3 pb-5">
            <TickMeter value={diskPct} hue="disk" className="h-8" />
            <span className="figure text-lg leading-none">{diskPct.toFixed(0)}%</span>
          </div>
        </Figure>
        <Figure
          large
          label="Réseau"
          ready={primaryNet != null || status === 'connected'}
          value={fmtMbps(totalRxMbps)}
          sub={
            primaryNet ? (
              <p className="flex flex-wrap gap-x-3">
                <Rate dir="out">{fmtMbps(totalTxMbps)}</Rate>
                <span title={`${primaryNet.rxTotalGB.toFixed(2)} GB`}>
                  {primaryNet.name} : {fmtBytes(primaryNet.rxTotalGB)} reçus
                </span>
              </p>
            ) : (
              'Aucune interface active'
            )
          }
        >
          <Sparkline
            lines={[
              { values: netRxHistory, color: hue('net') },
              { values: netTxHistory, color: hue('alt'), area: false },
            ]}
          />
        </Figure>
      </div>

      <div className="cells lg:grid-cols-3">
        <Band
          className="lg:col-span-2"
          title="Activité"
          hint={
            range === 'live'
              ? 'En direct. Glissez pour zoomer.'
              : `${historyData?.stats.sampleCount ?? 0} relevés enregistrés`
          }
          flush
          actions={
            <>
              <Segmented
                label="Mesure affichée"
                value={metricView}
                onChange={setMetricView}
                options={[
                  { value: 'cpumem', label: 'CPU / RAM' },
                  { value: 'disk', label: 'Disque' },
                  { value: 'network', label: 'Réseau' },
                ]}
              />
              <Segmented label="Période" value={range} onChange={setRange} options={RANGE_OPTIONS} />
            </>
          }
        >
          <InteractiveChart
            key={`${range}-${metricView}`}
            labels={chart.labels}
            series={chart.series}
            max={chart.max}
            unit={chart.unit}
            height={300}
            bleed
            loading={loadingHistory}
            emptyText={
              range === 'live'
                ? 'En attente des mesures…'
                : 'Un relevé est enregistré toutes les 60 secondes. La courbe arrive dans quelques instants.'
            }
          />

          {range !== 'live' && historyData && historyData.stats.sampleCount > 0 && (
            <Stats
              className="gutter mt-5"
              items={[
                { label: 'CPU moyen', value: `${historyData.stats.avgCpu.toFixed(1)}%` },
                {
                  label: 'Pic CPU',
                  value: `${historyData.stats.maxCpu.toFixed(1)}%`,
                  tone: usageLevel(historyData.stats.maxCpu),
                },
                { label: 'RAM moyenne', value: `${historyData.stats.avgMem.toFixed(1)}%` },
                {
                  label: 'Pic RAM',
                  value: `${historyData.stats.maxMem.toFixed(1)}%`,
                  tone: usageLevel(historyData.stats.maxMem),
                },
              ]}
            />
          )}
        </Band>

        <Band fill title="Charge par cœur" hint={cpu && count(cpuCore, 'cœur logique', 'cœurs logiques')}>
          {cpuCharge.length === 0 ? (
            <Loading>En attente des mesures du processeur…</Loading>
          ) : (
            <>
              <CoreBars cores={cpuCharge} className="min-h-60 flex-1" />
              <div className="mt-5">
                <Facts
                  rows={[
                    {
                      label: 'Cœur le plus chargé',
                      value: `n° ${busiest}, ${(cpuCharge[busiest]?.usage ?? 0).toFixed(0)}%`,
                    },
                    ...(coreFreqs.length > 0
                      ? [
                          {
                            label: 'Fréquences',
                            value: `${Math.min(...coreFreqs).toFixed(2)} à ${Math.max(...coreFreqs).toFixed(2)} GHz`,
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            </>
          )}
        </Band>
      </div>

      <Band title="Disques" hint="Occupation, santé et débits en direct" flush>
        {diskList.length === 0 ? (
          <Loading>En attente des données de stockage…</Loading>
        ) : (
          <ul>
            {diskList.map((d) => {
              const p = d.usage ?? pct(d.usedGB, d.sizeGB);
              const health = DISK_HEALTH[d.health] ?? { tone: 'warn' as Level, text: d.health };
              return (
                <li
                  key={`${d.device}-${d.mount}`}
                  className="gutter grid gap-x-8 gap-y-3 border-t border-line py-4 last:pb-0 lg:grid-cols-2 lg:items-center xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_23.5rem]"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-semibold">{d.model}</span>
                      <Tag tone={health.tone === 'ok' ? 'neutral' : health.tone}>
                        <span className={`h-1.5 w-1.5 rounded-full ${health.tone === 'ok' ? 'bg-ok' : 'bg-current'}`} />
                        {health.text} {d.healthPercent ?? 100}%{!d.healthReliable ? ' (est.)' : ''}
                      </Tag>
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs text-fg-2">
                      {d.mount} · {d.device} · {d.fstype ?? d.fsType ?? '-'}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <TickMeter value={p} hue="disk" className="h-4" label={`Occupation de ${d.mount}`} />
                    <span className={`figure w-14 shrink-0 text-right text-lg ${LEVEL_INK[usageLevel(p)]}`}>
                      {p.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-sm text-fg-2 lg:col-span-2 xl:col-span-1 xl:grid xl:grid-cols-[1fr_4.25rem_6.5rem_2.5rem] xl:gap-x-4 xl:text-right">
                    <span className="whitespace-nowrap">
                      {d.usedGB.toFixed(1)} / {d.sizeGB.toFixed(1)} GB
                    </span>
                    <span title="Lecture">
                      <Rate dir="in">{d.readMBps.toFixed(2)}</Rate>
                    </span>
                    <span title="Écriture">
                      <Rate dir="out">{d.writeMBps.toFixed(2)} MB/s</Rate>
                    </span>
                    <span>{d.tempC != null && `${d.tempC}°C`}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Band>

      {updates?.supported && (
        <Band
          title={
            <>
              Mises à jour système (apt)
              {updates.totalCount === 0 ? (
                <Tag tone="ok">Système à jour</Tag>
              ) : (
                <>
                  <Tag tone="warn">{count(updates.totalCount, 'paquet en attente', 'paquets en attente')}</Tag>
                  {updates.securityCount > 0 && (
                    <Tag tone="crit">{count(updates.securityCount, 'correctif de sécurité', 'correctifs de sécurité')}</Tag>
                  )}
                </>
              )}
            </>
          }
          hint={
            updates.checkedAt
              ? `Dernière vérification le ${new Date(updates.checkedAt).toLocaleString('fr-FR')}`
              : 'Paquets Debian / Ubuntu'
          }
          actions={
            confirmUpgrade ? (
              <Confirm
                question="Lancer apt upgrade sur ce serveur ?"
                confirmLabel="Lancer"
                onConfirm={() => void handleStartUpgrade()}
                onCancel={() => setConfirmUpgrade(false)}
              />
            ) : (
              <>
                <Button
                  small
                  variant="ghost"
                  icon={RefreshCw}
                  loading={loadingUpdates}
                  disabled={updates.busy}
                  onClick={() => void loadUpdates(true)}
                >
                  Vérifier
                </Button>
                {updates.totalCount > 0 && (
                  <>
                    <Button
                      small
                      icon={showPackages ? ChevronUp : ChevronDown}
                      aria-expanded={showPackages}
                      onClick={() => setShowPackages((v) => !v)}
                    >
                      Paquets
                    </Button>
                    <Button
                      small
                      variant="primary"
                      icon={updates.upgradeAllowed ? Download : Lock}
                      loading={updates.busy}
                      disabled={!updates.upgradeAllowed}
                      onClick={() => setConfirmUpgrade(true)}
                      title={
                        updates.upgradeAllowed
                          ? 'Lancer apt-get upgrade en mode non-interactif'
                          : 'Définissez d’abord un mot de passe dans Paramètres pour autoriser apt upgrade'
                      }
                    >
                      {updates.busy ? 'Mise à jour en cours…' : 'Lancer apt upgrade'}
                    </Button>
                  </>
                )}
              </>
            )
          }
          flush
        >
          {((!updates.upgradeAllowed && updates.totalCount > 0) ||
            upgradeFeedback ||
            (showPackages && updates.packages.length > 0) ||
            (updates.log && (updates.busy || updates.status === 'success' || updates.status === 'failed'))) && (
            <div className="space-y-4">
              {!updates.upgradeAllowed && updates.totalCount > 0 && (
                <div className="gutter">
                  <Notice icon={Lock}>
                    Définissez un mot de passe dans <strong className="font-semibold">Paramètres</strong> pour pouvoir
                    lancer <code className="code">apt upgrade</code> d&apos;ici.
                  </Notice>
                </div>
              )}
              {upgradeFeedback && (
                <div className="gutter">
                  <Notice tone={upgradeFeedback.ok ? 'ok' : 'crit'}>{upgradeFeedback.text}</Notice>
                </div>
              )}
              {showPackages && updates.packages.length > 0 && (
                <div className="max-h-80 overflow-auto border-t border-line">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Paquet</th>
                        <th>Version actuelle</th>
                        <th>Nouvelle version</th>
                        <th className="text-right">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {updates.packages.map((pkg) => (
                        <tr key={pkg.name}>
                          <td className="font-mono text-sm">{pkg.name}</td>
                          <td className="font-mono text-sm text-fg-2">{pkg.currentVersion}</td>
                          <td className="font-mono text-sm">{pkg.newVersion}</td>
                          <td className="text-right">
                            {pkg.isSecurity ? (
                              <Tag tone="crit">Sécurité</Tag>
                            ) : (
                              <span className="text-sm text-fg-2">Standard</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {updates.log && (updates.busy || updates.status === 'success' || updates.status === 'failed') && (
                <div className="gutter">
                  <pre className="log max-h-60">{updates.log}</pre>
                </div>
              )}
            </div>
          )}
        </Band>
      )}

      <div className="cells lg:grid-cols-3">
        <Band ready={cpu != null} title="Système" className="lg:col-span-2">
          <FactGrid
            rows={[
              { label: 'Hôte', value: cpu?.host || info?.hostname || '—' },
              { label: 'Système', value: cpu?.os || info?.os || '—' },
              { label: 'Noyau', value: cpu?.kernel || info?.kernel || '—' },
              { label: 'Architecture', value: cpu?.arch ?? '—' },
              { label: 'Allumé depuis', value: info?.time ?? '—' },
              { label: 'Processus', value: `${cpu?.processes ?? 0} (${cpu?.threads ?? 0} threads)` },
              { label: 'Processeur', value: cpuName, wide: true },
              { label: 'Cœurs logiques', value: cpuCore },
            ]}
          />
        </Band>
        <Band ready={cpu != null} title="Capteurs et état">
          <Facts
            rows={[
              {
                label: 'Température CPU',
                value: (
                  <span className={LEVEL_INK[tempLevel]}>{cpuTemp == null ? 'N/A' : `${cpuTemp.toFixed(1)}°C`}</span>
                ),
              },
              { label: 'Consommation', value: powerWatts == null ? 'N/A' : `${powerWatts.toFixed(1)} W` },
              {
                label: 'Disques sains',
                value: (
                  <span className={healthyDisks === diskList.length ? '' : 'text-warn-ink'}>
                    {healthyDisks} sur {diskList.length}
                  </span>
                ),
              },
              {
                label: 'Services actifs',
                value: (
                  <span className={svcFailed > 0 ? 'text-crit-ink' : ''}>
                    {svcActive} sur {svcTotal}
                    {svcFailed > 0 && `, ${svcFailed} en échec`}
                  </span>
                ),
              },
            ]}
          />
        </Band>
      </div>

      {sshMonitor?.summary.installed && (
        <Band
          title={
            <>
              SSH Monitor
              <Status
                tone={sshMonitor.summary.running ? 'ok' : 'off'}
                className="text-sm font-medium tracking-normal text-fg-2"
              >
                {sshMonitor.summary.running ? 'Actif' : 'Arrêté'}
              </Status>
              {sshMonitor.summary.updateAvailable && (
                <Tag tone="warn">Mise à jour {sshMonitor.summary.latestVersion}</Tag>
              )}
            </>
          }
          hint={`Connexions SSH surveillées en temps réel${
            sshMonitor.summary.installedVersion ? `, version ${sshMonitor.summary.installedVersion}` : ''
          }`}
          actions={
            navigate && (
              <Button small onClick={() => navigate('ssh-monitor')}>
                Ouvrir SSH Monitor
              </Button>
            )
          }
        >
          <Stats
            items={[
              { label: 'Sessions SSH', value: String(sshMonitor.stats.activeSessionsCount) },
              { label: 'IP en liste blanche', value: String(sshMonitor.stats.whitelistCount) },
              {
                label: 'Alertes récentes',
                value: String(sshMonitor.stats.recentAlertsCount),
                tone: sshMonitor.stats.recentAlertsCount > 0 ? 'warn' : 'ok',
              },
              {
                label: 'Webhook Discord',
                value: sshMonitor.stats.webhookConfigured ? 'Configuré' : 'Non configuré',
                tone: sshMonitor.stats.webhookConfigured ? 'ok' : 'warn',
              },
            ]}
          />
        </Band>
      )}
    </>
  );
}
