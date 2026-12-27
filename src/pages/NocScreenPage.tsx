import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  MemoryStick,
  Minimize2,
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
          {probedNodes.length > 0 && (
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
    </div>
  );
}
