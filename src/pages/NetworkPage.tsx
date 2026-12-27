import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Radar, RefreshCw } from 'lucide-react';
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
import { count, fmtMbps } from '../lib/format';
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

  const executeSinglePing = useCallback(async (target: string) => {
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
          error: err instanceof Error ? err.message : 'Erreur ping',
        },
      ]);
    } finally {
      setPingLoading(false);
      pingBusyRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!pingRunning) return;
    void executeSinglePing(pingTarget);
    const id = window.setInterval(() => void executeSinglePing(pingTarget), 2000);
    return () => window.clearInterval(id);
  }, [pingRunning, pingTarget, executeSinglePing]);

  function selectTarget(t: string) {
    setPingTarget(t);
    setPingHistory([]);
    void executeSinglePing(t);
  }

  const nonLo = network.filter((n) => n.name !== 'lo');
  const activeSet = nonLo.length > 0 ? nonLo : network;

  const upIfaces = network.filter((n) => n.status === 'up');
  const totalSpeed = activeSet.filter((n) => n.status === 'up').reduce((a, n) => a + n.speedMbps, 0);
  const totalRxBytes = activeSet.reduce((a, n) => a + n.rxBytes, 0);
  const totalTxBytes = activeSet.reduce((a, n) => a + n.txBytes, 0);

  const netLabels = useMemo(() => liveLabels(netRxHistory.length), [netRxHistory.length]);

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
    ...(gateway.gateway ? [{ value: 'gateway', label: `Passerelle (${gateway.gateway})` }] : []),
  ];
  const latest = pingStats.latest;

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          ready={network.length > 0}
          label="Téléchargement"
          value={fmtMbps(totalRxMbps)}
          sub={`${fmtGB(totalRxBytes)} reçus au total`}
        />
        <Figure
          ready={network.length > 0}
          label="Envoi"
          value={fmtMbps(totalTxMbps)}
          sub={`${fmtGB(totalTxBytes)} émis au total`}
        />
        <Figure
          ready={network.length > 0}
          label="Interfaces actives"
          value={`${upIfaces.length}/${network.length}`}
          sub={gateway.gateway ? `Passerelle ${gateway.gateway}` : 'Interfaces UP'}
        />
        <Figure
          ready={!loadingPorts || ports.length > 0}
          label="Ports en écoute"
          value={String(ports.length)}
          sub={`Lus par ${portsSource === 'ss' ? 'ss -tulpn' : '/proc/net'}`}
        />
      </div>

      <div className="cells lg:grid-cols-3">
        <Band fill className="lg:col-span-2" title="Trafic global" hint="En direct. Glissez pour zoomer." flush>
          <InteractiveChart
            labels={netLabels}
            series={[
              { id: 'rx', label: 'Reçu', color: hue('net'), values: netRxHistory },
              { id: 'tx', label: 'Émis', color: hue('alt'), values: netTxHistory, fill: false },
            ]}
            unit=" Mbps"
            height="fill"
            minHeight={260}
            bleed
          />
        </Band>

        <div className="bands">
          <Band ready={network.length > 0} title="Totaux et passerelle">
            <Facts
              rows={[
                { label: 'Reçu', value: fmtGB(totalRxBytes) },
                { label: 'Émis', value: fmtGB(totalTxBytes) },
                { label: 'Vitesse du lien', value: `${totalSpeed} Mbps` },
                {
                  label: 'Passerelle',
                  value: gateway.gateway ? `${gateway.gateway} (${gateway.interface ?? ''})` : 'Inconnue',
                },
              ]}
            />
          </Band>
          {ddosStatus && (
            <Band
              title={
                <>
                  Analyse du trafic
                  <Tag tone={ddosStatus.detected ? DDOS_TONE[ddosStatus.level] : 'ok'}>
                    {ddosStatus.detected ? 'Anomalie détectée' : 'Trafic normal'}
                  </Tag>
                </>
              }
              hint={ddosStatus.summary}
            >
              <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <Rate dir="in">{ddosStatus.rxMbps.toFixed(1)} Mbps</Rate>
                <span>{count(ddosStatus.synRecvConnections, 'connexion')} SYN_RECV</span>
              </p>
              <p className="text-sm text-fg-2">
                Le panel signale les anomalies, il ne bloque rien. Les alertes Discord se règlent dans Paramètres.
              </p>
            </Band>
          )}
        </div>
      </div>

      <Band
        title="Latence"
        hint="Ping vers Internet, la passerelle ou l'hôte de votre choix"
        flush
        actions={
          <>
            <Button small icon={Radar} loading={pingLoading} onClick={() => void executeSinglePing(pingTarget)}>
              Tester une fois
            </Button>
            <Button
              small
              variant={pingRunning ? 'secondary' : 'primary'}
              icon={pingRunning ? Pause : Play}
              aria-pressed={pingRunning}
              onClick={() => setPingRunning((r) => !r)}
            >
              {pingRunning ? 'Arrêter le suivi' : 'Suivi continu (2 s)'}
            </Button>
          </>
        }
      >
        <div className="gutter mb-6 flex flex-wrap items-center gap-3">
          <Segmented label="Cible du ping" value={pingTarget} onChange={selectTarget} options={presets} />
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
              aria-label="Autre hôte ou adresse IP"
              placeholder="Autre hôte ou IP"
              className="input w-48"
            />
            <Button type="submit">Ping</Button>
          </form>
        </div>

        <Stats
          className="gutter mb-6"
          items={[
            {
              label: 'Actuel',
              value: latest?.latencyMs != null ? `${latest.latencyMs.toFixed(1)} ms` : latest ? 'Échec' : '—',
              tone: latest && !latest.success ? 'crit' : 'ok',
            },
            { label: 'Min', value: pingStats.min != null ? `${pingStats.min.toFixed(1)} ms` : '—' },
            { label: 'Moyenne', value: pingStats.avg != null ? `${pingStats.avg.toFixed(1)} ms` : '—' },
            { label: 'Max', value: pingStats.max != null ? `${pingStats.max.toFixed(1)} ms` : '—' },
            {
              label: 'Paquets perdus',
              value: pingHistory.length > 0 ? `${pingStats.lossPct.toFixed(0)}%` : '—',
              tone: pingStats.lossPct > 0 ? 'crit' : 'ok',
            },
            { label: `Cible (${latest?.method ?? '—'})`, value: latest?.resolvedIp ?? pingTarget },
          ]}
        />

        {latest && !latest.success && latest.error && (
          <div className="gutter mb-5">
            <Notice tone="crit">{latest.error}</Notice>
          </div>
        )}

        <InteractiveChart
          labels={pingHistory.map((p) =>
            new Date(p.timestamp).toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          )}
          series={[
            {
              id: 'latency',
              label: `Latence (${pingTarget})`,
              color: hue('net'),
              values: pingHistory.map((p) => (p.success && p.latencyMs != null ? p.latencyMs : null)),
            },
          ]}
          unit=" ms"
          height={200}
          bleed
          emptyText="Lancez un test ou le suivi continu pour voir la latence."
        />
      </Band>

      <Band
        title="Ports ouverts"
        hint="Ce qui écoute sur ce serveur, et d'où c'est joignable"
        flush
        className="pb-0"
        actions={
          <>
            <Segmented
              label="Protocole"
              value={protoFilter}
              onChange={setProtoFilter}
              options={[
                { value: 'all', label: 'Tous' },
                { value: 'tcp', label: 'TCP' },
                { value: 'udp', label: 'UDP' },
              ]}
            />
            <SearchInput
              className="w-56"
              label="Rechercher un port"
              value={portSearch}
              onChange={setPortSearch}
              placeholder="Port, processus, PID…"
            />
            <IconButton
              icon={RefreshCw}
              label="Actualiser les ports"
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
                <th>Port</th>
                <th>Processus</th>
                <th>Adresse d&apos;écoute</th>
                <th className="num">PID</th>
                <th className="num">Joignable depuis</th>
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
                        <span className="text-sm text-fg-2">Ce serveur seulement</span>
                      ) : (
                        <Tag>Réseau</Tag>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loadingPorts && filteredPorts.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-fg-2">
                    Aucun port en écoute trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>

      <Band title="Interfaces réseau" flush className="pb-0">
        <div className="tbl-fit">
          <table className="tbl tbl-stack">
            <thead>
              <tr>
                <th>Interface</th>
                <th>État</th>
                <th>Adresses IP et MAC</th>
                <th className="num">Débit</th>
                <th className="num">Reçu</th>
                <th className="num">Émis</th>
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
                    <span className="hidden narrow:inline">Reçu </span>
                    {fmtGB(n.rxBytes)}
                  </td>
                  <td className="num text-fg-2 narrow:text-sm">
                    <span className="hidden narrow:inline">Émis </span>
                    {fmtGB(n.txBytes)}
                  </td>
                </tr>
              ))}
              {network.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-fg-2">
                    En attente des mesures du réseau…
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
