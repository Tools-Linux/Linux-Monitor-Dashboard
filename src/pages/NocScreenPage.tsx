import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  LayoutGrid,
  MemoryStick,
  Minimize2,
  Monitor,
  Network,
  Server,
  ShieldCheck,
  Thermometer,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { InteractiveChart } from '../components/Charts';
import { getNodes, type NodeSummary } from '../lib/apiService';
import { fmtBytes, fmtMbps, usageTone } from '../lib/format';
import { useMonitor } from '../lib/MonitorContext';

interface NocScreenPageProps {
  onExit: () => void;
}

export function NocScreenPage({ onExit }: NocScreenPageProps) {
  const {
    status,
    cpu,
    memory,
    disk,
    info,
    services,
    processes,
    alerts,
    cpuHistory,
    memHistory,
    netRxHistory,
    netTxHistory,
    totalRxMbps,
    totalTxMbps,
    nodes,
    activeNodeId,
    activeNode,
    selectNode,
  } = useMonitor();

  const [clock, setClock] = useState(() => new Date());
  const [probedNodes, setProbedNodes] = useState<NodeSummary[]>(nodes);
  const [nocView, setNocView] = useState<'single' | 'wall'>('single');

  // Horloge en direct chaque seconde
  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Sondage périodique des nodes distants pour le mur NOC (toutes les 20s)
  useEffect(() => {
    let stopped = false;
    const probe = () => {
      getNodes(true)
        .then((list) => {
          if (!stopped) setProbedNodes(list);
        })
        .catch(() => {});
    };
    probe();
    const id = window.setInterval(probe, 20000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, []);

  const cpuPct = cpu?.usage ?? 0;
  const ramPct = memory?.usage ?? 0;
  const diskPct = disk?.usage ?? 0;
  const load = cpu?.load ?? [0, 0, 0];

  const cpuTone = usageTone(cpuPct);
  const ramTone = usageTone(ramPct);
  const diskTone = usageTone(diskPct);

  const failedServices = useMemo(
    () => (services?.list ?? []).filter((s) => s.state === 'failed'),
    [services]
  );

  const topProcs = useMemo(
    () => (processes?.processes ?? []).slice(0, 5),
    [processes]
  );

  const perfLabels = useMemo(
    () => cpuHistory.map((_, i) => `-${Math.max(0, (cpuHistory.length - 1 - i) * 2)}s`),
    [cpuHistory]
  );

  const netLabels = useMemo(
    () => netRxHistory.map((_, i) => `-${Math.max(0, (netRxHistory.length - 1 - i) * 2)}s`),
    [netRxHistory]
  );

  const netMax = useMemo(
    () => Math.max(1, ...netRxHistory, ...netTxHistory) * 1.15,
    [netRxHistory, netTxHistory]
  );

  const serverTitle = activeNode?.name || cpu?.host || 'Linux-Monitor';

  return (
    <div className="flex min-h-screen flex-col justify-between gap-4 bg-ink-950 p-4 text-ink-100 md:p-6">
      {/* Top NOC Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink-800 bg-ink-900/80 px-5 py-3.5">
        <div className="flex items-center gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1 shadow-sm">
            <img src="/logo-icon.png" alt="Tools-Linux" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-white">{serverTitle}</h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  status === 'connected'
                    ? 'bg-brand-500/15 text-brand-300'
                    : 'bg-err-500/15 text-err-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    status === 'connected' ? 'bg-brand-400 animate-pulseSoft' : 'bg-err-500'
                  }`}
                />
                {status === 'connected' ? 'EN LIGNE' : 'HORS LIGNE'}
              </span>
            </div>
            <p className="font-mono text-xs text-ink-400">
              {cpu?.os || 'Linux'} · Noyau {cpu?.kernel || '—'} · Load {load[0].toFixed(2)} / {load[1].toFixed(2)} /{' '}
              {load[2].toFixed(2)} {info?.time ? `· Uptime ${info.time}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Switcher Vue Serveur / Mur Multi-Nodes */}
          <div className="flex items-center rounded-xl border border-ink-700 bg-ink-950 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setNocView('single')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                nocView === 'single' ? 'bg-brand-500 text-ink-950' : 'text-ink-400 hover:text-white'
              }`}
            >
              <Monitor size={13} />
              Vue Serveur
            </button>
            <button
              type="button"
              onClick={() => setNocView('wall')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                nocView === 'wall' ? 'bg-brand-500 text-ink-950' : 'text-ink-400 hover:text-white'
              }`}
            >
              <LayoutGrid size={13} />
              Mur Multi-Nodes ({probedNodes.length + 1})
            </button>
          </div>

          {nocView === 'single' && probedNodes.length > 0 && (
            <select
              value={activeNodeId ?? 'local'}
              onChange={(e) => selectNode(e.target.value === 'local' ? null : e.target.value)}
              className="rounded-xl border border-ink-700 bg-ink-950 px-3 py-2 text-xs font-medium text-ink-100 outline-none focus:border-brand-500"
            >
              <option value="local">Serveur local (Master)</option>
              {probedNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} ({n.group})
                </option>
              ))}
            </select>
          )}

          <div className="rounded-xl border border-ink-800 bg-ink-950/80 px-3.5 py-1.5 text-right font-mono">
            <p className="text-lg font-bold leading-tight text-white">
              {clock.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
            <p className="text-[10px] text-ink-400">
              {clock.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' })}
            </p>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="btn btn-ghost border border-ink-700 text-xs"
            title="Quitter l'écran de supervision (Échap)"
          >
            <Minimize2 size={15} />
            Quitter
          </button>
        </div>
      </header>

      {/* MODE MUR MULTI-NODES (Tous les serveurs côte à côte) */}
      {nocView === 'wall' ? (
        <div className="flex flex-1 flex-col gap-4">
          {/* Résumé Cluster */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="card p-4">
              <p className="text-[11px] uppercase tracking-wider text-ink-400">Serveurs supervisés</p>
              <p className="mt-1 font-mono text-3xl font-extrabold text-white">{probedNodes.length + 1}</p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] uppercase tracking-wider text-ink-400">En ligne</p>
              <p className="mt-1 font-mono text-3xl font-extrabold text-brand-300">
                {(status === 'connected' ? 1 : 0) + probedNodes.filter((n) => n.status === 'online').length}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] uppercase tracking-wider text-ink-400">Hors ligne</p>
              <p
                className={`mt-1 font-mono text-3xl font-extrabold ${
                  probedNodes.some((n) => n.status !== 'online') ? 'text-err-400' : 'text-ink-400'
                }`}
              >
                {probedNodes.filter((n) => n.status !== 'online').length}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] uppercase tracking-wider text-ink-400">Alertes actives (local)</p>
              <p
                className={`mt-1 font-mono text-3xl font-extrabold ${
                  alerts.length > 0 ? 'text-warn-300' : 'text-brand-300'
                }`}
              >
                {alerts.length}
              </p>
            </div>
          </div>

          {/* Grille murale Master + tous les Nodes */}
          <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {/* Carte Master */}
            <div className="card flex flex-col justify-between border-brand-500/40 p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Server size={16} className="text-brand-300" />
                      <h2 className="text-lg font-bold text-white">{cpu?.host || 'Serveur local'}</h2>
                      <span className="rounded-md bg-brand-500/20 px-2 py-0.5 text-[10px] font-semibold text-brand-300">
                        MASTER
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-ink-400">{cpu?.os || 'Linux'}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/15 px-2.5 py-1 text-xs font-semibold text-brand-300">
                    <Wifi size={12} /> EN LIGNE
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-ink-950/70 p-3">
                    <p className="text-[10px] uppercase text-ink-500">CPU</p>
                    <p className={`mt-1 font-mono text-2xl font-extrabold ${cpuTone.text}`}>{cpuPct.toFixed(0)}%</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800">
                      <div className={`h-full rounded-full ${cpuTone.bar}`} style={{ width: `${Math.min(100, cpuPct)}%` }} />
                    </div>
                  </div>
                  <div className="rounded-xl bg-ink-950/70 p-3">
                    <p className="text-[10px] uppercase text-ink-500">RAM</p>
                    <p className={`mt-1 font-mono text-2xl font-extrabold ${ramTone.text}`}>{ramPct.toFixed(0)}%</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800">
                      <div className={`h-full rounded-full ${ramTone.bar}`} style={{ width: `${Math.min(100, ramPct)}%` }} />
                    </div>
                  </div>
                  <div className="rounded-xl bg-ink-950/70 p-3">
                    <p className="text-[10px] uppercase text-ink-500">Disque</p>
                    <p className={`mt-1 font-mono text-2xl font-extrabold ${diskTone.text}`}>{diskPct.toFixed(0)}%</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800">
                      <div className={`h-full rounded-full ${diskTone.bar}`} style={{ width: `${Math.min(100, diskPct)}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-ink-800 pt-3 font-mono text-xs text-ink-400">
                <span>↓ {fmtMbps(totalRxMbps)} · ↑ {fmtMbps(totalTxMbps)}</span>
                <button
                  type="button"
                  onClick={() => {
                    selectNode(null);
                    setNocView('single');
                  }}
                  className="rounded-lg bg-brand-500/15 px-3 py-1 font-sans text-xs font-semibold text-brand-300 hover:bg-brand-500/25"
                >
                  Zoomer →
                </button>
              </div>
            </div>

            {/* Cartes des Nodes distants */}
            {probedNodes.map((n) => {
              const online = n.status === 'online';
              const nCpu = n.cpuUsage ?? 0;
              const nRam = n.memoryUsage ?? 0;
              const nDisk = n.diskUsage ?? 0;
              const nCpuTone = usageTone(nCpu);
              const nRamTone = usageTone(nRam);
              const nDiskTone = usageTone(nDisk);

              return (
                <div
                  key={n.id}
                  className={`card flex flex-col justify-between p-5 ${
                    online ? 'border-ink-700/80' : 'border-err-500/50 bg-err-500/5'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="truncate text-lg font-bold text-white">{n.name}</h2>
                          <span className="rounded-md bg-ink-800 px-2 py-0.5 text-[10px] text-ink-300">
                            {n.group}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-ink-400">
                          {n.hostname || n.url} · {n.os || 'Linux'}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          online ? 'bg-brand-500/15 text-brand-300' : 'bg-err-500/20 text-err-300'
                        }`}
                      >
                        {online ? <Wifi size={12} /> : <WifiOff size={12} />}
                        {online ? `${n.latencyMs ?? 0} ms` : 'HORS LIGNE'}
                      </span>
                    </div>

                    {online ? (
                      <div className="mt-5 grid grid-cols-3 gap-3">
                        <div className="rounded-xl bg-ink-950/70 p-3">
                          <p className="text-[10px] uppercase text-ink-500">CPU</p>
                          <p className={`mt-1 font-mono text-2xl font-extrabold ${nCpuTone.text}`}>{nCpu.toFixed(0)}%</p>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800">
                            <div className={`h-full rounded-full ${nCpuTone.bar}`} style={{ width: `${Math.min(100, nCpu)}%` }} />
                          </div>
                        </div>
                        <div className="rounded-xl bg-ink-950/70 p-3">
                          <p className="text-[10px] uppercase text-ink-500">RAM</p>
                          <p className={`mt-1 font-mono text-2xl font-extrabold ${nRamTone.text}`}>{nRam.toFixed(0)}%</p>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800">
                            <div className={`h-full rounded-full ${nRamTone.bar}`} style={{ width: `${Math.min(100, nRam)}%` }} />
                          </div>
                        </div>
                        <div className="rounded-xl bg-ink-950/70 p-3">
                          <p className="text-[10px] uppercase text-ink-500">Disque</p>
                          <p className={`mt-1 font-mono text-2xl font-extrabold ${nDiskTone.text}`}>{nDisk.toFixed(0)}%</p>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800">
                            <div className={`h-full rounded-full ${nDiskTone.bar}`} style={{ width: `${Math.min(100, nDisk)}%` }} />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-5 rounded-xl border border-err-500/30 bg-err-500/10 p-4 text-xs text-err-200">
                        {n.error || 'Serveur injoignable.'}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-ink-800 pt-3 font-mono text-xs text-ink-400">
                    <span>API {n.apiVersion || '—'}</span>
                    <button
                      type="button"
                      disabled={!online}
                      onClick={() => {
                        selectNode(n.id);
                        setNocView('single');
                      }}
                      className="rounded-lg bg-brand-500/15 px-3 py-1 font-sans text-xs font-semibold text-brand-300 hover:bg-brand-500/25 disabled:opacity-40"
                    >
                      Zoomer →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
      {/* 4 Big NOC KPI Tiles */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* CPU */}
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-ink-400">
            <span className="flex items-center gap-2 font-semibold">
              <Cpu size={16} className="text-brand-300" /> Processeur
            </span>
            {cpu?.tempCpu != null && (
              <span className="flex items-center gap-1 font-mono text-warn-300">
                <Thermometer size={14} /> {cpu.tempCpu.toFixed(0)}°C
              </span>
            )}
          </div>
          <p className={`mt-2 font-mono text-5xl font-extrabold tracking-tight ${cpuTone.text}`}>
            {cpuPct.toFixed(1)}<span className="text-2xl">%</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-800">
            <div className={`h-full rounded-full transition-all duration-500 ${cpuTone.bar}`} style={{ width: `${Math.min(100, cpuPct)}%` }} />
          </div>
          <p className="mt-2 truncate font-mono text-xs text-ink-400">
            {cpu?.core ?? 0} cœurs · {cpu?.processes ?? 0} proc · {cpu?.name || 'CPU'}
          </p>
        </div>

        {/* RAM */}
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-ink-400">
            <span className="flex items-center gap-2 font-semibold">
              <MemoryStick size={16} className="text-accent-400" /> Mémoire RAM
            </span>
            <span className="font-mono text-ink-300">
              Swap {memory ? `${(memory.swapUsage ?? 0).toFixed(0)}%` : '—'}
            </span>
          </div>
          <p className={`mt-2 font-mono text-5xl font-extrabold tracking-tight ${ramTone.text}`}>
            {ramPct.toFixed(1)}<span className="text-2xl">%</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-800">
            <div className={`h-full rounded-full transition-all duration-500 ${ramTone.bar}`} style={{ width: `${Math.min(100, ramPct)}%` }} />
          </div>
          <p className="mt-2 font-mono text-xs text-ink-400">
            {memory ? `${fmtBytes(memory.usedGb)} / ${fmtBytes(memory.totalGb)} (${fmtBytes(memory.freeGb)} libres)` : '—'}
          </p>
        </div>

        {/* Disk */}
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-ink-400">
            <span className="flex items-center gap-2 font-semibold">
              <HardDrive size={16} className="text-brand-300" /> Stockage
            </span>
            <span className="font-mono text-ink-300">{disk?.disks.length ?? 0} vol.</span>
          </div>
          <p className={`mt-2 font-mono text-5xl font-extrabold tracking-tight ${diskTone.text}`}>
            {diskPct.toFixed(1)}<span className="text-2xl">%</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-800">
            <div className={`h-full rounded-full transition-all duration-500 ${diskTone.bar}`} style={{ width: `${Math.min(100, diskPct)}%` }} />
          </div>
          <p className="mt-2 font-mono text-xs text-ink-400">
            {disk ? `${fmtBytes(disk.usedGb)} / ${fmtBytes(disk.totalGb)} (${fmtBytes(disk.freeGb)} libres)` : '—'}
          </p>
        </div>

        {/* Network */}
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-ink-400">
            <span className="flex items-center gap-2 font-semibold">
              <Network size={16} className="text-accent-400" /> Trafic Réseau
            </span>
            <Activity size={15} className="text-brand-400" />
          </div>
          <div className="mt-2 space-y-1 font-mono">
            <p className="text-3xl font-extrabold text-brand-300">↓ {fmtMbps(totalRxMbps)}</p>
            <p className="text-2xl font-bold text-accent-400">↑ {fmtMbps(totalTxMbps)}</p>
          </div>
          <p className="mt-2 font-mono text-xs text-ink-400">
            Flux temps réel agrégé (interfaces actives)
          </p>
        </div>
      </section>

      {/* 2 Large Live Charts */}
      <section className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card flex flex-col justify-between p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Charge CPU &amp; Mémoire RAM (Live)</h2>
            <div className="flex gap-3 font-mono text-xs">
              <span className="text-brand-300">● CPU {cpuPct.toFixed(0)}%</span>
              <span className="text-accent-400">● RAM {ramPct.toFixed(0)}%</span>
            </div>
          </div>
          <InteractiveChart
            labels={perfLabels}
            series={[
              { id: 'cpu', label: 'CPU', color: '#34d399', values: cpuHistory },
              { id: 'ram', label: 'RAM', color: '#38bdf8', values: memHistory },
            ]}
            max={100}
            unit="%"
            height={210}
          />
        </div>

        <div className="card flex flex-col justify-between p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Débit Réseau RX / TX (Live)</h2>
            <div className="flex gap-3 font-mono text-xs">
              <span className="text-brand-300">↓ {fmtMbps(totalRxMbps)}</span>
              <span className="text-accent-400">↑ {fmtMbps(totalTxMbps)}</span>
            </div>
          </div>
          <InteractiveChart
            labels={netLabels}
            series={[
              { id: 'rx', label: 'Réception (RX)', color: '#34d399', values: netRxHistory },
              { id: 'tx', label: 'Émission (TX)', color: '#38bdf8', values: netTxHistory },
            ]}
            max={Number(netMax.toFixed(2))}
            unit=" Mbps"
            height={210}
          />
        </div>
      </section>

      {/* Bottom 3-Column Status Strip */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Column 1: Remote Nodes OR Top Processes */}
        <div className="card p-4">
          {probedNodes.length > 0 ? (
            <>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-300">
                  <Server size={14} className="text-brand-300" /> Parc Multi-Node ({probedNodes.length})
                </h3>
                <span className="font-mono text-[11px] text-brand-300">
                  {probedNodes.filter((n) => n.status === 'online').length}/{probedNodes.length} en ligne
                </span>
              </div>
              <div className="space-y-2">
                {probedNodes.slice(0, 5).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => selectNode(n.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                      activeNodeId === n.id
                        ? 'border-brand-500/50 bg-brand-500/10'
                        : 'border-ink-800 bg-ink-950/60 hover:border-ink-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {n.status === 'online' ? (
                        <Wifi size={13} className="text-brand-400" />
                      ) : (
                        <WifiOff size={13} className="text-err-400" />
                      )}
                      <span className="font-semibold text-white">{n.name}</span>
                    </div>
                    <span className="font-mono text-[11px] text-ink-300">
                      {n.status === 'online'
                        ? `CPU ${n.cpuUsage?.toFixed(0) ?? '—'}% · RAM ${n.memoryUsage?.toFixed(0) ?? '—'}% · ${n.latencyMs ?? 0}ms`
                        : 'HORS LIGNE'}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-300">
                <Activity size={14} className="text-brand-300" /> Top 5 Processus
              </h3>
              <div className="space-y-1.5 font-mono text-xs">
                {topProcs.map((p) => (
                  <div
                    key={p.pid}
                    className="flex items-center justify-between rounded-lg bg-ink-950/60 px-2.5 py-1.5"
                  >
                    <span className="truncate text-ink-200">{p.command}</span>
                    <span className="shrink-0 text-brand-300">
                      {p.cpu.toFixed(1)}% CPU · {p.memMB.toFixed(0)} Mo
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Column 2: Services Health */}
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-300">
              <ShieldCheck size={14} className="text-brand-300" /> Services systemd
            </h3>
            <span className="font-mono text-xs text-ink-300">
              {services ? `${services.active} actifs / ${services.total}` : '—'}
            </span>
          </div>
          {failedServices.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-brand-500/30 bg-brand-500/10 p-3.5 text-xs text-brand-200">
              <CheckCircle2 size={18} className="shrink-0 text-brand-400" />
              <span>Aucun service en échec. Tous les démons critiques répondent normalement.</span>
            </div>
          ) : (
            <div className="space-y-1.5">
              {failedServices.slice(0, 5).map((s) => (
                <div
                  key={s.name}
                  className="flex items-center justify-between rounded-lg border border-err-500/30 bg-err-500/10 px-3 py-2 text-xs"
                >
                  <span className="font-mono font-semibold text-err-200">{s.name}</span>
                  <span className="rounded bg-err-500/20 px-1.5 py-0.5 font-mono text-[10px] text-err-300">
                    FAILED
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column 3: Active Alerts */}
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-300">
              <AlertTriangle size={14} className={alerts.length > 0 ? 'text-err-400' : 'text-brand-300'} /> Alertes actives
            </h3>
            <span className="font-mono text-xs text-ink-400">{alerts.length}</span>
          </div>
          {alerts.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-brand-500/30 bg-brand-500/10 p-3.5 text-xs text-brand-200">
              <CheckCircle2 size={18} className="shrink-0 text-brand-400" />
              <span>Tous les indicateurs sont dans les seuils normaux.</span>
            </div>
          ) : (
            <div className="space-y-1.5">
              {alerts.slice(0, 4).map((a) => (
                <div
                  key={a.id}
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    a.level === 'critical'
                      ? 'border-err-500/35 bg-err-500/10 text-err-200'
                      : 'border-warn-500/35 bg-warn-500/10 text-warn-200'
                  }`}
                >
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-[11px] opacity-85">{a.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
