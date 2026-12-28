import { useEffect, useRef, useState } from 'react';
import { Pause, Play, ShieldAlert, Trash2 } from 'lucide-react';
import { getLogsSnapshot, getWsUrl } from '../lib/apiService';
import { t } from '../lib/i18n';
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
        <Notice band tone="warn" icon={ShieldAlert} title={t('logs.accessToLogsBlocked')}>
          {t('logs.thisRemoteNodeIsIn')}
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
              {t('common.entry', { count: lines.length })}, {paused ? t('common.streamPaused') : t('common.liveStream')}
              {source && ` ${t('common.source', { source })}`}
            </>
          }
          actions={
            <>
              <Button icon={paused ? Play : Pause} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
                {paused ? t('common.resume') : t('common.pause')}
              </Button>
              <IconButton icon={Trash2} label={t('logs.clearTheView')} onClick={() => setLogs([])} />
            </>
          }
        />
        <LogRows
          lines={lines}
          empty={logs.length === 0 ? t('logs.waitingForSystemLogs') : t('common.noMatchingEntries')}
        />
      </div>
    </>
  );
}
