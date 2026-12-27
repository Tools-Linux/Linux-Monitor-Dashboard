import {
  Activity,
  ArrowUpCircle,
  Blocks,
  Box,
  Cpu,
  CircuitBoard,
  Clock3,
  FileClock,
  Gauge,
  HardDrive,
  ListTree,
  MemoryStick,
  Network,
  ScrollText,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  UserSearch,
} from 'lucide-react';
import type { Route } from '../lib/router';
import { useMonitor } from '../lib/MonitorContext';
import { PANEL_VERSION } from '../lib/apiService';
import { usageTone } from '../lib/format';

interface SidebarProps {
  route: Route;
  navigate: (r: Route) => void;
}

const NAV: Array<{ id: Route; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: "Vue d'ensemble", icon: <Activity size={18} /> },
  { id: 'nodes', label: 'Serveurs / Nodes', icon: <Server size={18} /> },
  { id: 'cpu', label: 'Processeur', icon: <Cpu size={18} /> },
  { id: 'memory', label: 'Mémoire RAM', icon: <MemoryStick size={18} /> },
  { id: 'gpu', label: 'Carte graphique', icon: <CircuitBoard size={18} /> },
  { id: 'disks', label: 'Disques', icon: <HardDrive size={18} /> },
  { id: 'network', label: 'Réseau', icon: <Network size={18} /> },
  { id: 'services', label: 'Services', icon: <ShieldCheck size={18} /> },
  { id: 'processes', label: 'Processus', icon: <ListTree size={18} /> },
  { id: 'logs', label: 'Journaux', icon: <ScrollText size={18} /> },
  { id: 'accountLogs', label: 'Logs comptes', icon: <UserSearch size={18} /> },
  { id: 'audit', label: "Journal d'audit", icon: <FileClock size={18} /> },
  { id: 'modules', label: 'Modules', icon: <Blocks size={18} /> },
  { id: 'settings', label: 'Paramètres', icon: <Settings size={18} /> },
];

const MODULE_NAV_META: Record<string, { route: Route; label: string; icon: React.ReactNode }> = {
  'ssh-monitor': {
    route: 'ssh-monitor',
    label: 'SSH Monitor',
    icon: <Shield size={18} />,
  },
  'backup-restore': {
    route: 'backup-restore',
    label: 'Linux-Monitor Backup',
    icon: <HardDrive size={18} />,
  },
  'system-updates': {
    route: 'system-updates',
    label: 'System Updates',
    icon: <Clock3 size={18} />,
  },
  'docker-monitor': {
    route: 'docker-monitor',
    label: 'Docker',
    icon: <Box size={18} />,
  },
  speedtest: {
    route: 'speedtest',
    label: 'Speedtest',
    icon: <Gauge size={18} />,
  },
};

export function Sidebar({ route, navigate }: SidebarProps) {
  const { cpu, memory, disk, gpu, status, versionInfo, modules, nodes, activeNodeId, selectNode } = useMonitor();

  const cpuPct = cpu?.usage ?? 0;
  const memPct = memory?.usage ?? 0;
  const diskPct = disk?.usage ?? 0;
  const hostname = cpu?.host || 'Connexion…';

  const hasUpdate = Boolean(versionInfo?.dashboard.updateAvailable || versionInfo?.api.updateAvailable);
  const installedModules = modules.filter((m) => m.installed && m.id in MODULE_NAV_META);
  const hasModuleUpdate = installedModules.some((m) => m.updateAvailable);

  const statusDot =
    status === 'connected'
      ? 'bg-brand-500'
      : status === 'connecting'
        ? 'bg-warn-500 animate-pulseSoft'
        : 'bg-err-500';

  const widgets = [
    { name: 'CPU', icon: Cpu, value: cpuPct },
    { name: 'RAM', icon: Activity, value: memPct },
    { name: 'DISK', icon: HardDrive, value: diskPct },
  ];

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-ink-700/60 bg-ink-900/50 p-4 md:flex">
      <div className="flex items-center gap-3 px-2 py-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-white/20">
          <img src="/logo-icon.png" alt="Tools-Linux" className="h-full w-full object-contain" />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">Linux-Monitor</p>
          <p className="flex items-center gap-1.5 truncate text-[11px] text-ink-400">
            <span className={`dot shrink-0 ${statusDot}`} />
            <span className="truncate">{hostname}</span>
          </p>
        </div>
      </div>

      {nodes.length > 0 && (
        <div className="mt-2 px-1">
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-ink-500">
            Serveur actif
          </label>
          <select
            value={activeNodeId ?? 'local'}
            onChange={(e) => selectNode(e.target.value === 'local' ? null : e.target.value)}
            className="w-full rounded-xl border border-ink-700/80 bg-ink-950/80 px-2.5 py-1.5 text-xs font-medium text-ink-100 outline-none focus:border-brand-500/60"
          >
            <option value="local">Serveur local (Master)</option>
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name} ({n.group})
              </option>
            ))}
          </select>
        </div>
      )}

      <nav className="mt-4 flex flex-col gap-1 overflow-y-auto pr-1">
        {NAV.filter((item) => item.id !== 'gpu' || gpu?.available).map((item) => (
          <button
            key={item.id}
            onClick={() => navigate(item.id)}
            className={`nav-link justify-between ${route === item.id ? 'nav-link-active' : ''}`}
          >
            <span className="flex items-center gap-3">
              <span className={route === item.id ? 'text-brand-300' : 'text-ink-400'}>{item.icon}</span>
              {item.label}
            </span>
            {item.id === 'modules' && hasModuleUpdate && (
              <span className="rounded-full bg-warn-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-warn-300">
                MAJ
              </span>
            )}
          </button>
        ))}

        {installedModules.length > 0 && (
          <div className="mt-4 border-t border-ink-800/80 pt-3">
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-ink-500">
              Modules installés
            </p>
            <div className="flex flex-col gap-1">
              {installedModules.map((mod) => {
                const meta = MODULE_NAV_META[mod.id];
                const isActive = route === meta.route;
                return (
                  <button
                    key={mod.id}
                    onClick={() => navigate(meta.route)}
                    className={`nav-link justify-between ${isActive ? 'nav-link-active' : ''}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className={isActive ? 'text-brand-300' : 'text-ink-400'}>{meta.icon}</span>
                      {meta.label}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {mod.updateAvailable && (
                        <span className="rounded-full bg-warn-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-warn-300">
                          MAJ
                        </span>
                      )}
                      <span
                        className={`dot ${mod.running ? 'bg-brand-500' : 'bg-ink-500'}`}
                        title={mod.running ? 'Actif' : 'Arrêté'}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <div className="mt-auto space-y-3 pt-3">
        {widgets.map(({ name, icon: Icon, value }) => {
          const tone = usageTone(value).bar;
          const clamped = Math.min(100, Math.max(0, value));

          return (
            <div className="card p-3" key={name}>
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-ink-300">
                  <Icon size={12} />
                  {name}
                </span>

                <span className="font-mono text-ink-100">{value.toFixed(1)}%</span>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                <div
                  className={`h-full rounded-full ${tone} transition-all duration-500`}
                  style={{ width: `${clamped}%` }}
                />
              </div>
            </div>
          );
        })}

        <button
          onClick={() => navigate('settings')}
          className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left font-mono text-[10px] text-ink-400 transition hover:bg-ink-800/60 hover:text-ink-200"
          title="Voir les versions et mises à jour"
        >
          <span>
            Panel {PANEL_VERSION}
            {versionInfo?.api.current ? ` · API ${versionInfo.api.current}` : ''}
          </span>
          {hasUpdate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-warn-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-warn-300 ring-1 ring-inset ring-warn-500/30">
              <ArrowUpCircle size={10} /> MAJ
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
