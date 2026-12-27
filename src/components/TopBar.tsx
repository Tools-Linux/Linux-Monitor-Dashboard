import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  FileDown,
  LogOut,
  Maximize2,
  Minimize2,
  RefreshCw,
  Search,
  StickyNote,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { getServerNote } from '../lib/apiService';
import { exportHealthReport } from '../lib/healthReport';
import { fmtMbps } from '../lib/format';
import type { Route } from '../lib/router';
import { ServerNoteCard } from './ServerNoteCard';

interface TopBarProps {
  title: string;
  subtitle?: string;
  navigate: (r: Route) => void;
  nocMode: boolean;
  onToggleNocMode: () => void;
}

export function TopBar({ title, subtitle, navigate, nocMode, onToggleNocMode }: TopBarProps) {
  const {
    status,
    cpu,
    memory,
    disk,
    gpu,
    info,
    network,
    versionInfo,
    activeNode,
    activeNodeId,
    totalRxMbps,
    totalTxMbps,
    isRefreshing,
    refreshNow,
    alerts,
    services,
    processes,
    auth,
    logoutUser,
  } = useMonitor();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [hasNote, setHasNote] = useState(false);
  const [exporting, setExporting] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    getServerNote(controller.signal)
      .then((res) => setHasNote(Boolean(res.content?.trim())))
      .catch(() => setHasNote(false));
    return () => controller.abort();
  }, [activeNodeId]);

  async function handleExport(format: 'pdf' | 'md' | 'json') {
    setExporting(true);
    setExportOpen(false);
    try {
      await exportHealthReport(
        {
          serverLabel: activeNode?.name || cpu?.host || 'Master',
          cpu,
          memory,
          disk,
          gpu,
          info,
          network,
          services,
          alerts,
          versionInfo,
        },
        format
      );
    } finally {
      setExporting(false);
    }
  }

  const load = cpu?.load ?? [0, 0, 0];
  const coreCount = cpu?.core || 4;
  const loadState =
    status !== 'connected'
      ? 'offline'
      : load[0] > coreCount * 1.2
        ? 'critical'
        : load[0] > coreCount * 0.75
          ? 'warn'
          : 'ok';

  const dot =
    loadState === 'offline'
      ? 'bg-ink-500'
      : loadState === 'critical'
        ? 'bg-err-500'
        : loadState === 'warn'
          ? 'bg-warn-500'
          : 'bg-brand-500';

  const statusLabel =
    loadState === 'offline'
      ? status === 'connecting'
        ? 'Connexion…'
        : 'Hors ligne'
      : loadState === 'critical'
        ? 'Critique'
        : loadState === 'warn'
          ? 'Charge élevée'
          : 'Opérationnel';

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const matches: Array<{ id: string; kind: 'Service' | 'Processus'; title: string; meta: string; route: Route }> = [];

    for (const s of services?.list ?? []) {
      if (s.name.toLowerCase().includes(q) || (s.description ?? '').toLowerCase().includes(q)) {
        matches.push({
          id: `svc-${s.name}`,
          kind: 'Service',
          title: s.name,
          meta: s.state,
          route: 'services',
        });
      }
      if (matches.length >= 4) break;
    }

    for (const p of processes?.processes ?? []) {
      if (String(p.pid).includes(q) || p.command.toLowerCase().includes(q) || p.user.toLowerCase().includes(q)) {
        matches.push({
          id: `proc-${p.pid}`,
          kind: 'Processus',
          title: p.command,
          meta: `PID ${p.pid} · ${p.cpu.toFixed(1)}% CPU`,
          route: 'processes',
        });
      }
      if (matches.length >= 8) break;
    }

    return matches;
  }, [query, services, processes]);

  return (
    <header className="sticky top-0 z-20 border-b border-ink-700/60 bg-ink-950/75 backdrop-blur-md">
      <div className="flex items-center gap-4 px-5 py-4">
        <div className="flex items-center gap-3 md:hidden">
          <div className="grid h-9 w-9 place-items-center overflow-hidden rounded-lg bg-white p-1 shadow-sm ring-1 ring-white/20">
            <img src="/logo-icon.png" alt="Tools-Linux" className="h-full w-full object-contain" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-white">{title}</h1>
          {subtitle && <p className="truncate text-xs text-ink-400">{subtitle}</p>}
        </div>

        <div className="hidden items-center gap-2 lg:flex" ref={searchRef}>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={15} />
            <input
              value={query}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setSearchOpen(false), 180)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              className="input w-64 py-1.5 pl-9 pr-3"
              placeholder="Rechercher un service, PID…"
            />

            {searchOpen && query.trim().length > 0 && (
              <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-2xl">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-ink-400">Aucun résultat pour « {query} »</p>
                ) : (
                  <div className="divide-y divide-ink-800">
                    {searchResults.map((item) => (
                      <button
                        key={item.id}
                        onMouseDown={() => {
                          navigate(item.route);
                          setQuery('');
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition hover:bg-ink-800"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink-100">{item.title}</p>
                          <p className="text-[11px] text-ink-400">{item.meta}</p>
                        </div>
                        <span className="shrink-0 rounded-md bg-ink-800 px-2 py-0.5 text-[10px] text-brand-300">
                          {item.kind}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="hidden items-center gap-4 px-2 text-xs text-ink-300 md:flex">
          <div className="flex items-center gap-1.5">
            <span className={`dot ${dot} animate-pulseSoft`} />
            <span className="font-medium text-ink-100">{statusLabel}</span>
          </div>
          <div className="h-4 w-px bg-ink-700" />
          <div className="font-mono">
            Load <span className="text-ink-100">{load[0].toFixed(2)}</span> · {load[1].toFixed(2)} · {load[2].toFixed(2)}
          </div>
          <div className="h-4 w-px bg-ink-700" />
          <div className="font-mono">
            ↓ {fmtMbps(totalRxMbps)} · ↑ {fmtMbps(totalTxMbps)}
          </div>
        </div>

        <button
          onClick={() => void refreshNow()}
          disabled={isRefreshing}
          className="btn btn-ghost"
          title="Rafraîchir maintenant"
        >
          <RefreshCw size={15} className={isRefreshing ? 'animate-spin text-brand-300' : ''} />
        </button>

        {/* Bloc-notes du serveur */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNoteOpen((prev) => !prev);
              setExportOpen(false);
              setNotifOpen(false);
            }}
            className={`btn btn-ghost relative ${noteOpen ? 'text-brand-300' : ''}`}
            title="Bloc-notes du serveur"
          >
            <StickyNote size={15} />
            {hasNote && (
              <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-brand-400" />
            )}
          </button>

          {noteOpen && (
            <div className="absolute right-0 mt-2 w-96 max-w-[92vw] overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-2xl">
              <ServerNoteCard onClose={() => setNoteOpen(false)} onHasNoteChange={setHasNote} />
            </div>
          )}
        </div>

        {/* Export Rapport de santé (MD / JSON) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setExportOpen((prev) => !prev);
              setNoteOpen(false);
              setNotifOpen(false);
            }}
            disabled={exporting}
            className="btn btn-ghost"
            title="Exporter un rapport de santé (PDF / Markdown / JSON)"
          >
            <FileDown size={15} />
          </button>
          {exportOpen && (
            <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 py-1 shadow-2xl">
              <p className="border-b border-ink-800 px-3.5 py-2 text-[11px] font-semibold text-ink-300">
                Rapport de santé
              </p>
              <button
                type="button"
                onClick={() => void handleExport('pdf')}
                className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs text-ink-100 hover:bg-ink-800"
              >
                <span>Exporter en PDF</span>
                <span className="font-mono text-[10px] text-err-300">.pdf</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExport('md')}
                className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs text-ink-100 hover:bg-ink-800"
              >
                <span>Télécharger Markdown</span>
                <span className="font-mono text-[10px] text-brand-300">.md</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExport('json')}
                className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs text-ink-100 hover:bg-ink-800"
              >
                <span>Télécharger JSON</span>
                <span className="font-mono text-[10px] text-accent-300">.json</span>
              </button>
            </div>
          )}
        </div>

        {/* Mode plein écran / Mur de supervision (NOC) */}
        <button
          type="button"
          onClick={onToggleNocMode}
          className={`btn btn-ghost ${nocMode ? 'text-brand-300' : ''}`}
          title={nocMode ? 'Quitter le mode plein écran (NOC)' : 'Mode plein écran / Mur de supervision (NOC)'}
        >
          {nocMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>

        <div className="relative">
          <button
            onClick={() => setNotifOpen((prev) => !prev)}
            className="btn btn-ghost relative"
            title="Alertes système"
          >
            <Bell size={15} />
            {alerts.length > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-err-500" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-2xl">
              <div className="flex items-center justify-between border-b border-ink-800 px-4 py-2.5">
                <span className="text-xs font-semibold text-white">Alertes actives ({alerts.length})</span>
                <button
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('settings');
                  }}
                  className="text-[11px] text-brand-300 hover:underline"
                >
                  Seuils
                </button>
              </div>
              {alerts.length === 0 ? (
                <div className="flex items-center gap-2 px-4 py-4 text-xs text-ink-300">
                  <CheckCircle2 size={15} className="text-brand-400" />
                  Tous les indicateurs sont dans les seuils normaux.
                </div>
              ) : (
                <div className="divide-y divide-ink-800">
                  {alerts.map((a) => (
                    <div key={a.id} className="flex items-start gap-2.5 px-4 py-3 text-xs">
                      <AlertTriangle
                        size={15}
                        className={`mt-0.5 shrink-0 ${a.level === 'critical' ? 'text-err-400' : 'text-warn-400'}`}
                      />
                      <div>
                        <p className="font-medium text-ink-100">{a.title}</p>
                        <p className="text-ink-400">{a.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {auth.enabled && (
          <button
            onClick={() => void logoutUser()}
            className="btn btn-ghost text-xs text-ink-300 hover:text-err-300"
            title={`Déconnexion (${auth.username ?? 'admin'})`}
          >
            <LogOut size={15} />
          </button>
        )}
      </div>
    </header>
  );
}
