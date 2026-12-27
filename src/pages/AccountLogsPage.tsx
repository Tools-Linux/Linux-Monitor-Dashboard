import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RefreshCw, ShieldAlert, User } from 'lucide-react';
import {
  getAccountCommandsSnapshot,
  getAccounts,
  getWsUrl,
  type AccountItem,
  type ApiLogEntry,
} from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';

type LogLevel = 'info' | 'warn' | 'error' | 'debug';
type Filter = 'all' | LogLevel;

const levelMeta: Record<LogLevel, { cls: string; dot: string; label: string }> = {
  info: { cls: 'text-brand-300', dot: 'bg-brand-500', label: 'INFO' },
  warn: { cls: 'text-warn-400', dot: 'bg-warn-500', label: 'WARN' },
  error: { cls: 'text-err-400', dot: 'bg-err-500', label: 'ERR' },
  debug: { cls: 'text-ink-400', dot: 'bg-ink-500', label: 'DBG' },
};

type UiLogEntry = {
  id: string;
  date: string;
  time: string;
  level: LogLevel;
  unit: string;
  message: string;
};

function normalizeLevel(value: string): LogLevel {
  const level = (value ?? '').toLowerCase();
  if (level === 'info' || level === 'warn' || level === 'error' || level === 'debug') return level;
  if (level === 'warning') return 'warn';
  if (level === 'err' || level === 'fatal' || level === 'crit') return 'error';
  return 'info';
}

function splitTimestamp(timestamp: string) {
  const date = new Date(timestamp);
  if (!Number.isNaN(date.getTime())) {
    const iso = date.toISOString();
    return { date: iso.substring(0, 10), time: iso.substring(11, 19) };
  }
  const match = /\d{2}:\d{2}:\d{2}/.exec(timestamp);
  return { date: '', time: match ? match[0] : timestamp };
}

function mapLogs(rawLogs: ApiLogEntry[]): UiLogEntry[] {
  return rawLogs.map((log, idx) => {
    const ts = splitTimestamp(String(log.timestamp ?? ''));
    return {
      id: `${idx}-${log.timestamp ?? ''}-${(log.message ?? '').slice(0, 24)}`,
      date: ts.date,
      time: ts.time,
      level: normalizeLevel(String(log.level ?? 'info')),
      unit:
        log.pid && log.pid !== '-'
          ? `${log.service ?? 'system'} (pid:${log.pid})`
          : String(log.service ?? 'system'),
      message: String(log.message ?? ''),
    };
  });
}

export function AccountLogsPage() {
  const { activeNodeId } = useMonitor();
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [accountsError, setAccountsError] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [showSystem, setShowSystem] = useState(false);
  const [selected, setSelected] = useState<string>('');

  const [logs, setLogs] = useState<UiLogEntry[]>([]);
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(false);
  const [logsError, setLogsError] = useState(false);

  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [paused, setPaused] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Liste des comptes de la machine (rechargée à chaque changement de node)
  useEffect(() => {
    const controller = new AbortController();
    setAccounts([]);
    setSelected('');
    setLogs([]);
    setAccessDenied(false);
    setAccountsError(false);
    getAccounts(controller.signal)
      .then((res) => {
        const list = Array.isArray(res.accounts) ? res.accounts : [];
        setAccounts(list);
        setAccountsError(false);
        setSelected(list.find((a) => !a.isSystem)?.username || list[0]?.username || '');
      })
      .catch((err) => {
        if (err instanceof Error && err.message === 'HTTP 403') setAccessDenied(true);
        else setAccountsError(true);
      });
    return () => controller.abort();
  }, [activeNodeId]);

  // Commandes du compte sélectionné : WebSocket (local) OU polling HTTP (node distant)
  useEffect(() => {
    if (!selected) return;

    if (activeNodeId) {
      let stopped = false;
      setLogs([]);
      setSource('');
      setLogsError(false);
      setLoading(true);

      const loadRemote = () => {
        if (stopped) return;
        getAccountCommandsSnapshot(selected, 200)
          .then((payload) => {
            if (stopped) return;
            setAccessDenied(false);
            setLogsError(false);
            setSource(payload.source ?? '');
            setLogs(mapLogs(Array.isArray(payload.logs) ? payload.logs : []));
            setLoading(false);
          })
          .catch((err) => {
            if (stopped) return;
            setLoading(false);
            if (err instanceof Error && err.message === 'HTTP 403') setAccessDenied(true);
            else setLogsError(true);
          });
      };

      loadRemote();
      const timer = window.setInterval(() => {
        if (!pausedRef.current) loadRemote();
      }, 3500);

      return () => {
        stopped = true;
        window.clearInterval(timer);
      };
    }

    let closed = false;
    let socket: WebSocket | null = null;
    let retryTimer: number | null = null;

    setLogs([]);
    setSource('');
    setLogsError(false);
    setLoading(true);

    const connect = () => {
      if (closed) return;
      try {
        socket = new WebSocket(getWsUrl(`/accounts/${encodeURIComponent(selected)}/commands`));
      } catch {
        retryTimer = window.setTimeout(connect, 3000);
        return;
      }

      socket.onopen = () => setLogsError(false);

      socket.onmessage = (event) => {
        if (pausedRef.current) return;
        try {
          const message = JSON.parse(event.data);
          const payload = message.commands;
          if (message.type === 'commands' && payload && Array.isArray(payload.logs)) {
            setSource(payload.source ?? '');
            setLogs(mapLogs(payload.logs));
            setLoading(false);
          }
        } catch {
          // ignore
        }
      };

      socket.onerror = () => socket?.close();
      socket.onclose = () => {
        if (closed) return;
        setLoading(false);
        setLogsError(true);
        retryTimer = window.setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [selected, refreshKey, activeNodeId]);

  const visibleAccounts = accounts.filter((a) => showSystem || !a.isSystem);

  const filteredLogs = logs.filter((l) => {
    if (filter !== 'all' && l.level !== filter) return false;
    if (query && !`${l.unit} ${l.message}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      {accessDenied && (
        <div className="flex items-center gap-2.5 rounded-xl border border-warn-500/40 bg-warn-500/10 px-4 py-3 text-xs text-warn-200">
          <ShieldAlert size={16} className="shrink-0 text-warn-400" />
          <span>
            Ce node distant est configuré en mode <strong>Lecture seule strict</strong> : l&apos;accès aux comptes et à l&apos;historique des commandes est bloqué.
          </span>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
      {/* Comptes */}
      <div className="card h-fit overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-700/60 px-4 py-2.5 text-xs text-ink-400">
          <span>{visibleAccounts.length} comptes</span>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showSystem}
              onChange={(e) => setShowSystem(e.target.checked)}
              className="accent-brand-500"
            />
            Système
          </label>
        </div>

        <div className="flex flex-col gap-1 p-2" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
          {visibleAccounts.map((a) => {
            const active = selected === a.username;
            return (
              <button
                key={a.username}
                onClick={() => setSelected(a.username)}
                className={`nav-link ${active ? 'nav-link-active' : ''}`}
                title={a.home ? `${a.home} · ${a.shell ?? ''}` : undefined}
              >
                <span className={active ? 'text-brand-300' : 'text-ink-400'}>
                  <User size={16} />
                </span>
                <span className="min-w-0 flex-1 truncate text-left">{a.username}</span>
                <span className="font-mono text-[10px] text-ink-500">{a.uid}</span>
              </button>
            );
          })}

          {visibleAccounts.length === 0 && (
            <p className="py-6 text-center text-xs text-ink-400">
              {accountsError ? 'Impossible de charger les comptes.' : 'Chargement des comptes…'}
            </p>
          )}
        </div>
      </div>

      {/* Logs */}
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'info', 'warn', 'error', 'debug'] as Filter[]).map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`chip ring-1 ring-inset transition ${
                  active
                    ? 'bg-ink-700 text-white ring-ink-500'
                    : 'bg-ink-850/50 text-ink-300 ring-ink-700 hover:text-white'
                }`}
              >
                {f !== 'all' && <span className={`dot ${levelMeta[f].dot}`} />}
                {f === 'all' ? 'Tous' : levelMeta[f].label}
              </button>
            );
          })}

          {source && (
            <span className="chip bg-ink-850/70 text-[11px] text-ink-400 ring-1 ring-inset ring-ink-700">
              Source : {source}
            </span>
          )}

          <div className="ml-auto flex items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer les journaux…"
              className="input w-56 py-1.5"
            />

            <button onClick={() => setPaused((p) => !p)} className="btn btn-ghost">
              {paused ? <Play size={15} /> : <Pause size={15} />}
              {paused ? 'Reprendre' : 'Pause'}
            </button>

            <button
              onClick={() => setRefreshKey((k) => k + 1)}
              className="btn btn-ghost"
              title="Rafraîchir"
              disabled={!selected}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div className="card overflow-hidden" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
          <div className="sticky top-0 border-b border-ink-700/60 bg-ink-900/95 px-4 py-2.5 text-xs text-ink-400 backdrop-blur-sm">
            {selected ? (
              <>
                <span className="font-semibold text-ink-200">{selected}</span> · {filteredLogs.length} entrées ·{' '}
                {paused ? 'flux en pause' : 'flux en direct'}
              </>
            ) : (
              'Aucun compte sélectionné'
            )}
          </div>

          <div className="divide-y divide-ink-800/40 font-mono text-xs">
            {filteredLogs.map((l) => {
              const m = levelMeta[l.level];
              return (
                <div key={l.id} className="table-row-hover flex items-start gap-3 px-4 py-2.5">
                  <span className="shrink-0 text-ink-500" title={l.date}>
                    {l.time}
                  </span>
                  <span className={`w-14 shrink-0 ${m.cls}`}>
                    <span className={`dot ${m.dot} mr-1.5 align-middle`} />
                    {m.label}
                  </span>
                  <span className="w-40 shrink-0 truncate text-ink-400" title={l.unit}>
                    {l.unit}
                  </span>
                  <span className="break-all text-ink-100">{l.message}</span>
                </div>
              );
            })}

            {filteredLogs.length === 0 && (
              <p className="py-10 text-center font-sans text-sm text-ink-400">
                {logsError
                  ? 'Connexion au flux perdue, nouvelle tentative…'
                  : loading
                    ? 'Chargement des commandes…'
                    : logs.length === 0
                      ? 'Aucune commande pour ce compte.'
                      : 'Aucune entrée ne correspond.'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
