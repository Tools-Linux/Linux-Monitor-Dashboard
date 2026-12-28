import { useCallback, useEffect, useState } from 'react';
import { Blocks, Container, Play, RefreshCw, RotateCw, ScrollText, Square } from 'lucide-react';
import {
  controlDockerContainer,
  getDockerContainerLogs,
  getDockerMonitorDetails,
  type DockerContainerInfo,
  type DockerMonitorDetails,
} from '../lib/apiService';
import { apiText } from '../lib/apiText';
import { t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import type { Route } from '../lib/router';
import { TickMeter } from '../components/Meters';
import {
  Band,
  Button,
  Empty,
  Figure,
  FilterFigure,
  IconButton,
  Loading,
  Modal,
  Notice,
  SearchInput,
  Status,
  type Tone,
} from '../components/ui';

interface DockerMonitorPageProps {
  navigate: (r: Route) => void;
}

const getState = (): Record<string, { label: string; tone: Tone }> => ({
  running: { label: t('docker.running'), tone: 'ok' },
  restarting: { label: t('docker.restarting'), tone: 'warn' },
  paused: { label: t('docker.paused'), tone: 'off' },
  created: { label: t('docker.created'), tone: 'off' },
  exited: { label: t('common.stopped'), tone: 'off' },
  removing: { label: t('docker.removing'), tone: 'warn' },
  dead: { label: t('docker.dead'), tone: 'crit' },
});

export function DockerMonitorPage({ navigate }: DockerMonitorPageProps) {
  const { activeNodeId } = useMonitor();
  const [data, setData] = useState<DockerMonitorDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'running' | 'stopped'>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [logsTarget, setLogsTarget] = useState<DockerContainerInfo | null>(null);
  const [logsContent, setLogsContent] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      const res = await getDockerMonitorDetails(force);
      setData(res);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : t('docker.errorWhileLoadingDocker'),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void load(false);
    const id = window.setInterval(() => void load(false), 6000);
    return () => window.clearInterval(id);
  }, [load, activeNodeId]);

  async function handleAction(c: DockerContainerInfo, action: 'start' | 'stop' | 'restart') {
    setBusyId(`${c.id}-${action}`);
    setFeedback(null);
    try {
      const res = await controlDockerContainer(c.id, action);
      setFeedback({ ok: res.ok, text: res.message });
      await load(false);
    } finally {
      setBusyId(null);
    }
  }

  async function openLogs(c: DockerContainerInfo) {
    setLogsTarget(c);
    setLogsContent('');
    setLoadingLogs(true);
    try {
      const res = await getDockerContainerLogs(c.id, 150);
      setLogsContent(res.logs || res.message || t('docker.noLogsAvailable'));
    } finally {
      setLoadingLogs(false);
    }
  }

  if (loading && !data) return <Loading>{t('docker.loadingContainers')}</Loading>;

  if (data && !data.summary.installed) {
    return (
      <Empty icon={Container} title={t('docker.theDockerModuleIsNot')}>
        <p>{t('docker.installLinuxMonitorDockerFrom')}</p>
        <Button variant="primary" icon={Blocks} className="mt-5" onClick={() => navigate('modules')}>
          {t('common.openModules')}
        </Button>
      </Empty>
    );
  }

  const containers = (data?.containers ?? []).filter((c) => {
    const isRunning = c.state.toLowerCase() === 'running';
    if (filter === 'running' && !isRunning) return false;
    if (filter === 'stopped' && isRunning) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.image.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4" role="group" aria-label={t('docker.filterContainers')}>
        <FilterFigure
          active={filter === 'all'}
          onClick={() => setFilter('all')}
          label={t('docker.allContainers')}
          value={String(data?.total ?? 0)}
        />
        <FilterFigure
          active={filter === 'running'}
          onClick={() => setFilter('running')}
          label={<Status tone="ok">{t('docker.running')}</Status>}
          value={String(data?.running ?? 0)}
        />
        <FilterFigure
          active={filter === 'stopped'}
          onClick={() => setFilter('stopped')}
          label={<Status tone="off">{t('docker.stoppedPlural')}</Status>}
          value={String(data?.stopped ?? 0)}
        />
        <Figure label="Docker Engine" value={data?.dockerVersion ? `v${data.dockerVersion}` : t('common.inactive')} />
      </div>

      {data && !data.dockerAvailable && (
        <Notice band tone="warn" title={t('docker.dockerIsUnavailableOnThis')}>
          {apiText(data, 'dockerError')}
        </Notice>
      )}

      {feedback && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      <Band
        title={t('docker.container', { count: containers.length })}
        flush
        className="pb-0"
        actions={
          <>
            <SearchInput
              className="w-72 max-w-full"
              label={t('docker.filterContainers')}
              value={query}
              onChange={setQuery}
              placeholder={t('docker.nameImageId')}
            />
            <IconButton icon={RefreshCw} label={t('common.refresh')} onClick={() => void load(true)} />
          </>
        }
      >
        <div className="tbl-fit">
          <table className="tbl tbl-stack">
            <thead>
              <tr>
                <th>{t('docker.container2')}</th>
                <th>{t('common.state')}</th>
                <th className="num">CPU</th>
                <th className="num">{t('common.memory')}</th>
                <th>{t('docker.ports')}</th>
                <th className="num">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {containers.map((c) => {
                const running = c.state.toLowerCase() === 'running';
                const state = getState()[c.state.toLowerCase()] ?? { label: c.state, tone: 'off' as Tone };
                const [memUsed, memLimit] = c.memUsage.split('/').map((part) => part.trim());
                return (
                  <tr key={c.id}>
                    <td className="cell-main wide:min-w-44">
                      <p className="font-medium">{c.name}</p>
                      <p className="break-all font-mono text-xs text-fg-2">
                        {c.image} <span className="inline-block text-fg-3">{c.id}</span>
                      </p>
                    </td>
                    <td className="narrow:text-sm">
                      <Status tone={state.tone}>{state.label}</Status>
                      <p className="pl-4 text-xs text-fg-2 narrow:inline narrow:pl-2">{c.status}</p>
                    </td>
                    <td className={`num narrow:text-sm ${running ? '' : 'narrow:hidden'}`}>
                      {running ? (
                        <span className="flex items-center justify-end gap-3 narrow:gap-1.5">
                          <span className="hidden text-fg-2 narrow:inline">CPU</span>
                          <span className="hidden w-16 xl:block">
                            <TickMeter value={parseFloat(c.cpuPerc) || 0} hue="cpu" className="h-2.5" />
                          </span>
                          <span className="font-semibold wide:w-14">{c.cpuPerc}</span>
                        </span>
                      ) : (
                        <span className="text-fg-3">—</span>
                      )}
                    </td>
                    <td className={`num narrow:text-sm ${running ? '' : 'narrow:hidden'}`}>
                      {running ? (
                        <span className="flex items-center justify-end gap-3 narrow:gap-1.5">
                          <span className="hidden text-fg-2 narrow:inline">RAM</span>
                          <span className="hidden w-16 2xl:block">
                            <TickMeter value={parseFloat(c.memPerc) || 0} hue="mem" className="h-2.5" />
                          </span>
                          <span>
                            <span className="font-semibold">{memUsed}</span>
                            {memLimit && (
                              <span className="text-xs text-fg-2 narrow:ml-1.5 wide:block">
                                {t('docker.of', { memLimit })}
                              </span>
                            )}
                          </span>
                        </span>
                      ) : (
                        <span className="text-fg-3">—</span>
                      )}
                    </td>
                    <td
                      className={`truncate font-mono text-xs text-fg-2 wide:max-w-36 2xl:wide:max-w-64 ${c.ports ? '' : 'narrow:hidden'}`}
                      title={c.ports}
                    >
                      {c.ports || '—'}
                    </td>
                    <td className="cell-end whitespace-nowrap py-1 text-right">
                      {!running ? (
                        <IconButton
                          small
                          icon={Play}
                          label={t('docker.start', { name: c.name })}
                          loading={busyId === `${c.id}-start`}
                          disabled={busyId !== null}
                          onClick={() => void handleAction(c, 'start')}
                        />
                      ) : (
                        <>
                          <IconButton
                            small
                            icon={RotateCw}
                            label={t('docker.restart', { name: c.name })}
                            loading={busyId === `${c.id}-restart`}
                            disabled={busyId !== null}
                            onClick={() => void handleAction(c, 'restart')}
                          />
                          <IconButton
                            small
                            icon={Square}
                            label={t('docker.stop', { name: c.name })}
                            loading={busyId === `${c.id}-stop`}
                            disabled={busyId !== null}
                            onClick={() => void handleAction(c, 'stop')}
                          />
                        </>
                      )}
                      <IconButton
                        small
                        icon={ScrollText}
                        label={t('docker.logOfLast150Lines', { name: c.name })}
                        onClick={() => void openLogs(c)}
                      />
                    </td>
                  </tr>
                );
              })}
              {containers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-fg-2">
                    {t('docker.noMatchingContainer')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>

      {logsTarget && (
        <Modal
          wide
          title={t('docker.logOf', { name: logsTarget.name })}
          description={
            <span className="break-all font-mono text-xs">
              {logsTarget.image} {logsTarget.id}
            </span>
          }
          onClose={() => setLogsTarget(null)}
        >
          <div className="mb-3 flex items-center justify-between gap-4">
            <p className="text-sm text-fg-2">{t('docker.last150Lines')}</p>
            <Button small icon={RefreshCw} loading={loadingLogs} onClick={() => void openLogs(logsTarget)}>
              {t('common.refresh')}
            </Button>
          </div>
          <pre className="log h-[60vh] text-fg">{loadingLogs ? t('docker.loadingLog') : logsContent}</pre>
        </Modal>
      )}
    </>
  );
}
