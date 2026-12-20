export type DiskItem = {
  device: string;
  model: string;
  mount: string;
  fstype?: string;
  fsType?: string;
  sizeGB: number;
  usedGB: number;
  freeGB?: number;
  usage?: number;
  tempC?: number | null;
  readMBps: number;
  writeMBps: number;
  health: 'ok' | 'warn' | 'critical' | string;
};

export type DiskSnapshot = {
  totalGb: number;
  usedGb: number;
  freeGb: number;
  usage: number;
  disks: DiskItem[];
};

export type CpuCoreLoad = {
  core: string;
  usage: number;
  freqGHz?: number | null;
};

export type CpuSnapshot = {
  usage: number;
  name: string;
  core: number;
  arch: string;
  processes: number;
  threads: number;
  host: string;
  kernel: string;
  os: string;
  tempCpu: number | null;
  powerWatts?: number | null;
  load: [number, number, number];
  charge: CpuCoreLoad[];
};

export type NetworkInterface = {
  name: string;
  ip: string;
  mac: string;
  status: 'up' | 'down';
  speedMbps: number;
  rxMbps: number;
  txMbps: number;
  rxBytes: number;
  txBytes: number;
  rxTotalGB: number;
  txTotalGB: number;
};

export type InformationSnapshot = {
  time: string;
  uptimeSeconds?: number;
  hostname?: string;
  os?: string;
  kernel?: string;
  arch?: string;
  serverTime?: string;
};

export type MemorySnapshot = {
  total: number;
  used: number;
  available: number;
  usage: number;
  totalMb: number;
  usedMb: number;
  availableMb: number;
  freeMb: number;
  usagePercent: number;
  totalGb: number;
  usedGb: number;
  freeGb: number;
  cachedGb: number;
  swapTotalGb: number;
  swapUsedGb: number;
  swapUsage: number;
};

export type ServiceItem = {
  name: string;
  state: string;
  sub?: string;
  description?: string;
};

export type ServicesSnapshot = {
  source?: string;
  canControl?: boolean;
  total: number;
  active: number;
  inactive: number;
  failed: number;
  list: ServiceItem[];
};

export type ProcessItem = {
  pid: number;
  user: string;
  command: string;
  cpu: number;
  memMB: number;
  state: string;
  started: string;
};

export type ProcessesSnapshot = {
  total: number;
  running: number;
  processes: ProcessItem[];
};

export type ApiLogEntry = {
  timestamp: string;
  level: string;
  service: string;
  pid: string;
  message: string;
};

export type LogsSnapshot = {
  count?: number;
  source?: string;
  logs: ApiLogEntry[];
};

export type DashboardPayload = {
  type?: string;
  timestamp?: string;
  cpu?: CpuSnapshot;
  memory?: MemorySnapshot;
  disk?: DiskSnapshot;
  information?: InformationSnapshot;
  network?: NetworkInterface[];
  processes?: ProcessesSnapshot;
  services?: ServicesSnapshot;
};

const API_URL_STORAGE_KEY = 'linux-monitor-api-origin';

export function getConfiguredOrigin(): string {
  try {
    const saved = localStorage.getItem(API_URL_STORAGE_KEY)?.trim();
    if (saved) return saved.replace(/\/+$/, '');
  } catch {
    // ignore storage errors
  }

  const envUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');

  return '';
}

export function setConfiguredOrigin(origin: string): void {
  const cleaned = origin.trim().replace(/\/+$/, '');
  try {
    if (cleaned) {
      localStorage.setItem(API_URL_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(API_URL_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getApiBaseUrl(): string {
  const origin = getConfiguredOrigin();
  return origin ? `${origin}/api` : '/api';
}

export function getWsUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const configured = getConfiguredOrigin();

  if (configured) {
    const url = new URL(configured);
    const wsProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${url.host}/ws${normalizedPath}`;
  }

  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProtocol}//${window.location.host}/ws${normalizedPath}`;
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export function getHealth(signal?: AbortSignal) {
  return fetchJson<{ status: string; version: string; timestamp: string }>('/health', signal);
}

export function getDashboardSnapshot(signal?: AbortSignal) {
  return fetchJson<DashboardPayload>('/dashboard', signal);
}

export function getCpuSnapshot(signal?: AbortSignal) {
  return fetchJson<CpuSnapshot>('/cpu', signal);
}

export function getMemorySnapshot(signal?: AbortSignal) {
  return fetchJson<MemorySnapshot>('/memory', signal);
}

export function getDiskSnapshot(signal?: AbortSignal) {
  return fetchJson<DiskSnapshot>('/disk', signal);
}

export function getNetworkSnapshot(signal?: AbortSignal) {
  return fetchJson<NetworkInterface[]>('/network', signal);
}

export function getInformationSnapshot(signal?: AbortSignal) {
  return fetchJson<InformationSnapshot>('/information', signal);
}

export function getServicesSnapshot(signal?: AbortSignal) {
  return fetchJson<ServicesSnapshot>('/services', signal);
}

export async function controlService(
  name: string,
  action: 'start' | 'stop' | 'restart'
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(
    `${getApiBaseUrl()}/services/${encodeURIComponent(name)}/${encodeURIComponent(action)}`,
    { method: 'POST' }
  );
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'OK' : `Erreur HTTP ${response.status}`),
  };
}

export function getProcessesSnapshot(limit = 60, signal?: AbortSignal) {
  return fetchJson<ProcessesSnapshot>(`/processes?limit=${limit}`, signal);
}

export function getLogsSnapshot(count = 120, signal?: AbortSignal) {
  return fetchJson<LogsSnapshot>(`/logs?count=${count}`, signal);
}

export type AlertThresholdsConfig = {
  cpu: number;
  memory: number;
  disk: number;
  temp: number;
  notifyFailedServices: boolean;
};

export type AlertConfig = {
  enabled: boolean;
  discordWebhookUrl: string;
  cooldownMinutes: number;
  thresholds: AlertThresholdsConfig;
};

export function getAlertConfig(signal?: AbortSignal) {
  return fetchJson<AlertConfig>('/alerts/config', signal);
}

export async function saveAlertConfig(
  config: AlertConfig
): Promise<{ ok: boolean; message: string; config?: AlertConfig }> {
  const response = await fetch(`${getApiBaseUrl()}/alerts/config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string; config?: AlertConfig };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Enregistré.' : `Erreur HTTP ${response.status}`),
    config: data.config,
  };
}

export async function testDiscordWebhook(
  discordWebhookUrl?: string
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/alerts/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ discordWebhookUrl }),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Test envoyé !' : `Erreur HTTP ${response.status}`),
  };
}
