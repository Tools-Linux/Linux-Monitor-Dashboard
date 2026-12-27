import { useEffect, useRef, useState } from 'react';
import { Pause, Play, ShieldAlert, Trash2 } from 'lucide-react';
import { count } from '../lib/format';
import { getLogsSnapshot, getWsUrl } from '../lib/apiService';
import { filterLogs, toLogLines, type LogFilter, type LogLine } from '../lib/logs';
import { useMonitor } from '../lib/MonitorContext';
import { LogRows, LogToolbar } from '../components/LogList';
import { Button, IconButton, Notice } from '../components/ui';

export function LogsPage() {
  const { activeNodeId } = useMonitor();
  const [filter, setFilter] = useState<LogFilter>('all');
  const [paused, setPaused] = useState(false);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<string>('');
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [accessDenied, setAccessDenied] = useState(false);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const controller = new AbortController();
    setLogs([]);
    setSource('');
    setAccessDenied(false);
    getLogsSnapshot(120, controller.signal)
      .then((res) => {
        if (res.source) setSource(res.source);
        if (Array.isArray(res.logs)) setLogs(toLogLines(res.logs));
      })
      .catch((err) => {
        if (err instanceof Error && err.message === 'HTTP 403') setAccessDenied(true);
      });
    return () => controller.abort();
  }, [activeNodeId]);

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
            if (Array.isArray(res.logs)) setLogs(toLogLines(res.logs));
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
            setLogs(toLogLines(payload.logs));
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

  const lines = filterLogs(logs, filter, query);

  return (
    <>
      {accessDenied && (
        <Notice band tone="warn" icon={ShieldAlert} title="Accès aux journaux bloqué">
          Ce node distant est en mode Lecture seule strict. Passez-le en Contrôle complet pour consulter ses journaux.
        </Notice>
      )}
      <div>
        <LogToolbar
          filter={filter}
          onFilter={setFilter}
          query={query}
          onQuery={setQuery}
          summary={
            <>
              {count(lines.length, 'entrée')}, {paused ? 'flux en pause' : 'flux en direct'}
              {source && ` · source : ${source}`}
            </>
          }
          actions={
            <>
              <Button icon={paused ? Play : Pause} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
                {paused ? 'Reprendre' : 'Pause'}
              </Button>
              <IconButton icon={Trash2} label="Vider la vue" onClick={() => setLogs([])} />
            </>
          }
        />
        <LogRows
          lines={lines}
          empty={logs.length === 0 ? 'En attente des journaux système…' : 'Aucune entrée ne correspond.'}
        />
      </div>
    </>
  );
}
