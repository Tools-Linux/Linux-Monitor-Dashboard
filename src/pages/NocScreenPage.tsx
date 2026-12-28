import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, LayoutGrid, Minimize2, Monitor, XCircle } from 'lucide-react';
import { InteractiveChart } from '../components/Charts';
import { TickMeter } from '../components/Meters';
import { OsLogo } from '../components/OsLogo';
import { ServerGauges } from '../components/ServerGauges';
import { Button, Rate, Segmented, Select, Status, Tag } from '../components/ui';
import { getNodes, type NodeSummary } from '../lib/apiService';
import { fmtBytes, fmtMbps, fmtUptime, splitUnit, type Level, usageLevel } from '../lib/format';
import { liveLabels } from '../lib/history';
import { apiText } from '../lib/apiText';
import { locale, t, useT } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { nodeState } from '../lib/nodes';
import { hue, LEVEL_INK, type Hue } from '../lib/palette';
import { useServerStatus } from '../lib/useServerStatus';

interface NocScreenPageProps {
  onExit: () => void;
}

type NocView = 'single' | 'wall';
type RefreshRateSec = 0 | 2 | 5 | 10 | 30;

function useThrottledValue<T>(
  value: T,
  intervalSec: RefreshRateSec,
  resetKey: string | null,
  hasData = true
): T {
  const [shown, setShown] = useState<T>(value);
  const latestRef = useRef<T>(value);
  const prevKeyRef = useRef<string | null>(resetKey);
  const waitingFirstDataRef = useRef<boolean>(!hasData);
  latestRef.current = value;

  useEffect(() => {
    if (prevKeyRef.current !== resetKey) {
      prevKeyRef.current = resetKey;
      waitingFirstDataRef.current = true;
      setShown(latestRef.current);
    }
  }, [resetKey]);

  useEffect(() => {
    if (waitingFirstDataRef.current && hasData) {
      waitingFirstDataRef.current = false;
      setShown(latestRef.current);
    }
  }, [hasData]);

  useEffect(() => {
    if (intervalSec === 0) return;
    const id = window.setInterval(() => {
      setShown(latestRef.current);
    }, intervalSec * 1000);
    return () => window.clearInterval(id);
  }, [intervalSec, resetKey]);

  return shown;
}

export function NocScreenPage({ onExit }: NocScreenPageProps) {
  const { cpu, info, nodes, activeNodeId, activeNode, selectNode } = useMonitor();
  const { tone, label, load } = useServerStatus();

  const [probedNodes, setProbedNodes] = useState<NodeSummary[]>(nodes);
  const [nocView, setNocView] = useState<NocView>('single');
  const [refreshSec, setRefreshSec] = useState<RefreshRateSec>(5);

  const headerSnap = useThrottledValue(
    useMemo(() => ({ cpu, info, tone, label, load }), [cpu, info, tone, label, load]),
    refreshSec,
    activeNodeId,
    Boolean(cpu)
  );

  useEffect(() => {
    let stopped = false;
    const probe = () => {
      getNodes(true)
        .then((list) => {
          if (!stopped) setProbedNodes(list);
        })
        .catch(() => {});
    };
    probe();
    const id = window.setInterval(probe, 20000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, []);

  const openServer = (nodeId: string | null) => {
    selectNode(nodeId);
    setNocView('single');
  };

  const serverTitle = activeNode?.name || headerSnap.cpu?.host || 'Linux-Monitor';

  return (
    <div className="bands flex h-dvh flex-col overflow-y-auto bg-sheet">
      <header className="gutter flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-4">
        <div className="flex min-w-0 flex-1 basis-80 items-center gap-4">
          <img src="/logo-icon-dark.png" alt="Tools-Linux" className="h-12 w-12 shrink-0" />
          <OsLogo os={headerSnap.cpu?.os || headerSnap.info?.os} size={44} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <h1 className="truncate text-2xl font-semibold">{serverTitle}</h1>
              <Status tone={headerSnap.tone} className="font-medium">
                {headerSnap.label}
              </Status>
            </div>
            <p className="mt-0.5 flex flex-wrap gap-x-5 text-sm text-fg-2">
              <span>
                {t('noc.kernel', { os: headerSnap.cpu?.os || 'Linux', kernel: headerSnap.cpu?.kernel || '—' })}
              </span>
              <span title={t('common.loadAverageOver15')}>
                {t('noc.load', { load: headerSnap.load.map((value) => value.toFixed(2)).join('  ') })}
              </span>
              {headerSnap.info?.uptimeSeconds !== undefined && (
                <span>{t('common.upFor', { uptimeSeconds: fmtUptime(headerSnap.info.uptimeSeconds) })}</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:w-auto">
          <Select
            aria-label={t('noc.refreshRate')}
            className="w-36"
            value={refreshSec}
            onChange={(e) => setRefreshSec(Number(e.target.value) as RefreshRateSec)}
          >
            <option value={2}>{t('noc.refreshEvery', { seconds: 2 })}</option>
            <option value={5}>{t('noc.refreshEvery', { seconds: 5 })}</option>
            <option value={10}>{t('noc.refreshEvery', { seconds: 10 })}</option>
            <option value={30}>{t('noc.refreshEvery', { seconds: 30 })}</option>
            <option value={0}>{t('noc.paused')}</option>
          </Select>
          {nocView === 'single' && probedNodes.length > 0 && (
            <Select
              aria-label={t('common.displayedServer')}
              className="w-full sm:w-52"
              value={activeNodeId ?? 'local'}
              onChange={(e) => selectNode(e.target.value === 'local' ? null : e.target.value)}
            >
              <option value="local">{t('common.localServerMaster')}</option>
              {probedNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} ({n.group})
                </option>
              ))}
            </Select>
          )}
          <Segmented<NocView>
            label={t('noc.screenView')}
            value={nocView}
            onChange={setNocView}
            options={[
              {
                value: 'single',
                label: (
                  <>
                    <Monitor size={14} /> {t('noc.oneServer')}
                  </>
                ),
              },
              {
                value: 'wall',
                label: (
                  <>
                    <LayoutGrid size={14} /> {t('common.all')}
                  </>
                ),
                count: probedNodes.length + 1,
              },
            ]}
          />
          <Clock />
          <Button icon={Minimize2} onClick={onExit} title={t('noc.leaveTheWallScreenEsc')}>
            {t('noc.exit')}
          </Button>
        </div>
      </header>

      {nocView === 'wall' ? (
        <WallView nodes={probedNodes} onOpen={openServer} refreshSec={refreshSec} />
      ) : (
        <SingleView nodes={probedNodes} onSelect={selectNode} refreshSec={refreshSec} />
      )}
    </div>
  );
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="whitespace-nowrap sm:text-right">
      <p className="figure text-2xl">
        {now.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </p>
      <p className="text-sm text-fg-2">
        {now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}
      </p>
    </div>
  );
}

function SingleView({
  nodes,
  onSelect,
  refreshSec,
}: {
  nodes: NodeSummary[];
  onSelect: (nodeId: string | null) => void;
  refreshSec: RefreshRateSec;
}) {
  const live = useMonitor();
  const snap = useThrottledValue(
    useMemo(
      () => ({
        cpu: live.cpu,
        memory: live.memory,
        disk: live.disk,
        services: live.services,
        processes: live.processes,
        alerts: live.alerts,
        cpuHistory: live.cpuHistory,
        memHistory: live.memHistory,
        netRxHistory: live.netRxHistory,
        netTxHistory: live.netTxHistory,
        totalRxMbps: live.totalRxMbps,
        totalTxMbps: live.totalTxMbps,
      }),
      [
        live.cpu,
        live.memory,
        live.disk,
        live.services,
        live.processes,
        live.alerts,
        live.cpuHistory,
        live.memHistory,
        live.netRxHistory,
        live.netTxHistory,
        live.totalRxMbps,
        live.totalTxMbps,
      ]
    ),
    refreshSec,
    live.activeNodeId,
    Boolean(live.cpu)
  );

  const {
    cpu,
    memory,
    disk,
    services,
    processes,
    alerts,
    cpuHistory,
    memHistory,
    netRxHistory,
    netTxHistory,
    totalRxMbps,
    totalTxMbps,
  } = snap;
  const { activeNodeId } = live;

  const failedServices = useMemo(() => (services?.list ?? []).filter((s) => s.state === 'failed'), [services]);
  const topProcs = useMemo(() => (processes?.processes ?? []).slice(0, 5), [processes]);
  const t = useT();
  const perfLabels = useMemo(() => liveLabels(t, cpuHistory.length), [t, cpuHistory.length]);
  const netLabels = useMemo(() => liveLabels(t, netRxHistory.length), [t, netRxHistory.length]);
  const onlineNodes = nodes.filter((n) => n.status === 'online').length;

  return (
    <>
      <div className="cells sm:grid-cols-2 xl:grid-cols-4">
        <WallFigure
          label={t('common.processor')}
          note={cpu?.tempCpu != null && `${cpu.tempCpu.toFixed(0)}°C`}
          percent={cpu?.usage}
          hue="cpu"
          sub={t('noc.processes', {
            core: t('common.core', { count: cpu?.core ?? 0 }),
            processes: cpu?.processes ?? 0,
            name: cpu?.name || 'CPU',
          })}
        />
        <WallFigure
          label={t('common.ram')}
          note={memory && `Swap ${(memory.swapUsage ?? 0).toFixed(0)}%`}
          percent={memory?.usage}
          hue="mem"
          sub={
            memory
              ? t('noc.ofFree', {
                  usedGb: fmtBytes(memory.usedGb),
                  totalGb: fmtBytes(memory.totalGb),
                  freeGb: fmtBytes(memory.freeGb),
                })
              : '—'
          }
        />
        <WallFigure
          label={t('common.storage')}
          note={t('noc.volume', { count: disk?.disks.length ?? 0 })}
          percent={disk?.usage}
          hue="disk"
          sub={
            disk
              ? t('noc.ofFree', {
                  usedGb: fmtBytes(disk.usedGb),
                  totalGb: fmtBytes(disk.totalGb),
                  freeGb: fmtBytes(disk.freeGb),
                })
              : '—'
          }
        />
        <div className="gutter flex flex-col py-5">
          <p className="text-fg-2">{t('noc.networkAllActiveInterfaces')}</p>
          <div className="mt-auto space-y-4 pt-3">
            <NetworkRate dir="in" mbps={totalRxMbps} />
            <NetworkRate dir="out" mbps={totalTxMbps} />
          </div>
        </div>
      </div>

      <div className="cells flex-1 lg:grid-cols-2">
        <LiveChart title={t('noc.processorAndMemory')}>
          <InteractiveChart
            bleed
            height="fill"
            labels={perfLabels}
            max={100}
            unit="%"
            series={[
              { id: 'ram', label: 'RAM', color: hue('mem'), values: memHistory },
              { id: 'cpu', label: 'CPU', color: hue('cpu'), values: cpuHistory },
            ]}
          />
        </LiveChart>
        <LiveChart title={t('noc.networkThroughput')}>
          <InteractiveChart
            bleed
            height="fill"
            labels={netLabels}
            unit=" Mbps"
            series={[
              { id: 'rx', label: t('common.received'), color: hue('net'), values: netRxHistory },
              { id: 'tx', label: t('common.sent'), color: hue('alt'), values: netTxHistory, fill: false },
            ]}
          />
        </LiveChart>
      </div>

      <div className="cells lg:grid-cols-3">
        {nodes.length > 0 ? (
          <Panel title="Nodes" aside={t('noc.ofOnline', { onlineNodes, nodes: nodes.length })} more={nodes.length - 5}>
            {nodes.slice(0, 5).map((n) => {
              const { tone, label } = nodeState(n);
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    aria-pressed={activeNodeId === n.id}
                    onClick={() => onSelect(n.id)}
                    className={`-mx-2.5 flex w-[calc(100%+1.25rem)] items-center justify-between gap-4 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                      activeNodeId === n.id ? 'bg-raised' : 'hover:bg-raised/60'
                    }`}
                  >
                    <Status tone={tone} className="font-medium">
                      {n.name}
                    </Status>
                    <span className="shrink-0 text-sm text-fg-2">
                      {n.status === 'online'
                        ? `CPU ${n.cpuUsage?.toFixed(0) ?? '—'}%, RAM ${n.memoryUsage?.toFixed(0) ?? '—'}%, ${n.latencyMs ?? 0} ms`
                        : label}
                    </span>
                  </button>
                </li>
              );
            })}
          </Panel>
        ) : (
          <Panel title={t('common.topProcesses')}>
            {topProcs.map((p) => (
              <li key={p.pid} className="flex items-baseline justify-between gap-4 py-1.5">
                <span className="truncate font-mono text-sm">{p.command}</span>
                <span className="shrink-0 text-sm text-fg-2">
                  <span className="font-semibold text-fg">{p.cpu.toFixed(1)}%</span>, {p.memMB.toFixed(0)} MB
                </span>
              </li>
            ))}
          </Panel>
        )}

        <Panel
          title={t('common.services')}
          aside={services ? t('noc.activeOutOf', { active: services.active, total: services.total }) : '—'}
          more={failedServices.length - 5}
          calm={t('noc.noFailedServices')}
        >
          {failedServices.slice(0, 5).map((s) => (
            <li key={s.name} className="flex items-center justify-between gap-4 py-1.5">
              <span className="flex min-w-0 items-center gap-2.5">
                <XCircle size={16} className="shrink-0 text-crit" />
                <span className="truncate font-mono text-sm">{s.name}</span>
              </span>
              <Tag tone="crit">{t('common.failed')}</Tag>
            </li>
          ))}
        </Panel>

        <Panel
          title={t('common.alerts')}
          aside={String(alerts.length)}
          more={alerts.length - 4}
          calm={t('common.allIndicatorsAreBelowTheir')}
        >
          {alerts.slice(0, 4).map((a) => (
            <li key={a.id} className="flex gap-2.5 py-1.5">
              <AlertTriangle
                size={16}
                className={`mt-[3px] shrink-0 ${a.level === 'critical' ? 'text-crit' : 'text-warn'}`}
              />
              <div className="min-w-0">
                <p className="truncate font-medium">{a.title}</p>
                <p className="truncate text-sm text-fg-2">{a.detail}</p>
              </div>
            </li>
          ))}
        </Panel>
      </div>
    </>
  );
}

function WallFigure({
  label,
  note,
  percent,
  hue: resource,
  sub,
}: {
  label: string;
  note?: ReactNode;
  percent?: number;
  hue: Hue;
  sub: string;
}) {
  return (
    <div className="gutter py-5">
      <div className="flex items-baseline justify-between gap-3 text-fg-2">
        <span>{label}</span>
        <span>{note}</span>
      </div>
      <p className={`figure mt-2 text-[max(3.75rem,4.4vw)] leading-none ${LEVEL_INK[usageLevel(percent ?? 0)]}`}>
        {percent != null ? percent.toFixed(1) : '—'}
        {percent != null && <span className="ml-1 text-[0.45em] font-medium tracking-normal text-fg-3">%</span>}
      </p>
      <TickMeter value={percent ?? 0} hue={resource} className="mt-4 h-5" />
      <p className="mt-3 truncate text-sm text-fg-2" title={sub}>
        {sub}
      </p>
    </div>
  );
}

function NetworkRate({ dir, mbps }: { dir: 'in' | 'out'; mbps: number }) {
  const [main, unit] = splitUnit(fmtMbps(mbps));
  return (
    <div>
      <p className="figure text-[max(2.25rem,2.6vw)] leading-none">
        {main}
        <span className="ml-1.5 text-[0.45em] font-medium tracking-normal text-fg-3">{unit}</span>
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-sm text-fg-2">
        <span className={`h-[3px] w-3.5 rounded-full ${dir === 'in' ? 'bg-net' : 'bg-alt'}`} />
        <Rate dir={dir}>{dir === 'in' ? t('noc.received') : t('noc.sent')}</Rate>
      </p>
    </div>
  );
}

function LiveChart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-h-72 flex-col pb-1 pt-5">
      <h2 className="gutter mb-2 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Panel({
  title,
  aside,
  more = 0,
  calm,
  children,
}: {
  title: string;
  aside?: string;
  more?: number;
  calm?: string;
  children: ReactNode[];
}) {
  return (
    <section className="gutter py-5">
      <div className="mb-2.5 flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        {aside && <span className="text-fg-2">{aside}</span>}
      </div>
      {children.length === 0 && calm ? (
        <p className="flex items-center gap-2.5 py-1.5 text-fg-2">
          <CheckCircle2 size={17} className="shrink-0 text-ok" />
          {calm}
        </p>
      ) : (
        <ul>{children}</ul>
      )}
      {more > 0 && <p className="mt-1.5 text-sm text-fg-2">{t('noc.andMore', { count: more })}</p>}
    </section>
  );
}

function WallView({
  nodes,
  onOpen,
  refreshSec,
}: {
  nodes: NodeSummary[];
  onOpen: (nodeId: string | null) => void;
  refreshSec: RefreshRateSec;
}) {
  const live = useMonitor();
  const snap = useThrottledValue(
    useMemo(
      () => ({
        status: live.status,
        cpu: live.cpu,
        memory: live.memory,
        disk: live.disk,
        alerts: live.alerts,
        totalRxMbps: live.totalRxMbps,
        totalTxMbps: live.totalTxMbps,
        versionInfo: live.versionInfo,
      }),
      [live.status, live.cpu, live.memory, live.disk, live.alerts, live.totalRxMbps, live.totalTxMbps, live.versionInfo]
    ),
    refreshSec,
    live.activeNodeId,
    Boolean(live.cpu)
  );
  const { status, cpu, memory, disk, alerts, totalRxMbps, totalTxMbps, versionInfo } = snap;
  const { activeNodeId } = live;

  // Quand un node est affiché, les mesures en direct sont les siennes, pas celles du Master.
  const masterShown = !activeNodeId;
  const masterOnline = !masterShown || status === 'connected';
  const offline = nodes.filter((n) => n.status !== 'online').length;

  return (
    <>
      <div className="cells grid-cols-2 lg:grid-cols-4">
        <Total label={t('noc.monitoredServers')} value={nodes.length + 1} />
        <Total label={t('common.online')} value={(masterOnline ? 1 : 0) + nodes.length - offline} />
        <Total label={t('common.offline')} value={offline} tone={offline > 0 ? 'crit' : 'ok'} />
        <Total
          label={t('noc.alertsOfTheDisplayedServer')}
          value={alerts.length}
          tone={alerts.length > 0 ? 'warn' : 'ok'}
        />
      </div>

      <div className="cells cells-open flex-1 auto-rows-fr md:grid-cols-2 xl:grid-cols-3">
        <WallServer
          name={(masterShown && cpu?.host) || 'Serveur local'}
          tag="Master"
          system={(masterShown && cpu?.os) || t('common.machineHostingThisPanel')}
          tone={masterOnline ? 'ok' : 'warn'}
          state={masterOnline ? t('common.online') : t('common.connecting')}
          footer={
            masterShown ? (
              <span className="flex gap-4">
                <Rate dir="in">{fmtMbps(totalRxMbps)}</Rate>
                <Rate dir="out">{fmtMbps(totalTxMbps)}</Rate>
              </span>
            ) : (
              `API ${versionInfo?.api.current || '—'}`
            )
          }
          onOpen={() => onOpen(null)}
        >
          {masterShown ? (
            <ServerGauges large cpu={cpu?.usage} memory={memory?.usage} disk={disk?.usage} />
          ) : (
            <p className="text-fg-2">{t('common.itsReadingsComeBackWhen')}</p>
          )}
        </WallServer>

        {nodes.map((n) => {
          const online = n.status === 'online';
          const { tone, label } = nodeState(n);
          return (
            <WallServer
              key={n.id}
              name={n.name}
              tag={n.group}
              system={`${n.hostname || n.url}, ${n.os || 'Linux'}`}
              tone={tone}
              state={label}
              footer={`API ${n.apiVersion || '—'}`}
              onOpen={online ? () => onOpen(n.id) : undefined}
            >
              {online ? (
                <ServerGauges large cpu={n.cpuUsage} memory={n.memoryUsage} disk={n.diskUsage} />
              ) : (
                <p className="flex gap-2.5 text-lg">
                  <AlertTriangle
                    size={18}
                    className={`mt-[3px] shrink-0 ${tone === 'warn' ? 'text-warn' : 'text-crit'}`}
                  />
                  {apiText(n, 'error') || t('noc.serverUnreachableDot')}
                </p>
              )}
            </WallServer>
          );
        })}
      </div>
    </>
  );
}

function Total({ label, value, tone = 'ok' }: { label: string; value: number; tone?: Level }) {
  return (
    <div className="gutter flex items-baseline gap-4 py-4">
      <p className={`figure text-[max(2.25rem,3vw)] leading-none ${LEVEL_INK[tone]}`}>{value}</p>
      <p className="text-fg-2">{label}</p>
    </div>
  );
}

const WALL_BACKGROUND: Record<Level, string> = { ok: '', warn: 'bg-warn/[0.07]', crit: 'bg-crit/[0.09]' };

function WallServer({
  name,
  tag,
  system,
  tone,
  state,
  footer,
  onOpen,
  children,
}: {
  name: string;
  tag: string;
  system: string;
  tone: Level;
  state: string;
  footer: ReactNode;
  onOpen?: () => void;
  children: ReactNode;
}) {
  return (
    <section>
      <div className={`gutter flex h-full flex-col justify-between gap-5 py-5 ${WALL_BACKGROUND[tone]}`}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2.5 text-[max(1.1875rem,1.2vw)] font-semibold leading-snug">
              <span className="truncate">{name}</span>
              <Tag>{tag}</Tag>
            </h2>
            <p className="mt-0.5 truncate text-sm text-fg-2">{system}</p>
          </div>
          <Status tone={tone} pulse={tone === 'crit'} className="shrink-0 font-medium">
            {state}
          </Status>
        </div>
        {children}
        <div className="flex min-h-8 items-center justify-between gap-4 text-sm text-fg-2">
          {footer}
          {onOpen && (
            <Button small variant="ghost" onClick={onOpen} className="-mr-2.5">
              {t('noc.enlarge')} <ArrowRight size={14} />
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
