import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Network as NetworkIcon,
  Pause,
  Play,
  Radar,
  RefreshCw,
  Search,
  Server,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { InteractiveChart } from '../components/Charts';
import { useMonitor } from '../lib/MonitorContext';
import {
  getDefaultGateway,
  getListeningPorts,
  getDdosStatus,
  runPing,
  type GatewayInfo,
  type ListeningPortInfo,
  type PingResult,
  type DdosStatus,
} from '../lib/apiService';
import { fmtMbps } from '../lib/format';

function fmtGB(bytes: number) {
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function NetworkPage() {
  const { network, netRxHistory, netTxHistory, totalRxMbps, totalTxMbps, lastUpdated } = useMonitor();

  // Listening ports state
  const [ports, setPorts] = useState<ListeningPortInfo[]>([]);
  const [portsSource, setPortsSource] = useState<string>('');
  const [ddosStatus, setDdosStatus] = useState<DdosStatus | null>(null);
  const [loadingPorts, setLoadingPorts] = useState(true);
  const [protoFilter, setProtoFilter] = useState<'all' | 'tcp' | 'udp'>('all');
  const [portSearch, setPortSearch] = useState('');

  // Gateway & Ping state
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

  const netLabels = useMemo(
    () =>
      netRxHistory.map((_, i) => {
        const secsAgo = (netRxHistory.length - 1 - i) * 2;
        return secsAgo === 0 ? 'Maintenant' : `-${secsAgo}s`;
      }),
    [netRxHistory]
  );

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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Téléchargement"
          value={fmtMbps(totalRxMbps)}
          sub={`Total ${fmtGB(totalRxBytes)}`}
          tone="text-brand-300"
        />

        <Stat
          label="Envoi"
          value={fmtMbps(totalTxMbps)}
          sub={`Total ${fmtGB(totalTxBytes)}`}
          tone="text-accent-400"
        />

        <Stat
          label="Interfaces actives"
          value={`${upIfaces.length}/${network.length}`}
          sub={gateway.gateway ? `Passerelle ${gateway.gateway}` : 'Interfaces UP'}
          tone="text-ink-100"
        />

        <Stat
          label="Ports en écoute"
          value={String(ports.length)}
          sub={lastUpdated ? `MAJ ${lastUpdated.toLocaleTimeString()}` : 'En attente…'}
          tone="text-warn-300"
        />
      </div>

      {ddosStatus && (
        <div className={`card card-pad border ${
          ddosStatus.level === 'critical'
            ? 'border-err-500/50 bg-err-500/5'
            : ddosStatus.level === 'warning'
              ? 'border-warn-500/40 bg-warn-500/5'
              : 'border-brand-500/20'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                ddosStatus.level === 'critical'
                  ? 'bg-err-500/15 text-err-300'
                  : ddosStatus.level === 'warning'
                    ? 'bg-warn-500/15 text-warn-300'
                    : 'bg-brand-500/10 text-brand-300'
              }`}>
                <Activity size={18} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">Analyse réseau</h2>
                <p className="mt-1 text-xs text-ink-300">{ddosStatus.summary}</p>
                <p className="mt-1 text-[11px] text-ink-400">
                  Cette analyse détecte les anomalies sans bloquer le trafic. Les alertes Discord suivent la configuration dans Paramètres &gt; Alertes Discord.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="chip bg-ink-800 text-ink-200">↓ {ddosStatus.rxMbps.toFixed(1)} Mbps</span>
              <span className="chip bg-ink-800 text-ink-200">SYN_RECV {ddosStatus.synRecvConnections}</span>
              <span className={`chip ${
                ddosStatus.detected
                  ? 'bg-err-500/15 text-err-300'
                  : 'bg-brand-500/10 text-brand-300'
              }`}>
                {ddosStatus.detected ? 'Anomalie détectée' : 'Trafic normal'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Global Traffic Interactive Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Trafic réseau global</h2>
              <p className="text-xs text-ink-400">Débit instantané mesuré en temps réel (survol + zoom)</p>
            </div>
            <div className="flex gap-4 font-mono text-xs">
              <span className="text-brand-300">↓ {fmtMbps(totalRxMbps)}</span>
              <span className="text-accent-400">↑ {fmtMbps(totalTxMbps)}</span>
            </div>
          </div>

          <InteractiveChart
            labels={netLabels}
            series={[
              { id: 'rx', label: 'Reçu (↓)', color: '#10b981', values: netRxHistory },
              { id: 'tx', label: 'Émis (↑)', color: '#0ea5e9', values: netTxHistory },
            ]}
            unit=" Mbps"
            height={176}
          />
        </div>

        <div className="card card-pad">
          <div className="flex items-center gap-2">
            <NetworkIcon size={18} className="text-brand-300" />
            <h2 className="text-sm font-semibold text-white">Totaux & Passerelle</h2>
          </div>

          <div className="mt-4 space-y-3">
            <Total label="Reçu" value={fmtGB(totalRxBytes)} tone="text-brand-300" />
            <Total label="Émis" value={fmtGB(totalTxBytes)} tone="text-accent-400" />
            <Total label="Vitesse lien" value={`${totalSpeed} Mbps`} tone="text-ink-100" />
            <Total
              label="Passerelle par défaut"
              value={gateway.gateway ? `${gateway.gateway} (${gateway.interface ?? ''})` : 'Inconnue'}
              tone="text-ink-200"
            />
          </div>
        </div>
      </div>

      {/* Ping & Latency Diagnostics */}
      <div className="card card-pad space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-accent-500/10 text-accent-400 ring-1 ring-inset ring-accent-500/30">
              <Activity size={17} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Test réseau & Latence Ping</h2>
              <p className="text-xs text-ink-400">
                Mesure de latence en direct vers 1.1.1.1, la passerelle ou un hôte validé
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void executeSinglePing(pingTarget)}
              disabled={pingLoading}
              className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
            >
              <Radar size={13} className={pingLoading ? 'animate-spin text-brand-300' : ''} />
              Tester 1x
            </button>
            <button
              type="button"
              onClick={() => setPingRunning((r) => !r)}
              className={`btn py-1.5 text-xs ${
                pingRunning ? 'border border-warn-500/40 bg-warn-500/15 text-warn-200' : 'btn-primary'
              }`}
            >
              {pingRunning ? <Pause size={13} /> : <Play size={13} />}
              {pingRunning ? 'Arrêter le suivi' : 'Suivi continu (2s)'}
            </button>
          </div>
        </div>

        {/* Target selector */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: '1.1.1.1', label: 'Cloudflare (1.1.1.1)' },
            { id: '8.8.8.8', label: 'Google DNS (8.8.8.8)' },
            ...(gateway.gateway ? [{ id: 'gateway', label: `Passerelle (${gateway.gateway})` }] : []),
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => selectTarget(preset.id)}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs transition ${
                pingTarget === preset.id
                  ? 'bg-brand-500 text-ink-950 font-semibold'
                  : 'border border-ink-700/70 bg-ink-850/50 text-ink-300 hover:text-white'
              }`}
            >
              {preset.label}
            </button>
          ))}

          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (customTarget.trim()) selectTarget(customTarget.trim());
            }}
          >
            <input
              value={customTarget}
              onChange={(e) => setCustomTarget(e.target.value)}
              placeholder="Hôte ou IP (ex: 9.9.9.9)"
              className="input w-44 py-1 font-mono text-xs"
            />
            <button type="submit" className="btn btn-ghost border border-ink-700 py-1 text-xs">
              Ping
            </button>
          </form>
        </div>

        {/* Ping stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2">
            <p className="text-[10px] uppercase text-ink-500">Cible ({pingStats.latest?.method ?? '—'})</p>
            <p className="truncate font-mono text-xs font-semibold text-white">
              {pingStats.latest?.resolvedIp ?? pingTarget}
            </p>
          </div>
          <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2">
            <p className="text-[10px] uppercase text-ink-500">Actuel</p>
            <p
              className={`font-mono text-sm font-semibold ${
                pingStats.latest?.success ? 'text-brand-300' : 'text-err-400'
              }`}
            >
              {pingStats.latest?.latencyMs != null
                ? `${pingStats.latest.latencyMs.toFixed(1)} ms`
                : pingStats.latest
                  ? 'Échec'
                  : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2">
            <p className="text-[10px] uppercase text-ink-500">Min / Moy</p>
            <p className="font-mono text-sm font-semibold text-accent-400">
              {pingStats.min != null && pingStats.avg != null
                ? `${pingStats.min.toFixed(1)} / ${pingStats.avg.toFixed(1)} ms`
                : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2">
            <p className="text-[10px] uppercase text-ink-500">Max</p>
            <p className="font-mono text-sm font-semibold text-warn-300">
              {pingStats.max != null ? `${pingStats.max.toFixed(1)} ms` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2">
            <p className="text-[10px] uppercase text-ink-500">Perte paquets</p>
            <p
              className={`font-mono text-sm font-semibold ${
                pingStats.lossPct > 0 ? 'text-err-400' : 'text-brand-300'
              }`}
            >
              {pingHistory.length > 0 ? `${pingStats.lossPct.toFixed(0)}%` : '—'}
            </p>
          </div>
        </div>

        {pingStats.latest && !pingStats.latest.success && pingStats.latest.error && (
          <div className="rounded-lg border border-err-500/30 bg-err-500/10 px-3 py-2 text-xs text-err-300">
            {pingStats.latest.error}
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
              color: '#0ea5e9',
              values: pingHistory.map((p) => (p.success && p.latencyMs != null ? p.latencyMs : null)),
            },
          ]}
          unit=" ms"
          height={156}
          emptyText="Cliquez sur « Tester 1x » ou « Suivi continu » pour mesurer la latence réseau."
        />
      </div>

      {/* Listening Ports Table */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <Server size={16} className="text-brand-300" />
            <h2 className="text-sm font-semibold text-white">Ports ouverts en écoute</h2>
            <span className="rounded-md bg-ink-800 px-2 py-0.5 font-mono text-[10px] text-ink-400">
              {portsSource === 'ss' ? 'ss -tulpn' : '/proc/net'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-ink-700/70 bg-ink-900/70 p-0.5 text-[11px]">
              {(['all', 'tcp', 'udp'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProtoFilter(p)}
                  className={`rounded-md px-2.5 py-0.5 uppercase font-mono transition ${
                    protoFilter === p ? 'bg-brand-500 text-ink-950 font-semibold' : 'text-ink-400 hover:text-white'
                  }`}
                >
                  {p === 'all' ? 'Tous' : p}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-500" />
              <input
                value={portSearch}
                onChange={(e) => setPortSearch(e.target.value)}
                placeholder="Port, processus, PID…"
                className="input w-44 py-1 pl-8 text-xs"
              />
            </div>

            <button
              type="button"
              onClick={() => void loadPorts()}
              disabled={loadingPorts}
              className="btn btn-ghost border border-ink-700 py-1 text-xs"
            >
              <RefreshCw size={13} className={loadingPorts ? 'animate-spin text-brand-300' : ''} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase text-ink-400">
                <th className="px-4 py-2.5">Protocole</th>
                <th className="px-4 py-2.5">Port</th>
                <th className="px-4 py-2.5">Adresse d&apos;écoute</th>
                <th className="px-4 py-2.5">Processus</th>
                <th className="px-4 py-2.5 text-right">PID</th>
                <th className="px-4 py-2.5 text-right">Exposition</th>
              </tr>
            </thead>
            <tbody>
              {filteredPorts.map((p, idx) => {
                const isLocalOnly = p.localAddress === '127.0.0.1' || p.localAddress === '::1';
                return (
                  <tr key={`${p.protocol}-${p.localAddress}-${p.port}-${idx}`} className="table-row-hover border-b border-ink-800/60">
                    <td className="px-4 py-2.5">
                      <span
                        className={`chip py-0.5 font-mono text-[10px] uppercase ring-1 ring-inset ${
                          p.protocol.startsWith('tcp')
                            ? 'bg-accent-500/10 text-accent-300 ring-accent-500/30'
                            : 'bg-warn-500/10 text-warn-300 ring-warn-500/30'
                        }`}
                      >
                        {p.protocol}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-sm font-semibold text-white">{p.port}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-ink-300">{p.localAddress}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-brand-300">{p.process}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-ink-400">{p.pid ?? '—'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span
                        className={`chip py-0.5 text-[10px] ring-1 ring-inset ${
                          isLocalOnly
                            ? 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                            : 'bg-warn-500/10 text-warn-300 ring-warn-500/30'
                        }`}
                      >
                        {isLocalOnly ? 'Local uniquement' : 'Réseau (0.0.0.0/::)'}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {!loadingPorts && filteredPorts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-ink-400">
                    Aucun port en écoute trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interfaces table */}
      <div className="card overflow-hidden">
        <div className="border-b border-ink-700/60 px-4 py-3">
          <h2 className="text-sm font-semibold text-white">Interfaces réseau</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase text-ink-400">
                <th className="px-4 py-3">Interface</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">MAC</th>
                <th className="px-4 py-3">État</th>
                <th className="px-4 py-3 text-right">Débit</th>
                <th className="px-4 py-3 text-right">Reçu</th>
                <th className="px-4 py-3 text-right">Émis</th>
              </tr>
            </thead>

            <tbody>
              {network.map((n) => (
                <tr key={n.name} className="table-row-hover border-b border-ink-800/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {n.status === 'up' ? (
                        <Wifi size={15} className="text-brand-300" />
                      ) : (
                        <WifiOff size={15} className="text-err-400" />
                      )}
                      <span className="font-mono text-ink-100">{n.name}</span>
                    </div>
                  </td>

                  <td className="px-4 py-3 font-mono text-xs text-ink-200">{n.ip}</td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-400">{n.mac}</td>

                  <td className="px-4 py-3">
                    <span
                      className={`chip text-[10px] ring-1 ring-inset ${
                        n.status === 'up'
                          ? 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                          : 'bg-err-500/10 text-err-400 ring-err-500/30'
                      }`}
                    >
                      {n.status.toUpperCase()}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-right font-mono text-xs">
                    <span className="text-brand-300">↓ {fmtMbps(n.rxMbps)}</span>
                    <span className="mx-1 text-ink-600">/</span>
                    <span className="text-accent-400">↑ {fmtMbps(n.txMbps)}</span>
                  </td>

                  <td className="px-4 py-3 text-right font-mono text-xs text-brand-300">
                    {fmtGB(n.rxBytes)}
                  </td>

                  <td className="px-4 py-3 text-right font-mono text-xs text-accent-400">
                    {fmtGB(n.txBytes)}
                  </td>
                </tr>
              ))}

              {network.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-400">
                    En attente des données du WebSocket…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone: string }) {
  return (
    <div className="card card-pad">
      <p className="text-xs uppercase text-ink-400">{label}</p>
      <p className={`mt-2 font-mono text-xl font-semibold ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-ink-500">{sub}</p>
    </div>
  );
}

function Total({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="flex justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5 text-sm">
      <span className="text-ink-300">{label}</span>
      <span className={`font-mono font-semibold ${tone}`}>{value}</span>
    </div>
  );
}
