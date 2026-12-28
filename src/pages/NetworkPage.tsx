import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Radar, RefreshCw } from 'lucide-react';
import { apiText } from '../lib/apiText';
import { locale, useT } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import {
  getDdosStatus,
  getDefaultGateway,
  getListeningPorts,
  runPing,
  type DdosStatus,
  type GatewayInfo,
  type ListeningPortInfo,
  type PingResult,
} from '../lib/apiService';
import { fmtMbps } from '../lib/format';
import { liveLabels } from '../lib/history';
import { hue } from '../lib/palette';
import { InteractiveChart } from '../components/Charts';
import {
  Band,
  Button,
  Facts,
  Figure,
  IconButton,
  Notice,
  Rate,
  SearchInput,
  Segmented,
  Stats,
  Status,
  Tag,
} from '../components/ui';

function fmtGB(bytes: number) {
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

const DDOS_TONE = { normal: 'neutral', warning: 'warn', critical: 'crit' } as const;

export function NetworkPage() {
  const t = useT();
  const { network, netRxHistory, netTxHistory, totalRxMbps, totalTxMbps } = useMonitor();

  const [ports, setPorts] = useState<ListeningPortInfo[]>([]);
  const [portsSource, setPortsSource] = useState<string>('');
  const [ddosStatus, setDdosStatus] = useState<DdosStatus | null>(null);
  const [loadingPorts, setLoadingPorts] = useState(true);
  const [protoFilter, setProtoFilter] = useState<'all' | 'tcp' | 'udp'>('all');
  const [portSearch, setPortSearch] = useState('');

  const [gateway, setGateway] = useState<GatewayInfo>({ gateway: null, interface: null });
  const [pingTarget, setPingTarget] = useState('1.1.1.1');
  const [customTarget, setCustomTarget] = useState('');
  const [pingRunning, setPingRunning] = useState(false);
  const [pingLoading, setPingLoading] = useState(false);
  const [pingHistory, setPingHistory] = useState<PingResult[]>([]);
  const pingBusyRef = useRef(false);

  const loadPorts = useCallback(async () => {
    setLoadingPorts(true);
    try {
      const res = await getListeningPorts();
      setPorts(res.ports);
      setPortsSource(res.source);
    } catch {
      // ignore
    } finally {
      setLoadingPorts(false);
    }
  }, []);

  useEffect(() => {
    void loadPorts();
    const loadDdos = () => {
      getDdosStatus()
        .then(setDdosStatus)
        .catch(() => setDdosStatus(null));
    };
    loadDdos();
    const ddosTimer = window.setInterval(loadDdos, 10000);
    getDefaultGateway()
      .then((gw) => setGateway(gw))
      .catch(() => {});
    return () => window.clearInterval(ddosTimer);
  }, [loadPorts]);

  const executeSinglePing = useCallback(
    async (target: string) => {
      if (pingBusyRef.current) return;
      pingBusyRef.current = true;
      setPingLoading(true);
      try {
        const res = await runPing(target);
        setPingHistory((prev) => [...prev.slice(-59), res]);
      } catch (err) {
        setPingHistory((prev) => [
          ...prev.slice(-59),
          {
            target,
            success: false,
            method: 'error',
            timestamp: new Date().toISOString(),
            error: err instanceof Error ? err.message : t('network.pingError'),
          },
        ]);
      } finally {
        setPingLoading(false);
        pingBusyRef.current = false;
      }
    },
    [t]
  );

  useEffect(() => {
    if (!pingRunning) return;
    void executeSinglePing(pingTarget);
    const id = window.setInterval(() => void executeSinglePing(pingTarget), 2000);
    return () => window.clearInterval(id);
  }, [pingRunning, pingTarget, executeSinglePing]);

  function selectTarget(target: string) {
    setPingTarget(target);
    setPingHistory([]);
    void executeSinglePing(target);
  }

  const nonLo = network.filter((n) => n.name !== 'lo');
  const activeSet = nonLo.length > 0 ? nonLo : network;

  const upIfaces = network.filter((n) => n.status === 'up');
  const totalSpeed = activeSet.filter((n) => n.status === 'up').reduce((a, n) => a + n.speedMbps, 0);
  const totalRxBytes = activeSet.reduce((a, n) => a + n.rxBytes, 0);
  const totalTxBytes = activeSet.reduce((a, n) => a + n.txBytes, 0);

  const netLabels = useMemo(() => liveLabels(t, netRxHistory.length), [t, netRxHistory.length]);

  const filteredPorts = useMemo(() => {
    const q = portSearch.trim().toLowerCase();
    return ports.filter((p) => {
      if (protoFilter === 'tcp' && !p.protocol.startsWith('tcp')) return false;
      if (protoFilter === 'udp' && !p.protocol.startsWith('udp')) return false;
      if (!q) return true;
      return (
        String(p.port).includes(q) ||
        p.localAddress.toLowerCase().includes(q) ||
        p.process.toLowerCase().includes(q) ||
        String(p.pid ?? '').includes(q)
      );
    });
  }, [ports, protoFilter, portSearch]);

  const pingStats = useMemo(() => {
    const latencies = pingHistory
      .filter((p) => p.success && typeof p.latencyMs === 'number')
      .map((p) => p.latencyMs as number);
    const lossPct =
      pingHistory.length > 0
        ? ((pingHistory.length - latencies.length) / pingHistory.length) * 100
        : 0;
    const latest = pingHistory[pingHistory.length - 1];
    return {
      latest,
      min: latencies.length ? Math.min(...latencies) : null,
      avg: latencies.length ? latencies.reduce((a, b) => a + b, 0) / latencies.length : null,
      max: latencies.length ? Math.max(...latencies) : null,
      lossPct,
    };
  }, [pingHistory]);

  const presets = [
    { value: '1.1.1.1', label: 'Cloudflare (1.1.1.1)' },
    { value: '8.8.8.8', label: 'Google (8.8.8.8)' },
    ...(gateway.gateway ? [{ value: 'gateway', label: t('network.gateway', { gateway: gateway.gateway }) }] : []),
  ];
  const latest = pingStats.latest;

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          ready={network.length > 0}
          label={t('network.download')}
          value={fmtMbps(totalRxMbps)}
          sub={t('network.receivedInTotal', { totalRxBytes: fmtGB(totalRxBytes) })}
        />
        <Figure
          ready={network.length > 0}
          label={t('network.upload')}
          value={fmtMbps(totalTxMbps)}
          sub={t('network.sentInTotal', { totalTxBytes: fmtGB(totalTxBytes) })}
        />
        <Figure
          ready={network.length > 0}
          label={t('network.activeInterfaces')}
          value={`${upIfaces.length}/${network.length}`}
          sub={gateway.gateway ? t('network.gateway2', { gateway: gateway.gateway }) : t('network.interfacesUp')}
        />
        <Figure
          ready={!loadingPorts || ports.length > 0}
          label={t('network.listeningPorts')}
          value={String(ports.length)}
          sub={t('network.readWith', { portsSource: portsSource === 'ss' ? 'ss -tulpn' : '/proc/net' })}
        />
      </div>

      <div className="cells lg:grid-cols-3">
        <Band
          fill
          className="lg:col-span-2"
          title={t('network.overallTraffic')}
          hint={t('common.liveDragToZoom')}
          flush
        >
          <InteractiveChart
            labels={netLabels}
            series={[
              { id: 'rx', label: t('common.received'), color: hue('net'), values: netRxHistory },
              { id: 'tx', label: t('common.sent'), color: hue('alt'), values: netTxHistory, fill: false },
            ]}
            unit=" Mbps"
            height="fill"
            minHeight={260}
            bleed
          />
        </Band>

        <div className="bands">
          <Band ready={network.length > 0} title={t('network.totalsAndGateway')}>
            <Facts
              rows={[
                { label: t('common.received'), value: fmtGB(totalRxBytes) },
                { label: t('common.sent'), value: fmtGB(totalTxBytes) },
                { label: t('network.linkSpeed'), value: `${totalSpeed} Mbps` },
                {
                  label: t('network.gateway3'),
                  value: gateway.gateway ? `${gateway.gateway} (${gateway.interface ?? ''})` : t('common.unknown'),
                },
              ]}
            />
          </Band>
          {ddosStatus && (
            <Band
              title={
                <>
                  {t('network.trafficAnalysis')}
                  <Tag tone={ddosStatus.detected ? DDOS_TONE[ddosStatus.level] : 'ok'}>
                    {ddosStatus.detected ? t('network.anomalyDetected') : t('network.normalTraffic')}
                  </Tag>
                </>
              }
              hint={apiText(ddosStatus, 'summary')}
            >
              <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <Rate dir="in">{ddosStatus.rxMbps.toFixed(1)} Mbps</Rate>
                <span>
                  {t('network.synRecv', {
                    synRecvConnections: t('network.connection', { count: ddosStatus.synRecvConnections }),
                  })}
                </span>
              </p>
              <p className="text-sm text-fg-2">{t('network.thePanelReportsAnomaliesIt')}</p>
            </Band>
          )}
        </div>
      </div>

      <Band
        title={t('network.latency')}
        hint={t('network.pingToTheInternetThe')}
        flush
        actions={
          <>
            <Button small icon={Radar} loading={pingLoading} onClick={() => void executeSinglePing(pingTarget)}>
              {t('network.testOnce')}
            </Button>
            <Button
              small
              variant={pingRunning ? 'secondary' : 'primary'}
              icon={pingRunning ? Pause : Play}
              aria-pressed={pingRunning}
              onClick={() => setPingRunning((r) => !r)}
            >
              {pingRunning ? t('network.stopTracking') : t('network.continuousTracking2S')}
            </Button>
          </>
        }
      >
        <div className="gutter mb-6 flex flex-wrap items-center gap-3">
          <Segmented label={t('network.pingTarget')} value={pingTarget} onChange={selectTarget} options={presets} />
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (customTarget.trim()) selectTarget(customTarget.trim());
            }}
          >
            <input
              value={customTarget}
              onChange={(e) => setCustomTarget(e.target.value)}
              aria-label={t('network.otherHostOrIpAddress')}
              placeholder={t('network.otherHostOrIp')}
              className="input w-48"
            />
            <Button type="submit">Ping</Button>
          </form>
        </div>

        <Stats
          className="gutter mb-6"
          items={[
            {
              label: t('network.current'),
              value:
                latest?.latencyMs != null ? `${latest.latencyMs.toFixed(1)} ms` : latest ? t('common.pingFailed') : '—',
              tone: latest && !latest.success ? 'crit' : 'ok',
            },
            { label: t('network.min'), value: pingStats.min != null ? `${pingStats.min.toFixed(1)} ms` : '—' },
            { label: t('network.average'), value: pingStats.avg != null ? `${pingStats.avg.toFixed(1)} ms` : '—' },
            { label: t('network.max'), value: pingStats.max != null ? `${pingStats.max.toFixed(1)} ms` : '—' },
            {
              label: t('network.packetsLost'),
              value: pingHistory.length > 0 ? `${pingStats.lossPct.toFixed(0)}%` : '—',
              tone: pingStats.lossPct > 0 ? 'crit' : 'ok',
            },
            { label: t('network.target', { method: latest?.method ?? '—' }), value: latest?.resolvedIp ?? pingTarget },
          ]}
        />

        {latest && !latest.success && latest.error && (
          <div className="gutter mb-5">
            <Notice tone="crit">{apiText(latest, 'error')}</Notice>
          </div>
        )}

        <InteractiveChart
          labels={pingHistory.map((p) =>
            new Date(p.timestamp).toLocaleTimeString(locale(), {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          )}
          series={[
            {
              id: 'latency',
              label: t('network.latency2', { pingTarget }),
              color: hue('net'),
              values: pingHistory.map((p) => (p.success && p.latencyMs != null ? p.latencyMs : null)),
            },
          ]}
          unit=" ms"
          height={200}
          bleed
          emptyText={t('network.runATestOrTurn')}
        />
      </Band>

      <Band
        title={t('network.openPorts')}
        hint={t('network.whatIsListeningOnThis')}
        flush
        className="pb-0"
        actions={
          <>
            <Segmented
              label={t('common.protocol')}
              value={protoFilter}
              onChange={setProtoFilter}
              options={[
                { value: 'all', label: t('common.all') },
                { value: 'tcp', label: 'TCP' },
                { value: 'udp', label: 'UDP' },
              ]}
            />
            <SearchInput
              className="w-56"
              label={t('network.searchForAPort')}
              value={portSearch}
              onChange={setPortSearch}
              placeholder={t('network.portProcessPid')}
            />
            <IconButton
              icon={RefreshCw}
              label={t('network.refreshPorts')}
              loading={loadingPorts}
              onClick={() => void loadPorts()}
            />
          </>
        }
      >
        <div className="tbl-fit">
          <table className="tbl tbl-stack">
            <thead>
              <tr>
                <th>{t('common.port')}</th>
                <th>{t('common.processesCount')}</th>
                <th>{t('network.listeningAddress')}</th>
                <th className="num">PID</th>
                <th className="num">{t('network.reachableFrom')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredPorts.map((p, idx) => {
                const isLocalOnly = /^(127\.|\[?::1\]?$)/.test(p.localAddress);
                return (
                  <tr key={`${p.protocol}-${p.localAddress}-${p.port}-${idx}`}>
                    <td className="whitespace-nowrap narrow:order-none narrow:w-20">
                      <span className="font-semibold">{p.port}</span>
                      <span className="ml-2 text-sm text-fg-2">{p.protocol}</span>
                    </td>
                    <td className="cell-main font-mono text-sm">{p.process}</td>
                    <td className="font-mono text-sm text-fg-2 narrow:ml-24">{p.localAddress}</td>
                    <td className={`num text-fg-2 narrow:text-sm ${p.pid == null ? 'narrow:hidden' : ''}`}>
                      <span className="hidden narrow:inline">PID </span>
                      {p.pid ?? '—'}
                    </td>
                    <td className="cell-end text-right">
                      {isLocalOnly ? (
                        <span className="text-sm text-fg-2">{t('network.thisServerOnly')}</span>
                      ) : (
                        <Tag>{t('common.network')}</Tag>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loadingPorts && filteredPorts.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-fg-2">
                    {t('network.noListeningPortFound')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>

      <Band title={t('network.networkInterfaces')} flush className="pb-0">
        <div className="tbl-fit">
          <table className="tbl tbl-stack">
            <thead>
              <tr>
                <th>{t('network.interface')}</th>
                <th>{t('common.state')}</th>
                <th>{t('network.ipAndMacAddresses')}</th>
                <th className="num">{t('network.throughput')}</th>
                <th className="num">{t('common.received')}</th>
                <th className="num">{t('common.sent')}</th>
              </tr>
            </thead>
            <tbody>
              {network.map((n) => (
                <tr key={n.name}>
                  <td className="cell-main font-mono text-sm font-medium">{n.name}</td>
                  <td className="cell-end">
                    <Status tone={n.status === 'up' ? 'ok' : 'crit'}>{n.status.toUpperCase()}</Status>
                  </td>
                  <td className="font-mono text-sm">
                    <p className="narrow:inline">{n.ip}</p>
                    <p className="text-xs text-fg-2 narrow:ml-3 narrow:inline">{n.mac}</p>
                  </td>
                  <td className="cell-full num narrow:text-left narrow:text-sm">
                    <Rate dir="in">{fmtMbps(n.rxMbps)}</Rate>
                    <span className="ml-3">
                      <Rate dir="out">{fmtMbps(n.txMbps)}</Rate>
                    </span>
                  </td>
                  <td className="num text-fg-2 narrow:text-sm">
                    <span className="hidden narrow:inline">{t('common.received')} </span>
                    {fmtGB(n.rxBytes)}
                  </td>
                  <td className="num text-fg-2 narrow:text-sm">
                    <span className="hidden narrow:inline">{t('common.sent')} </span>
                    {fmtGB(n.txBytes)}
                  </td>
                </tr>
              ))}
              {network.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-fg-2">
                    {t('network.waitingForNetworkReadings')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>
    </>
  );
}
