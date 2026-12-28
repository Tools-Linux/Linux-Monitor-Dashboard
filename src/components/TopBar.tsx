import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  LogOut,
  Monitor,
  NotebookText,
  RefreshCw,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { t, useT } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { getServerNote } from '../lib/apiService';
import type { Route } from '../lib/router';
import { ServerNoteCard } from './ServerNoteCard';
import { IconButton } from './ui';

interface TopBarProps {
  title: string;
  subtitle?: string;
  navigate: (r: Route) => void;
  onOpenNocMode: () => void;
}

interface SearchResult {
  id: string;
  kind: string;
  title: string;
  meta: string;
  route: Route;
}

const getServiceState = (): Record<string, string> => ({
  active: t('common.active'),
  inactive: t('common.inactive'),
  failed: t('common.failed'),
});

function QuickSearch({ navigate }: { navigate: (r: Route) => void }) {
  const t = useT();
  const { services, processes } = useMonitor();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]');
      if (e.key !== '/' || typing || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matches: SearchResult[] = [];

    for (const s of services?.list ?? []) {
      if (matches.length >= 4) break;
      if (s.name.toLowerCase().includes(q) || (s.description ?? '').toLowerCase().includes(q)) {
        matches.push({
          id: `svc-${s.name}`,
          kind: t('common.service'),
          title: s.name,
          meta: getServiceState()[s.state] ?? s.state,
          route: 'services',
        });
      }
    }
    for (const p of processes?.processes ?? []) {
      if (matches.length >= 8) break;
      if (String(p.pid).includes(q) || p.command.toLowerCase().includes(q) || p.user.toLowerCase().includes(q)) {
        matches.push({
          id: `proc-${p.pid}`,
          kind: t('common.process'),
          title: p.command,
          meta: `PID ${p.pid} · ${p.cpu.toFixed(1)}% CPU`,
          route: 'processes',
        });
      }
    }
    return matches;
  }, [t, query, services, processes]);

  const choose = (item: SearchResult | undefined) => {
    if (!item) return;
    navigate(item.route);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const showList = open && query.trim().length > 0;

  return (
    <div className="relative hidden lg:block">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-3" />
      <input
        ref={inputRef}
        value={query}
        role="combobox"
        aria-expanded={showList}
        aria-controls="recherche-resultats"
        aria-label={t('shell.searchForAServiceOr')}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelected(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setSelected((i) => Math.max(0, Math.min(results.length - 1, i + step)));
          } else if (e.key === 'Enter') choose(results[selected]);
          else if (e.key === 'Escape') inputRef.current?.blur();
        }}
        className="input w-60 pl-9 pr-9 xl:w-80"
        placeholder={t('shell.servicePidCommand')}
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line-strong px-1.5 font-sans text-xs text-fg-3">
        /
      </kbd>

      {showList && (
        <div id="recherche-resultats" role="listbox" className="popover absolute right-0 mt-2 w-[26rem] overflow-hidden p-1.5">
          {results.length === 0 ? (
            <p className="px-3 py-3 text-sm text-fg-2">{t('shell.noResultsFor', { query })}</p>
          ) : (
            results.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={i === selected}
                // onMouseDown passe avant la perte du focus, qui ferme la liste
                onMouseDown={() => choose(item)}
                onMouseEnter={() => setSelected(i)}
                className={`flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2 text-left ${
                  i === selected ? 'bg-fg/[0.08]' : ''
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{item.title}</span>
                  <span className="block text-sm text-fg-2">{item.meta}</span>
                </span>
                <span className="shrink-0 text-xs text-fg-2">{item.kind}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function PopoverButton({
  icon,
  label,
  open,
  onToggle,
  onClose,
  dot,
  closeOutside = true,
  children,
}: {
  icon: LucideIcon;
  label: string;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  dot?: string | null;
  closeOutside?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onDown = (e: PointerEvent) => {
      if (closeOutside && e.target instanceof Node && !ref.current?.contains(e.target)) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open, onClose, closeOutside]);

  return (
    <div ref={ref} className="sm:relative">
      <span className="relative block">
        <IconButton
          icon={icon}
          label={label}
          aria-expanded={open}
          onClick={onToggle}
          className={open ? 'bg-fg/[0.09] text-fg' : ''}
        />
        {dot && (
          <span
            className={`pointer-events-none absolute right-[7px] top-[7px] h-2 w-2 rounded-full ring-2 ring-sheet ${dot}`}
          />
        )}
      </span>
      {open && (
        <div className="popover absolute inset-x-3 top-full mt-1 overflow-hidden sm:inset-x-auto sm:right-0 sm:mt-2 sm:w-96">
          {children}
        </div>
      )}
    </div>
  );
}

export function TopBar({ title, subtitle, navigate, onOpenNocMode }: TopBarProps) {
  const { activeNodeId, isRefreshing, refreshNow, alerts, auth, logoutUser } = useMonitor();
  const [panel, setPanel] = useState<'alerts' | 'note' | null>(null);
  const [hasNote, setHasNote] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getServerNote(controller.signal)
      .then((res) => setHasNote(Boolean(res.content?.trim()) || (res.entriesCount ?? 0) > 0))
      .catch(() => setHasNote(false));
    return () => controller.abort();
  }, [activeNodeId]);

  const toggle = (name: 'alerts' | 'note') => setPanel((p) => (p === name ? null : name));
  const alertDot = alerts.some((a) => a.level === 'critical') ? 'bg-crit' : alerts.length > 0 ? 'bg-warn' : null;

  return (
    <header className="relative z-20 flex h-16 shrink-0 items-center gap-4 border-b border-line pl-[1.125rem] pr-2.5 md:pl-7 md:pr-5">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-xl font-semibold leading-6">{title}</h1>
        {subtitle && <p className="truncate text-sm text-fg-2">{subtitle}</p>}
      </div>

      <QuickSearch navigate={navigate} />

      <div className="flex items-center gap-0.5">
        <IconButton
          icon={RefreshCw}
          label={t('shell.refreshNow')}
          onClick={() => void refreshNow()}
          disabled={isRefreshing}
          className={`hidden sm:inline-flex ${isRefreshing ? '[&>svg]:animate-spin' : ''}`}
        />
        <PopoverButton
          icon={NotebookText}
            label={hasNote ? t('shell.opsLogWithNotes') : t('shell.opsLog')}
          open={panel === 'note'}
          onToggle={() => toggle('note')}
          onClose={() => setPanel(null)}
          dot={hasNote ? 'bg-fg' : null}
          closeOutside={false} // une note en cours de saisie serait perdue
        >
          <ServerNoteCard onClose={() => setPanel(null)} onHasNoteChange={setHasNote} />
        </PopoverButton>
        <IconButton
          icon={Monitor}
          label={t('shell.monitoringScreenTvOrSecond')}
          onClick={onOpenNocMode}
          className="hidden sm:inline-flex"
        />
        <PopoverButton
          icon={Bell}
          label={alerts.length > 0 ? t('shell.alertsActive', { count: alerts.length }) : t('shell.alertsNone')}
          open={panel === 'alerts'}
          onToggle={() => toggle('alerts')}
          onClose={() => setPanel(null)}
          dot={alertDot}
        >
          <div className="flex items-center justify-between border-b border-line-strong py-3 pl-4 pr-4">
            <p className="font-semibold">
              {t('shell.activeAlerts')} <span className="ml-1 text-fg-2">{alerts.length}</span>
            </p>
            <a href="#/settings/discord" className="link text-sm" onClick={() => setPanel(null)}>
              {t('shell.adjustThresholds')}
            </a>
          </div>
          {alerts.length === 0 ? (
            <p className="flex items-center gap-2.5 px-4 py-5 text-fg-2">
              <CheckCircle2 size={17} className="shrink-0 text-ok" />
              {t('common.allIndicatorsAreBelowTheir')}
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {alerts.map((a) => (
                <li key={a.id} className="flex gap-3 border-t border-line-strong px-4 py-3 first:border-t-0">
                  <AlertTriangle
                    size={17}
                    className={`mt-0.5 shrink-0 ${a.level === 'critical' ? 'text-crit' : 'text-warn'}`}
                  />
                  <div>
                    <p className="font-medium">{a.title}</p>
                    <p className="text-sm text-fg-2">{a.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </PopoverButton>
        {auth.enabled && (
          <IconButton
            icon={LogOut}
            label={t('shell.logOut', { username: auth.username ?? 'admin' })}
            onClick={() => void logoutUser()}
            className="hidden sm:inline-flex"
          />
        )}
      </div>
    </header>
  );
}
