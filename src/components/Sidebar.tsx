import {
  Activity,
  Cpu,
  HardDrive,
  ListTree,
  Network,
  ScrollText,
  Settings,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { Route } from '../lib/router';
import { useMonitor } from '../lib/MonitorContext';
import { usageTone } from '../lib/format';

interface SidebarProps {
  route: Route;
  navigate: (r: Route) => void;
}

const NAV: Array<{ id: Route; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: "Vue d'ensemble", icon: <Activity size={18} /> },
  { id: 'services', label: 'Services', icon: <ShieldCheck size={18} /> },
  { id: 'disks', label: 'Disques', icon: <HardDrive size={18} /> },
  { id: 'processes', label: 'Processus', icon: <ListTree size={18} /> },
  { id: 'network', label: 'Réseau', icon: <Network size={18} /> },
  { id: 'logs', label: 'Journaux', icon: <ScrollText size={18} /> },
  { id: 'settings', label: 'Paramètres', icon: <Settings size={18} /> },
];

export function Sidebar({ route, navigate }: SidebarProps) {
  const { cpu, memory, disk, status } = useMonitor();

  const cpuPct = cpu?.usage ?? 0;
  const memPct = memory?.usage ?? 0;
  const diskPct = disk?.usage ?? 0;
  const hostname = cpu?.host || 'Connexion…';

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
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/10 ring-1 ring-inset ring-brand-500/30">
          <Terminal className="text-brand-300" size={20} />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">Linux-Monitor</p>
          <p className="flex items-center gap-1.5 truncate text-[11px] text-ink-400">
            <span className={`dot shrink-0 ${statusDot}`} />
            <span className="truncate">{hostname}</span>
          </p>
        </div>
      </div>

      <nav className="mt-4 flex flex-col gap-1">
        {NAV.map((item) => (
          <button
            key={item.id}
            onClick={() => navigate(item.id)}
            className={`nav-link ${route === item.id ? 'nav-link-active' : ''}`}
          >
            <span className={route === item.id ? 'text-brand-300' : 'text-ink-400'}>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="mt-auto space-y-3">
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

        <p className="px-2 text-[10px] text-ink-500">Linux-Monitor v1.0</p>
      </div>
    </aside>
  );
}
