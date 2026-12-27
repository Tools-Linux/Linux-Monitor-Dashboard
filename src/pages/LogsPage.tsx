import { useEffect, useRef, useState } from 'react';
import { Pause, Play, ShieldAlert, Trash2 } from 'lucide-react';
import { getLogsSnapshot, getWsUrl } from '../lib/apiService';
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

function extractTime(timestamp: string) {
  const date = new Date(timestamp);
  if (!Number.isNaN(date.getTime())) return date.toISOString().substring(11, 19);
  const match = /\d{2}:\d{2}:\d{2}/.exec(timestamp);
  return match ? match[0] : timestamp;
}

function mapApiLogs(rawLogs: any[]): UiLogEntry[] {
  return rawLogs.map((log, idx) => ({
    id: `${idx}-${log.timestamp ?? ''}-${(log.message ?? '').slice(0, 24)}`,
    time: extractTime(String(log.timestamp ?? '')),
    level: normalizeLevel(String(log.level ?? 'info')),
    unit: log.pid && log.pid !== '-' ? `${log.service ?? 'system'} (pid:${log.pid})` : String(log.service ?? 'system'),
    message: String(log.message ?? ''),
  }));
}

export function LogsPage() {
  const { activeNodeId } = useMonitor();
  const [filter, setFilter] = useState<Filter>('all');
  const [paused, setPaused] = useState(false);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<string>('');
  const [logs, setLogs] = useState<UiLogEntry[]>([]);
  const [accessDenied, setAccessDenied] = useState(false);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Initial REST load (re-runs whenever activeNodeId changes)
  useEffect(() => {
    const controller = new AbortController();
    setLogs([]);
    setSource('');
    setAccessDenied(false);
    getLogsSnapshot(120, controller.signal)
      .then((res) => {
        if (res.source) setSource(res.source);
        if (Array.isArray(res.logs)) setLogs(mapApiLogs(res.logs));
      })
      .catch((err) => {
        if (err instanceof Error && err.message === 'HTTP 403') setAccessDenied(true);
      });
    return () => controller.abort();
  }, [activeNodeId]);

  // Persistent WebSocket (local) OR HTTP polling (remote Node proxy)
  useEffect(() => {
    if (activeNodeId) {
      let stopped = false;
      const timer = window.setInterval(() => {
        if (stopped || pausedRef.current) return;
        getLogsSnapshot(120)
          .then((res) => {
            if (stopped) return;
            setAccessDenied(false);
            if (res.source) setSource(res.source);
            if (Array.isArray(res.logs)) setLogs(mapApiLogs(res.logs));
          })
          .catch((err) => {
            if (!stopped && err instanceof Error && err.message === 'HTTP 403') setAccessDenied(true);
          });
      }, 3000);
      return () => {
        stopped = true;
        window.clearInterval(timer);
      };
    }

    let closed = false;
    let socket: WebSocket | null = null;
    let retryTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      try {
        socket = new WebSocket(getWsUrl('/logs'));
      } catch {
        retryTimer = window.setTimeout(connect, 3000);
        return;
      }

      socket.onmessage = (event) => {
        if (pausedRef.current) return;
        try {
          const message = JSON.parse(event.data);
          const payload = message.logs;
          if (message.type === 'logs' && payload && Array.isArray(payload.logs)) {
            if (payload.source) setSource(payload.source);
            setLogs(mapApiLogs(payload.logs));
          }
        } catch {
          // ignore
        }
      };

      socket.onerror = () => socket?.close();
      socket.onclose = () => {
        if (closed) return;
        retryTimer = window.setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [activeNodeId]);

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
            Ce node distant est configuré en mode <strong>Lecture seule strict</strong> : l&apos;accès aux journaux système est bloqué. Passez le node en <strong>Contrôle complet</strong> si vous souhaitez consulter ses journaux.
          </span>
        </div>
      )}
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

          <button onClick={() => setLogs([])} className="btn btn-ghost" title="Vider la vue">
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="card overflow-hidden" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
        <div className="sticky top-0 border-b border-ink-700/60 bg-ink-900/95 px-4 py-2.5 text-xs text-ink-400 backdrop-blur-sm">
          {filteredLogs.length} entrées · {paused ? 'flux en pause' : 'flux en direct'}
        </div>

        <div className="divide-y divide-ink-800/40 font-mono text-xs">
          {filteredLogs.map((l) => {
            const m = levelMeta[l.level];
            return (
              <div key={l.id} className="table-row-hover flex items-start gap-3 px-4 py-2.5">
                <span className="shrink-0 text-ink-500">{l.time}</span>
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
              {logs.length === 0 ? 'En attente des journaux système…' : 'Aucune entrée ne correspond.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
