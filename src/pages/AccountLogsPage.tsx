import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  getAccountCommandsSnapshot,
  getAccounts,
  getWsUrl,
  type AccountItem,
} from '../lib/apiService';
import { t } from '../lib/i18n';
import { filterLogs, toLogLines, type LogFilter, type LogLine } from '../lib/logs';
import { useMonitor } from '../lib/MonitorContext';
import { LogRows, LogToolbar } from '../components/LogList';
import { Button, IconButton, Notice, Select, Switch } from '../components/ui';

export function AccountLogsPage() {
  const { activeNodeId } = useMonitor();
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [accountsError, setAccountsError] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [showSystem, setShowSystem] = useState(false);
  const [selected, setSelected] = useState<string>('');

  const [logs, setLogs] = useState<LogLine[]>([]);
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(false);
  const [logsError, setLogsError] = useState(false);

  const [filter, setFilter] = useState<LogFilter>('all');
  const [query, setQuery] = useState('');
  const [paused, setPaused] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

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
            setLogs(toLogLines(Array.isArray(payload.logs) ? payload.logs : []));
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
            setLogs(toLogLines(payload.logs));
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
  const lines = filterLogs(logs, filter, query);
  const noAccount = accountsError ? t('accountLogs.couldNotLoadTheAccounts') : t('accountLogs.loadingAccounts');

  const systemToggle = (
    <label className="flex shrink-0 cursor-pointer items-center gap-2.5 text-sm text-fg-2">
      {t('common.system')}
      <Switch checked={showSystem} onChange={setShowSystem} label={t('accountLogs.showSystemAccounts')} />
    </label>
  );

  return (
    <>
      {accessDenied && (
        <Notice band tone="warn" icon={ShieldAlert} title={t('accountLogs.accessToAccountsBlocked')}>
          {t('accountLogs.thisRemoteNodeIsIn')}
        </Notice>
      )}

      <div className="lg:grid lg:min-h-full lg:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="gutter flex items-center gap-4 border-b border-line py-3.5 lg:hidden">
          <Select
            className="min-w-0 flex-1"
            aria-label={t('accountLogs.displayedAccount')}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {visibleAccounts.length === 0 && <option value="">{noAccount}</option>}
            {visibleAccounts.map((a) => (
              <option key={a.username} value={a.username}>
                {a.username} ({a.uid})
              </option>
            ))}
          </Select>
          {systemToggle}
        </div>
        <div className="hidden border-r border-line lg:block">
          <div className="sticky top-0 max-h-[calc(100dvh-6.5rem)] overflow-y-auto">
            <div className="flex h-[4rem] items-center justify-between gap-3 border-b border-line pl-7 pr-4">
              <span className="text-sm font-medium">
                {visibleAccounts.length > 0
                  ? t('accountLogs.account', { count: visibleAccounts.length })
                  : t('accountLogs.accounts')}
              </span>
              {systemToggle}
            </div>
            <ul className="p-3">
              {visibleAccounts.map((a) => {
                const active = selected === a.username;
                return (
                  <li key={a.username}>
                    <button
                      type="button"
                      onClick={() => setSelected(a.username)}
                      aria-pressed={active}
                      title={a.home ? `${a.home} · ${a.shell ?? ''}` : undefined}
                      className={`flex h-9 w-full items-center justify-between gap-3 rounded-lg px-4 text-left transition-colors ${
                        active ? 'bg-fg/[0.09] font-semibold' : 'text-fg-2 hover:bg-fg/[0.05] hover:text-fg'
                      }`}
                    >
                      <span className="truncate">{a.username}</span>
                      <span className={`text-xs font-normal ${active ? 'text-fg-2' : 'text-fg-3'}`}>{a.uid}</span>
                    </button>
                  </li>
                );
              })}
              {visibleAccounts.length === 0 && <li className="px-4 py-6 text-sm text-fg-2">{noAccount}</li>}
            </ul>
          </div>
        </div>

        <div className="min-w-0">
          <LogToolbar
            stacked
            filter={filter}
            onFilter={setFilter}
            query={query}
            onQuery={setQuery}
            summary={
              selected ? (
                <>
                  <span className="font-semibold text-fg">{selected}</span> :{' '}
                  {t('common.entry', { count: lines.length })},{' '}
                  {paused ? t('common.streamPaused') : t('common.liveStream')}
                  {source && ` ${t('common.source', { source })}`}
                </>
              ) : (
                t('accountLogs.noAccountSelected')
              )
            }
            actions={
              <>
                <Button icon={paused ? Play : Pause} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
                  {paused ? t('common.resume') : t('common.pause')}
                </Button>
                <IconButton
                  icon={RefreshCw}
                  label={t('accountLogs.refresh')}
                  loading={loading}
                  disabled={!selected}
                  onClick={() => setRefreshKey((k) => k + 1)}
                />
              </>
            }
          />
          <LogRows
            lines={lines}
            empty={
              logsError
                ? t('accountLogs.streamConnectionLostRetrying')
                : loading
                  ? t('accountLogs.loadingCommands')
                  : logs.length === 0
                    ? t('accountLogs.noCommandsForThisAccount')
                    : t('common.noMatchingEntries')
            }
          />
        </div>
      </div>
    </>
  );
}
