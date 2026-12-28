import type { ReactNode } from 'react';
import { ArrowUpCircle } from 'lucide-react';
import { PANEL_VERSION } from '../lib/apiService';
import { t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { MODULE_ROUTES, NAV_GROUPS, navIcon, navLabel } from '../lib/nav';
import type { Hue } from '../lib/palette';
import type { Route } from '../lib/router';
import { TickMeter } from './Meters';
import { Select, Status, Tag } from './ui';

export function Brand() {
  const { cpu, status } = useMonitor();
  const tone = status === 'connected' ? 'ok' : status === 'connecting' ? 'warn' : 'crit';
  return (
    <div className="flex items-center gap-3">
      <img src="/logo-icon-dark.png" alt="Tools-Linux" className="h-9 w-9 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold leading-tight [font-stretch:108%]">Linux-Monitor</p>
        <Status tone={tone} pulse={status === 'connecting'} className="max-w-full text-sm text-fg-2">
          {cpu?.host || t('common.connecting')}
        </Status>
      </div>
    </div>
  );
}

export function ServerSelect() {
  const { nodes, activeNodeId, selectNode } = useMonitor();
  if (nodes.length === 0) return null;
  return (
    <Select
      aria-label={t('common.displayedServer')}
      value={activeNodeId ?? 'local'}
      onChange={(e) => selectNode(e.target.value === 'local' ? null : e.target.value)}
    >
      <option value="local">{t('common.localServerMaster')}</option>
      {nodes.map((n) => (
        <option key={n.id} value={n.id}>
          {n.name} ({n.group})
        </option>
      ))}
    </Select>
  );
}

function NavLink({
  id,
  active,
  onSelect,
  children,
}: {
  id: Route;
  active: boolean;
  onSelect?: () => void;
  children?: ReactNode;
}) {
  const Icon = navIcon(id);
  return (
    <a
      href={`#/${id}`}
      onClick={onSelect}
      aria-current={active ? 'page' : undefined}
      className={`group flex h-10 items-center gap-2.5 rounded-lg px-2.5 transition-colors md:h-[33px] ${
        active ? 'bg-fg/[0.09] font-semibold text-fg' : 'font-medium text-fg-2 hover:bg-fg/[0.05] hover:text-fg'
      }`}
    >
      <Icon size={17} strokeWidth={1.9} className={`shrink-0 ${active ? '' : 'text-fg-3 group-hover:text-fg-2'}`} />
      <span className="min-w-0 flex-1 truncate">{navLabel(id)}</span>
      {children}
    </a>
  );
}

function NavGauge({ value, hue }: { value: number; hue: Hue }) {
  return (
    <span className="flex items-center gap-2">
      <span className="block w-7">
        <TickMeter value={value} hue={hue} className="h-2.5" />
      </span>
      <span className="w-8 text-right text-sm font-medium text-fg-2">{Math.round(value)}%</span>
    </span>
  );
}

export function NavList({ route, onSelect }: { route: Route; onSelect?: () => void }) {
  const { cpu, memory, disk, gpu, modules, auth } = useMonitor();
  const installed = modules.filter((m) => m.installed && MODULE_ROUTES.includes(m.id as Route));

  const trailing: Partial<Record<Route, ReactNode>> = {
    cpu: cpu && <NavGauge value={cpu.usage} hue="cpu" />,
    memory: memory && <NavGauge value={memory.usage} hue="mem" />,
    disks: disk && <NavGauge value={disk.usage} hue="disk" />,
    modules: installed.some((m) => m.updateAvailable) && <Tag tone="warn">{t('common.updateTag')}</Tag>,
  };

  return (
    <nav aria-label={t('nav.panelPages')} className="space-y-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.id ?? 'home'}>
          {group.id && <p className="mb-1 px-2.5 text-xs font-medium text-fg-3">{t(`navGroup.${group.id}`)}</p>}
          {group.items
            .filter((id) => (id !== 'gpu' || gpu?.available) && (id !== 'admin' || auth.role === 'admin'))
            .map((id) => (
              <NavLink key={id} id={id} active={route === id} onSelect={onSelect}>
                {trailing[id]}
              </NavLink>
            ))}
        </div>
      ))}

      {installed.length > 0 && (
        <div>
          <p className="mb-1 px-2.5 text-xs font-medium text-fg-3">{t('nav.installedModules')}</p>
          {installed.map((m) => (
            <NavLink key={m.id} id={m.id as Route} active={route === m.id} onSelect={onSelect}>
              {m.updateAvailable && <Tag tone="warn">{t('common.updateTag')}</Tag>}
              <span
                title={m.running ? t('nav.running') : t('common.stopped')}
                className={`mr-1 h-2 w-2 rounded-full ${m.running ? 'bg-ok' : 'bg-line-strong'}`}
              >
                <span className="sr-only">{m.running ? t('nav.runningLower') : t('nav.stoppedLower')}</span>
              </span>
            </NavLink>
          ))}
        </div>
      )}
    </nav>
  );
}

export function VersionLink({ onSelect }: { onSelect?: () => void }) {
  const { versionInfo } = useMonitor();
  const outdated = Boolean(versionInfo?.dashboard.updateAvailable || versionInfo?.api.updateAvailable);
  return (
    <a
      href="#/settings/updates"
      onClick={onSelect}
      title={t('nav.viewVersionsAndUpdates')}
      className="inline-flex items-center gap-2 whitespace-nowrap transition-colors hover:text-fg"
    >
      Panel {PANEL_VERSION}
      {versionInfo?.api.current ? ` · API ${versionInfo.api.current}` : ''}
      {outdated && (
        <span className="inline-flex items-center gap-1 font-medium text-warn-ink">
          <ArrowUpCircle size={13} /> {t('common.updateTag')}
        </span>
      )}
    </a>
  );
}
