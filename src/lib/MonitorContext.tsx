import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getActiveNodeId,
  getAuthStatus,
  getConfiguredOrigin,
  getDashboardSnapshot,
  getGpuSnapshot,
  getModules,
  getNodes,
  getServicesSnapshot,
  getSetupStatus,
  getSshMonitorDetails,
  getVersionInfo,
  getWsUrl,
  logout as apiLogout,
  PANEL_VERSION,
  setActiveNodeId,
  setConfiguredOrigin,
  type CpuSnapshot,
  type DashboardPayload,
  type DiskSnapshot,
  type GpuSnapshot,
  type InformationSnapshot,
  type MemorySnapshot,
  type ModuleSummary,
  type NetworkInterface,
  type NodeSummary,
  type PhysicalDisk,
  type ProcessesSnapshot,
  type ServiceItem,
  type ServicesSnapshot,
  type SetupStatusResponse,
  type SshMonitorDetails,
  type SystemVersionInfo,
} from './apiService';
import { apiText } from './apiText';
import { t, useT } from './i18n';

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected';

export interface MonitorSettings {
  theme: 'dark' | 'midnight';
  refreshMs: number;
  notificationsEnabled: boolean;
  thresholds: {
    cpu: number;
    memory: number;
    disk: number;
    temp: number;
  };
  apiOrigin: string;
}

export interface SystemAlert {
  id: string;
  level: 'warn' | 'critical';
  title: string;
  detail: string;
}

export interface AuthState {
  /** Vrai jusqu'à la première réponse de l'API. */
  loading: boolean;
  /** Le premier chargement a échoué : on ne sait pas encore si l'accès est autorisé. */
  unreachable: boolean;
  enabled: boolean;
  authenticated: boolean;
  hasPassword: boolean;
  username: string | null;
  displayName: string | null;
  role: 'admin' | 'operator' | 'viewer';
  isPrimaryAdmin: boolean;
}

export interface SetupState {
  completed: boolean;
  info: SetupStatusResponse | null;
}

interface MonitorContextValue {
  status: ConnectionStatus;
  lastUpdated: Date | null;
  isRefreshing: boolean;
  cpu: CpuSnapshot | null;
  memory: MemorySnapshot | null;
  disk: DiskSnapshot | null;
  gpu: GpuSnapshot | null;
  info: InformationSnapshot | null;
  network: NetworkInterface[];
  processes: ProcessesSnapshot | null;
  services: ServicesSnapshot | null;
  cpuHistory: number[];
  memHistory: number[];
  netRxHistory: number[];
  netTxHistory: number[];
  totalRxMbps: number;
  totalTxMbps: number;
  alerts: SystemAlert[];
  settings: MonitorSettings;
  versionInfo: SystemVersionInfo | null;
  checkingVersion: boolean;
  modules: ModuleSummary[];
  sshMonitor: SshMonitorDetails | null;
  auth: AuthState;
  setup: SetupState;
  nodes: NodeSummary[];
  activeNodeId: string | null;
  activeNode: NodeSummary | null;
  selectNode: (nodeId: string | null) => void;
  refreshNodes: () => Promise<void>;
  updateSettings: (patch: Partial<MonitorSettings>) => void;
  updateThresholds: (patch: Partial<MonitorSettings['thresholds']>) => void;
  refreshNow: () => Promise<void>;
  refreshVersionInfo: (force?: boolean) => Promise<void>;
  refreshModules: (force?: boolean) => Promise<void>;
  refreshAuth: () => Promise<void>;
  logoutUser: () => Promise<void>;
}

const SETTINGS_KEY = 'linux-monitor-settings-v1';
const HIST_LEN = 48;

const DEFAULT_SETTINGS: MonitorSettings = {
  theme: 'dark',
  refreshMs: 1500,
  notificationsEnabled: true,
  thresholds: {
    cpu: 85,
    memory: 90,
    disk: 80,
    temp: 75,
  },
  apiOrigin: '',
};

function loadSettings(): MonitorSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const apiOrigin = getConfiguredOrigin();
    if (!raw) return { ...DEFAULT_SETTINGS, apiOrigin };
    const parsed = JSON.parse(raw) as Partial<MonitorSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      thresholds: {
        ...DEFAULT_SETTINGS.thresholds,
        ...(parsed.thresholds ?? {}),
      },
      apiOrigin,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, apiOrigin: getConfiguredOrigin() };
  }
}

function normalizeMemory(raw: any): MemorySnapshot {
  const totalGb = Number(raw.totalGb ?? (raw.total ? raw.total / 1024 / 1024 : 0));
  const usedGb = Number(raw.usedGb ?? (raw.used ? raw.used / 1024 / 1024 : 0));
  const freeGb = Number(raw.freeGb ?? (raw.available ? raw.available / 1024 / 1024 : Math.max(0, totalGb - usedGb)));
  const usage = Number(raw.usage ?? raw.usagePercent ?? (totalGb > 0 ? (usedGb / totalGb) * 100 : 0));
  return {
    total: Number(raw.total ?? Math.round(totalGb * 1024 * 1024)),
    used: Number(raw.used ?? Math.round(usedGb * 1024 * 1024)),
    available: Number(raw.available ?? Math.round(freeGb * 1024 * 1024)),
    usage,
    totalMb: Number(raw.totalMb ?? totalGb * 1024),
    usedMb: Number(raw.usedMb ?? usedGb * 1024),
    availableMb: Number(raw.availableMb ?? freeGb * 1024),
    freeMb: Number(raw.freeMb ?? freeGb * 1024),
    usagePercent: usage,
    totalGb,
    usedGb,
    freeGb,
    cachedGb: Number(raw.cachedGb ?? 0),
    buffersGb: Number(raw.buffersGb ?? 0),
    pageCacheGb: Number(raw.pageCacheGb ?? 0),
    slabGb: Number(raw.slabGb ?? 0),
    shmemGb: Number(raw.shmemGb ?? 0),
    dirtyGb: Number(raw.dirtyGb ?? 0),
    activeGb: Number(raw.activeGb ?? 0),
    inactiveGb: Number(raw.inactiveGb ?? 0),
    memFreeRawGb: Number(raw.memFreeRawGb ?? 0),
    swapTotalGb: Number(raw.swapTotalGb ?? 0),
    swapUsedGb: Number(raw.swapUsedGb ?? 0),
    swapFreeGb: Number(raw.swapFreeGb ?? 0),
    swapUsage: Number(raw.swapUsage ?? 0),
    swappiness: raw.swappiness ?? null,
    hugePagesTotal: Number(raw.hugePagesTotal ?? 0),
    hugePagesFree: Number(raw.hugePagesFree ?? 0),
  };
}

function normalizeDisk(raw: any): DiskSnapshot {
  return {
    totalGb: Number(raw.totalGb ?? raw.TotalGb ?? 0),
    usedGb: Number(raw.usedGb ?? raw.UsedGb ?? 0),
    freeGb: Number(raw.freeGb ?? raw.FreeGb ?? 0),
    usage: Number(raw.usage ?? raw.Usage ?? 0),
    physicalDisks: (raw.physicalDisks ?? []).map((d: PhysicalDisk) => ({ ...d, model: apiText(d, 'model') ?? '' })),
    disks: (raw.disks ?? raw.Disks ?? []).map((d: any) => ({
      device: String(d.device ?? d.Device ?? '-'),
      model: apiText(d, 'model') ?? d.Model ?? t('thresholds.linuxVolume'),
      mount: String(d.mount ?? d.Mount ?? '/'),
      fstype: String(d.fsType ?? d.fstype ?? d.FsType ?? '-'),
      fsType: String(d.fsType ?? d.fstype ?? d.FsType ?? '-'),
      sizeGB: Number(d.sizeGB ?? d.SizeGB ?? d.sizeGb ?? 0),
      usedGB: Number(d.usedGB ?? d.UsedGB ?? d.usedGb ?? 0),
      freeGB: Number(d.freeGB ?? d.FreeGB ?? d.freeGb ?? 0),
      usage: Number(d.usage ?? d.Usage ?? 0),
      tempC: d.tempC ?? d.TempC ?? null,
      readMBps: Number(d.readMBps ?? d.ReadMBps ?? 0),
      writeMBps: Number(d.writeMBps ?? d.WriteMBps ?? 0),
      health: String(d.health ?? d.Health ?? 'ok'),
      healthPercent: Number(d.healthPercent ?? d.HealthPercent ?? 100),
      healthReliable: Boolean(d.healthReliable ?? d.HealthReliable ?? false),
      healthSource: String(d.healthSource ?? d.HealthSource ?? 'estimation'),
      healthNote: apiText(d, 'healthNote') ?? d.HealthNote ?? null,
    })),
  };
}

function normalizeCpu(raw: any): CpuSnapshot {
  const charges = Array.isArray(raw.charge ?? raw.Charge) ? (raw.charge ?? raw.Charge) : [];
  const loadArr =
    Array.isArray(raw.load) && raw.load.length >= 3
      ? ([Number(raw.load[0]), Number(raw.load[1]), Number(raw.load[2])] as [number, number, number])
      : ([0, 0, 0] as [number, number, number]);

  return {
    usage: Number(raw.usage ?? raw.Usage ?? 0),
    name: String(raw.name ?? raw.Name ?? 'Unknown CPU'),
    vendor: String(raw.vendor ?? raw.Vendor ?? ''),
    core: Number(raw.core ?? raw.Core ?? charges.length ?? 0),
    physicalCores: Number(raw.physicalCores ?? raw.PhysicalCores ?? 0),
    sockets: Number(raw.sockets ?? raw.Sockets ?? 1),
    cacheSize: String(raw.cacheSize ?? raw.CacheSize ?? ''),
    virtualization: apiText(raw, 'virtualization') ?? String(raw.Virtualization ?? ''),
    governor: String(raw.governor ?? raw.Governor ?? ''),
    avgFreqGHz: raw.avgFreqGHz ?? raw.AvgFreqGHz ?? null,
    maxFreqGHz: raw.maxFreqGHz ?? raw.MaxFreqGHz ?? null,
    userPct: Number(raw.userPct ?? raw.UserPct ?? 0),
    systemPct: Number(raw.systemPct ?? raw.SystemPct ?? 0),
    iowaitPct: Number(raw.iowaitPct ?? raw.IowaitPct ?? 0),
    stealPct: Number(raw.stealPct ?? raw.StealPct ?? 0),
    arch: String(raw.arch ?? raw.Arch ?? ''),
    processes: Number(raw.processes ?? raw.Processes ?? 0),
    threads: Number(raw.threads ?? raw.Threads ?? 0),
    host: String(raw.host ?? raw.Host ?? ''),
    kernel: String(raw.kernel ?? raw.Kernel ?? ''),
    os: String(raw.os ?? raw.Os ?? ''),
    tempCpu: raw.tempCpu ?? raw.TempCpu ?? null,
    powerWatts: raw.powerWatts ?? raw.PowerWatts ?? null,
    load: loadArr,
    charge: charges.map((c: any) => ({
      core: String(c.core ?? c.Core ?? 'cpu'),
      usage: Number(c.usage ?? c.Usage ?? 0),
      freqGHz: c.freqGHz ?? c.FreqGHz ?? null,
    })),
  };
}

function normalizeNetwork(raw: any): NetworkInterface[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((n: any) => {
    const rxBytes = Number(n.rxBytes ?? 0);
    const txBytes = Number(n.txBytes ?? 0);
    return {
      name: String(n.name ?? ''),
      ip: String(n.ip ?? '—'),
      mac: String(n.mac ?? ''),
      status: n.status === 'up' ? 'up' : 'down',
      speedMbps: Number(n.speedMbps ?? 0),
      rxMbps: Number(n.rxMbps ?? 0),
      txMbps: Number(n.txMbps ?? 0),
      rxBytes,
      txBytes,
      rxTotalGB: Number(n.rxTotalGB ?? (rxBytes / 1024 / 1024 / 1024).toFixed(2)),
      txTotalGB: Number(n.txTotalGB ?? (txBytes / 1024 / 1024 / 1024).toFixed(2)),
    };
  });
}

function normalizeServices(raw: any): ServicesSnapshot {
  const listRaw: any[] = Array.isArray(raw.list)
    ? raw.list
    : Array.isArray(raw.services)
      ? raw.services
      : [];

  const list: ServiceItem[] = listRaw
    .filter((s) => s && s.name && s.name !== '*')
    .map((s) => ({
      name: String(s.name),
      state: String(s.state ?? 'inactive'),
      sub: s.sub ? String(s.sub) : undefined,
      description: s.description ? String(s.description) : undefined,
    }));

  return {
    source: raw.source,
    canControl: Boolean(raw.canControl),
    total: Number(raw.total ?? list.length),
    active: Number(raw.active ?? list.filter((s) => s.state === 'active').length),
    inactive: Number(raw.inactive ?? list.filter((s) => s.state === 'inactive').length),
    failed: Number(raw.failed ?? list.filter((s) => s.state === 'failed').length),
    list,
  };
}

function isSemverNewer(latest: string | null | undefined, current: string): boolean {
  if (!latest) return false;
  const parse = (v: string) => {
    const m = /v?(\d+)\.(\d+)\.(\d+)/i.exec(v);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const a = parse(latest);
  const b = parse(current);
  if (!a || !b) return false;
  if (a[0] !== b[0]) return a[0] > b[0];
  if (a[1] !== b[1]) return a[1] > b[1];
  return a[2] > b[2];
}

const MonitorContext = createContext<MonitorContextValue | null>(null);

export function MonitorProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [settings, setSettings] = useState<MonitorSettings>(loadSettings);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [cpu, setCpu] = useState<CpuSnapshot | null>(null);
  const [memory, setMemory] = useState<MemorySnapshot | null>(null);
  const [disk, setDisk] = useState<DiskSnapshot | null>(null);
  const [gpu, setGpu] = useState<GpuSnapshot | null>(null);
  const [info, setInfo] = useState<InformationSnapshot | null>(null);
  const [network, setNetwork] = useState<NetworkInterface[]>([]);
  const [processes, setProcesses] = useState<ProcessesSnapshot | null>(null);
  const [services, setServices] = useState<ServicesSnapshot | null>(null);

  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [memHistory, setMemHistory] = useState<number[]>([]);
  const [netRxHistory, setNetRxHistory] = useState<number[]>([]);
  const [netTxHistory, setNetTxHistory] = useState<number[]>([]);

  const [versionInfo, setVersionInfo] = useState<SystemVersionInfo | null>(null);
  const [checkingVersion, setCheckingVersion] = useState(false);

  const [modules, setModules] = useState<ModuleSummary[]>([]);
  const [sshMonitor, setSshMonitor] = useState<SshMonitorDetails | null>(null);

  const [auth, setAuth] = useState<AuthState>({
    loading: true,
    unreachable: false,
    enabled: false,
    authenticated: false,
    hasPassword: false,
    username: null,
    displayName: null,
    role: 'admin',
    isPrimaryAdmin: false,
  });

  const [setup, setSetup] = useState<SetupState>({
    completed: true,
    info: null,
  });

  const [nodes, setNodes] = useState<NodeSummary[]>([]);
  const [activeNodeId, setActiveNodeIdState] = useState<string | null>(() => getActiveNodeId());

  const reconnectVersionRef = useRef(0);
  const [reconnectTrigger, setReconnectTrigger] = useState(0);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    try {
      const { apiOrigin: _ignore, ...persistable } = settings;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(persistable));
    } catch {
      // ignore
    }
  }, [settings]);

  const refreshAuth = useCallback(async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const [res, setupRes] = await Promise.all([
        getAuthStatus(controller.signal),
        getSetupStatus(controller.signal),
      ]);
      setAuth({
        loading: false,
        unreachable: false,
        enabled: res.enabled,
        authenticated: res.authenticated,
        hasPassword: res.hasPassword,
        username: res.username,
        displayName: res.displayName ?? res.username ?? null,
        role: (res.role as 'admin' | 'operator' | 'viewer' | undefined) ?? 'admin',
        isPrimaryAdmin: Boolean(res.isPrimaryAdmin ?? (!res.role || res.role === 'admin')),
      });
      setSetup({ completed: setupRes.completed, info: setupRes });
    } catch {
      // Aucun accès tant que l'API n'a jamais répondu. Ensuite on garde l'état connu :
      // le service est peut-être simplement en train de redémarrer.
      setAuth((prev) => (prev.loading ? { ...prev, unreachable: true } : prev));
    } finally {
      window.clearTimeout(timeout);
    }
  }, []);

  const logoutUser = useCallback(async () => {
    await apiLogout();
    await refreshAuth();
  }, [refreshAuth]);

  const refreshVersionInfo = useCallback(async (force = false) => {
    setCheckingVersion(true);
    try {
      const infoRes = await getVersionInfo(force);
      // Always compare against the compiled PANEL_VERSION on the client
      setVersionInfo({
        ...infoRes,
        dashboard: {
          ...infoRes.dashboard,
          current: PANEL_VERSION,
          updateAvailable: isSemverNewer(infoRes.dashboard.latest, PANEL_VERSION),
        },
      });
    } catch {
      // ignore network error
    } finally {
      setCheckingVersion(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth, reconnectTrigger]);

  useEffect(() => {
    if (!auth.unreachable) void refreshVersionInfo(false);
  }, [auth.unreachable, refreshVersionInfo, reconnectTrigger]);

  const applyDashboardPayload = useCallback((payload: DashboardPayload) => {
    if (payload.cpu) {
      const normalizedCpu = normalizeCpu(payload.cpu);
      setCpu(normalizedCpu);
      setCpuHistory((prev) => [...prev.slice(-(HIST_LEN - 1)), normalizedCpu.usage]);
    }
    if (payload.memory) {
      const normalizedMem = normalizeMemory(payload.memory);
      setMemory(normalizedMem);
      setMemHistory((prev) => [...prev.slice(-(HIST_LEN - 1)), normalizedMem.usage]);
    }
    if (payload.disk) {
      setDisk(normalizeDisk(payload.disk));
    }
    if (payload.information) {
      setInfo(payload.information);
    }
    if (payload.network) {
      const normalizedNet = normalizeNetwork(payload.network);
      setNetwork(normalizedNet);
      const nonLo = normalizedNet.filter((n) => n.name !== 'lo');
      const target = nonLo.length > 0 ? nonLo : normalizedNet;
      const sumRx = Number(target.reduce((acc, n) => acc + n.rxMbps, 0).toFixed(2));
      const sumTx = Number(target.reduce((acc, n) => acc + n.txMbps, 0).toFixed(2));
      setNetRxHistory((prev) => [...prev.slice(-(HIST_LEN - 1)), sumRx]);
      setNetTxHistory((prev) => [...prev.slice(-(HIST_LEN - 1)), sumTx]);
    }
    if (payload.processes) {
      setProcesses(payload.processes);
    }
    if (payload.services) {
      setServices(normalizeServices(payload.services));
    }
    setLastUpdated(new Date());
  }, []);

  // Une ancienne API dont la connexion est désactivée répond elle aussi « authenticated »
  const canConnectProtected = auth.authenticated;

  useEffect(() => {
    if (!canConnectProtected) {
      setGpu(null);
      return;
    }

    let active = true;
    const loadGpu = async () => {
      try {
        const snapshot = await getGpuSnapshot();
        if (active) setGpu(snapshot);
      } catch (error) {
        console.error('Impossible de détecter les cartes graphiques.', error);
        // Une session révoquée garde ses WebSockets ouverts : cet appel régulier permet de s'en apercevoir
        if (error instanceof Error && error.message === 'HTTP 401') void refreshAuth();
      }
    };

    void loadGpu();
    const timer = window.setInterval(() => void loadGpu(), 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [canConnectProtected, reconnectTrigger, refreshAuth]);

  const refreshModules = useCallback(
    async (force = false) => {
      if (!canConnectProtected) return;
      try {
        const [modsRes, sshRes] = await Promise.all([
          getModules(force),
          getSshMonitorDetails(force),
        ]);
        setModules(modsRes.modules);
        setSshMonitor(sshRes);
      } catch {
        // ignore transient errors
      }
    },
    [canConnectProtected]
  );

  const refreshNow = useCallback(async () => {
    if (!canConnectProtected) return;
    setIsRefreshing(true);
    try {
      const [dash, svc] = await Promise.all([
        getDashboardSnapshot(),
        getServicesSnapshot().catch(() => null),
      ]);
      applyDashboardPayload(dash);
      if (svc) setServices(normalizeServices(svc));
      void refreshModules(false);
    } catch (err) {
      if (err instanceof Error && err.message === 'HTTP 401') {
        void refreshAuth();
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [applyDashboardPayload, canConnectProtected, refreshAuth, refreshModules]);

  useEffect(() => {
    if (!canConnectProtected) return;
    void refreshNow();
  }, [refreshNow, reconnectTrigger, canConnectProtected]);

  const refreshNodes = useCallback(async () => {
    if (!canConnectProtected) return;
    try {
      const list = await getNodes(false);
      setNodes(list);
      if (activeNodeId && !list.some((n) => n.id === activeNodeId)) {
        setActiveNodeId(null);
        setActiveNodeIdState(null);
      }
    } catch {
      // ignore if older API without /api/nodes
    }
  }, [canConnectProtected, activeNodeId]);

  const selectNode = useCallback((nodeId: string | null) => {
    const normalized = nodeId && nodeId !== 'local' ? nodeId : null;
    setActiveNodeId(normalized);
    setActiveNodeIdState(normalized);
    setCpu(null);
    setMemory(null);
    setDisk(null);
    setGpu(null);
    setInfo(null);
    setNetwork([]);
    setProcesses(null);
    setServices(null);
    setCpuHistory([]);
    setMemHistory([]);
    setNetRxHistory([]);
    setNetTxHistory([]);
    setStatus('connecting');
    setReconnectTrigger((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!canConnectProtected) return;
    void refreshNodes();
  }, [canConnectProtected, refreshNodes]);

  useEffect(() => {
    if (!canConnectProtected) {
      setStatus('disconnected');
      return;
    }

    if (activeNodeId) {
      let stopped = false;
      const poll = async () => {
        if (stopped) return;
        try {
          const [dash, svc] = await Promise.all([
            getDashboardSnapshot(),
            getServicesSnapshot().catch(() => null),
          ]);
          if (stopped) return;
          applyDashboardPayload(dash);
          if (svc) setServices(normalizeServices(svc));
          setStatus('connected');
        } catch {
          if (!stopped) setStatus('disconnected');
        }
      };
      void poll();
      const intervalMs = Math.max(2000, settings.refreshMs || 2500);
      const timer = window.setInterval(() => void poll(), intervalMs);
      return () => {
        stopped = true;
        window.clearInterval(timer);
      };
    }

    let closed = false;
    let socket: WebSocket | null = null;
    let retryTimer: number | null = null;
    let retryDelay = 1000;

    const connect = () => {
      if (closed) return;
      setStatus('connecting');

      try {
        socket = new WebSocket(getWsUrl('/dashboard'));
      } catch {
        setStatus('disconnected');
        retryTimer = window.setTimeout(connect, retryDelay);
        return;
      }

      socket.onopen = () => {
        retryDelay = 1000;
        setStatus('connected');
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as DashboardPayload;
          if (msg.type === 'dashboard') {
            applyDashboardPayload(msg);
          }
        } catch (err) {
          console.error('WS dashboard parse error:', err);
        }
      };

      socket.onerror = () => {
        socket?.close();
      };

      socket.onclose = () => {
        if (closed) return;
        setStatus('disconnected');
        void refreshAuth(); // session expirée ou révoquée : retour à la page de connexion
        retryTimer = window.setTimeout(() => {
          retryDelay = Math.min(retryDelay * 1.5, 5000);
          connect();
        }, retryDelay);
      };
    };

    connect();

    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [applyDashboardPayload, reconnectTrigger, canConnectProtected, refreshAuth, activeNodeId, settings.refreshMs]);

  useEffect(() => {
    if (!canConnectProtected || activeNodeId) return;

    let closed = false;
    let socket: WebSocket | null = null;
    let retryTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      try {
        socket = new WebSocket(getWsUrl('/services'));
      } catch {
        retryTimer = window.setTimeout(connect, 3000);
        return;
      }

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg && (Array.isArray(msg.services) || Array.isArray(msg.list))) {
            setServices(normalizeServices(msg));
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
  }, [reconnectTrigger, canConnectProtected]);

  const updateSettings = useCallback((patch: Partial<MonitorSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.apiOrigin !== undefined && patch.apiOrigin !== prev.apiOrigin) {
        setConfiguredOrigin(patch.apiOrigin);
        reconnectVersionRef.current += 1;
        setReconnectTrigger(reconnectVersionRef.current);
      }
      return next;
    });
  }, []);

  const updateThresholds = useCallback((patch: Partial<MonitorSettings['thresholds']>) => {
    setSettings((prev) => ({
      ...prev,
      thresholds: { ...prev.thresholds, ...patch },
    }));
  }, []);

  const nonLoNetwork = useMemo(() => {
    const filtered = network.filter((n) => n.name !== 'lo');
    return filtered.length > 0 ? filtered : network;
  }, [network]);

  const totalRxMbps = useMemo(
    () => Number(nonLoNetwork.reduce((sum, n) => sum + n.rxMbps, 0).toFixed(2)),
    [nonLoNetwork]
  );

  const totalTxMbps = useMemo(
    () => Number(nonLoNetwork.reduce((sum, n) => sum + n.txMbps, 0).toFixed(2)),
    [nonLoNetwork]
  );

  const alerts = useMemo<SystemAlert[]>(() => {
    if (!settings.notificationsEnabled) return [];
    const list: SystemAlert[] = [];

    if (cpu && cpu.usage >= settings.thresholds.cpu) {
      list.push({
        id: 'cpu-high',
        level: cpu.usage >= 95 ? 'critical' : 'warn',
        title: t('thresholds.highCpuLoad'),
        detail: t('thresholds.percentDetail', { usage: cpu.usage.toFixed(1), limit: settings.thresholds.cpu }),
      });
    }
    if (memory && memory.usage >= settings.thresholds.memory) {
      list.push({
        id: 'mem-high',
        level: memory.usage >= 95 ? 'critical' : 'warn',
        title: t('thresholds.highRamUsage'),
        detail: t('thresholds.percentDetail', { usage: memory.usage.toFixed(1), limit: settings.thresholds.memory }),
      });
    }
    if (disk && disk.usage >= settings.thresholds.disk) {
      list.push({
        id: 'disk-high',
        level: disk.usage >= 90 ? 'critical' : 'warn',
        title: t('thresholds.highDiskUsage'),
        detail: t('thresholds.percentDetail', { usage: disk.usage.toFixed(1), limit: settings.thresholds.disk }),
      });
    }
    if (cpu?.tempCpu != null && cpu.tempCpu >= settings.thresholds.temp) {
      list.push({
        id: 'temp-high',
        level: cpu.tempCpu >= 85 ? 'critical' : 'warn',
        title: t('thresholds.highCpuTemperature'),
        detail: t('thresholds.cThresholdC', { tempCpu: cpu.tempCpu.toFixed(0), temp: settings.thresholds.temp }),
      });
    }
    if (services && services.failed > 0) {
      list.push({
        id: 'services-failed',
        level: 'critical',
        title: t('thresholds.failedServices', { count: services.failed }),
        detail: t('thresholds.checkTheServicesTabTo'),
      });
    }

    for (const mod of modules) {
      if (mod.installed && mod.updateAvailable && mod.latestVersion) {
        list.push({
          id: `module-update-${mod.id}`,
          level: 'warn',
          title: t('thresholds.moduleUpdate', { name: mod.name }),
          detail: t('thresholds.moduleUpdateDetail', {
            installed: mod.installedVersion ?? t('thresholds.moduleInstalled'),
            latest: mod.latestVersion,
          }),
        });
      }
    }

    return list;
  }, [t, cpu, memory, disk, services, modules, settings.notificationsEnabled, settings.thresholds]);

  const activeNode = useMemo(
    () => (activeNodeId ? nodes.find((n) => n.id === activeNodeId) ?? null : null),
    [activeNodeId, nodes]
  );

  const value = useMemo<MonitorContextValue>(
    () => ({
      status,
      lastUpdated,
      isRefreshing,
      cpu,
      memory,
      disk,
      gpu,
      info,
      network,
      processes,
      services,
      cpuHistory,
      memHistory,
      netRxHistory,
      netTxHistory,
      totalRxMbps,
      totalTxMbps,
      alerts,
      settings,
      versionInfo,
      checkingVersion,
      modules,
      sshMonitor,
      auth,
      setup,
      nodes,
      activeNodeId,
      activeNode,
      selectNode,
      refreshNodes,
      updateSettings,
      updateThresholds,
      refreshNow,
      refreshVersionInfo,
      refreshModules,
      refreshAuth,
      logoutUser,
    }),
    [
      status,
      lastUpdated,
      isRefreshing,
      cpu,
      memory,
      disk,
      gpu,
      info,
      network,
      processes,
      services,
      cpuHistory,
      memHistory,
      netRxHistory,
      netTxHistory,
      totalRxMbps,
      totalTxMbps,
      alerts,
      settings,
      versionInfo,
      checkingVersion,
      modules,
      sshMonitor,
      auth,
      setup,
      nodes,
      activeNodeId,
      activeNode,
      selectNode,
      refreshNodes,
      updateSettings,
      updateThresholds,
      refreshNow,
      refreshVersionInfo,
      refreshModules,
      refreshAuth,
      logoutUser,
    ]
  );

  return <MonitorContext.Provider value={value}>{children}</MonitorContext.Provider>;
}

export function useMonitor(): MonitorContextValue {
  const ctx = useContext(MonitorContext);
  if (!ctx) throw new Error('useMonitor must be used inside MonitorProvider');
  return ctx;
}
