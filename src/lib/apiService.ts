import { apiText } from './apiText';
import { t } from './i18n';

export const PANEL_VERSION: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'v1.0.0';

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
  healthPercent: number;
  healthReliable: boolean;
  healthSource?: string;
  healthNote?: string | null;
};

export type PhysicalDisk = {
  device: string;
  model: string;
  sizeGB: number;
  tempC?: number | null;
  readMBps: number;
  writeMBps: number;
  /** « unknown » quand S.M.A.R.T. ne répond pas ; healthPercent est alors absent. */
  health: 'ok' | 'warn' | 'critical' | 'unknown' | string;
  healthPercent?: number | null;
};

export type DiskSnapshot = {
  totalGb: number;
  usedGb: number;
  freeGb: number;
  usage: number;
  disks: DiskItem[];
  /** Tous les disques branchés, montés ou non. Vide avec une ancienne API. */
  physicalDisks: PhysicalDisk[];
};

export type GpuInfo = {
  name: string;
  vendor?: string;
  deviceId?: string;
  pciAddress?: string | null;
  driver?: string | null;
  usage?: number | null;
  memoryUsedMb?: number | null;
  memoryTotalMb?: number | null;
  tempC?: number | null;
  powerWatts?: number | null;
  isVirtual?: boolean;
};

export type GpuSnapshot = {
  available: boolean;
  gpus: GpuInfo[];
};

export type CpuCoreLoad = {
  core: string;
  usage: number;
  freqGHz?: number | null;
};

export type CpuSnapshot = {
  usage: number;
  name: string;
  vendor?: string;
  core: number;
  physicalCores?: number;
  sockets?: number;
  cacheSize?: string;
  virtualization?: string;
  governor?: string;
  avgFreqGHz?: number | null;
  maxFreqGHz?: number | null;
  userPct?: number;
  systemPct?: number;
  iowaitPct?: number;
  stealPct?: number;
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

export type DdosStatus = {
  detected: boolean;
  level: 'normal' | 'warning' | 'critical';
  rxMbps: number;
  txMbps: number;
  synRecvConnections: number;
  rxThresholdMbps: number;
  synThreshold: number;
  summary: string;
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
  buffersGb?: number;
  pageCacheGb?: number;
  slabGb?: number;
  shmemGb?: number;
  dirtyGb?: number;
  activeGb?: number;
  inactiveGb?: number;
  memFreeRawGb?: number;
  swapTotalGb: number;
  swapUsedGb: number;
  swapFreeGb?: number;
  swapUsage: number;
  swappiness?: number | null;
  hugePagesTotal?: number;
  hugePagesFree?: number;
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

export type AlertThresholdsConfig = {
  cpu: number;
  memory: number;
  disk: number;
  temp: number;
  ddosRxMbps?: number;
  ddosSynConnections?: number;
  notifyDdos?: boolean;
  notifyFailedServices: boolean;
};

export type SensitiveCommandRule = {
  id: string;
  name: string;
  category: string;
  pattern: string;
  severity: 'critical' | 'warn' | string;
  enabled: boolean;
  isRegex: boolean;
};

export type SensitiveCommandsConfig = {
  enabled: boolean;
  monitorAllAccounts: boolean;
  accounts: string[];
  rules: SensitiveCommandRule[];
};

export type DailyDigestConfig = {
  enabled: boolean;
  timeZone: string;
  hour: number;
  minute: number;
  lastSentDate?: string | null;
};

export type TelegramChannelConfig = {
  enabled: boolean;
  botToken: string;
  chatId: string;
};

export type NtfyChannelConfig = {
  enabled: boolean;
  serverUrl: string;
  topic: string;
  accessToken: string;
};

export type GotifyChannelConfig = {
  enabled: boolean;
  serverUrl: string;
  appToken: string;
};

export type GenericWebhookChannelConfig = {
  enabled: boolean;
  url: string;
  authHeader: string;
};

export type NotificationChannelsConfig = {
  telegram: TelegramChannelConfig;
  ntfy: NtfyChannelConfig;
  gotify: GotifyChannelConfig;
  genericWebhook: GenericWebhookChannelConfig;
};

export type AlertConfig = {
  enabled: boolean;
  /** Absent avec une API qui n'envoie ses alertes qu'en français. */
  language?: string;
  discordWebhookUrl: string;
  cooldownMinutes: number;
  thresholds: AlertThresholdsConfig;
  sensitiveCommands?: SensitiveCommandsConfig;
  dailyDigest?: DailyDigestConfig;
  channels?: NotificationChannelsConfig;
};

export type MetricHistoryPoint = {
  ts: number;
  timestamp: string;
  cpu: number;
  mem: number;
  disk: number;
  netRx: number;
  netTx: number;
  load1: number;
  temp: number | null;
};

export type MetricHistoryStats = {
  sampleCount: number;
  avgCpu: number;
  maxCpu: number;
  avgMem: number;
  maxMem: number;
  maxDisk: number;
  maxNetRx: number;
  maxNetTx: number;
  maxTemp: number | null;
};

export type MetricHistoryResponse = {
  range: '1h' | '24h' | '7d' | '30d' | string;
  bucketSeconds: number;
  points: MetricHistoryPoint[];
  stats: MetricHistoryStats;
};

export type AuditLogEntry = {
  id: number;
  ts: number;
  timestamp: string;
  category: string;
  severity: 'info' | 'warn' | 'critical' | string;
  action: string;
  actor: string;
  ip: string;
  details: string;
  success: boolean;
};

export type AuditStats24h = {
  total: number;
  failedLogins: number;
  sensitiveCommands: number;
  serviceActions: number;
  moduleActions: number;
};

export type AuditResponse = {
  count: number;
  stats24h: AuditStats24h;
  logs: AuditLogEntry[];
};

export type UpgradablePackage = {
  name: string;
  suite: string;
  newVersion: string;
  currentVersion: string;
  isSecurity: boolean;
};

export type SystemUpdatesSnapshot = {
  supported: boolean;
  totalCount: number;
  securityCount: number;
  checkedAt: string;
  packages: UpgradablePackage[];
  busy: boolean;
  status: string;
  message: string;
  log: string;
  upgradeAllowed: boolean;
};

export type ListeningPortInfo = {
  protocol: string;
  localAddress: string;
  port: number;
  state: string;
  process: string;
  pid: number | null;
};

export type ListeningPortsResponse = {
  source: string;
  count: number;
  ports: ListeningPortInfo[];
};

export type GatewayInfo = {
  gateway: string | null;
  interface: string | null;
};

export type PingResult = {
  target: string;
  resolvedIp?: string | null;
  success: boolean;
  latencyMs?: number | null;
  method: string;
  timestamp: string;
  error?: string | null;
};

export type PanelSessionInfo = {
  sid: string;
  username: string;
  ip: string;
  userAgent: string;
  deviceLabel: string;
  createdAt: string;
  lastSeen: string;
  expiresAt: string;
  isCurrent: boolean;
};

export type PanelSessionsResponse = {
  enabled: boolean;
  count: number;
  sessions: PanelSessionInfo[];
};

export type DiskPrediction = {
  status: 'insufficient_data' | 'stable' | 'filling' | string;
  confidence: 'low' | 'medium' | 'high' | string;
  currentUsagePct: number;
  freeGb: number;
  totalGb: number;
  dailyGrowthPct: number;
  dailyGrowthGb: number;
  daysUntilFull: number | null;
  daysUntil90Pct: number | null;
  predictedFullDate: string | null;
  observationHours: number;
  sampleCount: number;
  summary: string;
};

export type PowerStatusSnapshot = {
  rebootRequired: boolean;
  packages: string[];
  canPowerControl: boolean;
  authEnabled: boolean;
  pendingAction: boolean;
  pendingActionType: string | null;
};

export type ComponentVersionInfo = {
  current: string;
  latest: string | null;
  updateAvailable: boolean;
  releaseUrl: string;
};

export type SystemVersionInfo = {
  api: ComponentVersionInfo;
  dashboard: ComponentVersionInfo;
  checkedAt: string;
  canWebUpdate?: boolean;
};

export type UpdateStatusSnapshot = {
  canWebUpdate: boolean;
  state: 'idle' | 'running' | 'succeeded' | 'failed' | string;
  message: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  logTail?: string;
};

export type DiskFolderEntry = {
  name: string;
  path: string;
  isDirectory?: boolean;
  sizeBytes: number;
  sizeMB: number;
  sizeGB: number;
  percent: number;
};

export type DiskFoldersSnapshot = {
  path: string;
  parentPath: string | null;
  totalBytes: number;
  totalGB: number;
  truncated: boolean;
  folders: DiskFolderEntry[];
};

export type ModuleSummary = {
  id: string;
  name: string;
  description: string;
  category: string;
  repo: string;
  repoUrl: string;
  installed: boolean;
  running: boolean;
  serviceStatus: string;
  installedVersion: string | null;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseUrl: string;
  busy: boolean;
  busyAction: string | null;
  lastTaskState: string;
  lastTaskMessage: string;
  lastTaskLog: string;
};

export type SshMonitorConfig = {
  webhookUrl: string;
  whitelist: string[];
};

export type SshConnectedUser = {
  user: string;
  ip: string;
  tty: string;
  since: string;
  duration: string;
};

export type SshMonitorStats = {
  whitelistCount: number;
  activeSessionsCount: number;
  recentAlertsCount: number;
  webhookConfigured: boolean;
};

export type SshMonitorDetails = {
  summary: ModuleSummary;
  config: SshMonitorConfig;
  stats: SshMonitorStats;
  connectedUsers: SshConnectedUser[];
  recentLogs: string[];
};

export type BackupRestoreConfig = {
  enabled: boolean;
  sources: string[];
  destination: string;
  retention: number;
  schedule: 'daily' | 'weekly' | string;
  notifyDiscord?: boolean;
  discordWebhookUrl?: string;
};

export type BackupArchiveInfo = {
  id: string;
  createdAt: string;
  sizeBytes: number;
};

export type BackupRestoreDetails = {
  summary: ModuleSummary;
  config: BackupRestoreConfig;
  backups: BackupArchiveInfo[];
  timerStatus: string;
};

export type UpdateSchedulerConfig = {
  enabled: boolean;
  schedule: 'daily' | 'weekly';
  time: string;
  rebootIfRequired: boolean;
  notifyDiscord?: boolean;
  discordWebhookUrl?: string;
};

export type UpdateSchedulerDetails = {
  summary: ModuleSummary;
  config: UpdateSchedulerConfig;
  timerStatus: string;
};

export type PanelRole = 'admin' | 'operator' | 'viewer';

export type AuthStatusResponse = {
  enabled: boolean;
  authenticated: boolean;
  hasPassword: boolean;
  username: string | null;
  displayName?: string | null;
  role?: PanelRole | null;
  isPrimaryAdmin?: boolean;
};

export type PanelUserInfo = {
  id: number;
  username: string;
  displayName: string;
  role: PanelRole;
  enabled: boolean;
  isPrimaryAdmin: boolean;
  createdAt: string;
  createdBy: string;
  lastLoginAt?: string | null;
  activeSessions: number;
};

export type AdminUsersResponse = {
  users: PanelUserInfo[];
  stats: {
    total: number;
    admins: number;
    operators: number;
    viewers: number;
    disabled: number;
    activeSessions: number;
  };
};

export type OpsLogCategory = 'note' | 'maintenance' | 'incident' | 'deployment';

export type OpsLogEntry = {
  id: number;
  timestamp: string;
  author: string;
  authorRole: PanelRole;
  category: OpsLogCategory;
  message: string;
  syncedDiscord: boolean;
};

export type SetupModuleOption = {
  id: string;
  name: string;
  description: string;
  category: string;
  repo: string;
  installed: boolean;
};

/** Les détails du serveur manquent une fois le panel configuré, et avant la saisie du code d'installation. */
export type SetupStatusResponse = {
  completed: boolean;
  hostname?: string;
  os?: string;
  kernel?: string;
  apiVersion?: string;
  sshMonitorInstalled?: boolean;
  modules?: SetupModuleOption[];
};

export type SetupCompletePayload = {
  auth: {
    enabled: true;
    username: string;
    password: string;
  };
  discord?: {
    enabled: boolean;
    language: string;
    webhookUrl?: string;
    cooldownMinutes: number;
    thresholds: AlertThresholdsConfig;
    sensitiveCommandsEnabled: boolean;
    monitorAllAccounts: boolean;
    accounts?: string[];
    dailyDigestEnabled: boolean;
    dailyDigestTimeZone: string;
    dailyDigestHour: number;
    dailyDigestMinute: number;
  };
  installSshMonitor?: boolean;
  installModules?: string[];
};

const API_URL_STORAGE_KEY = 'linux-monitor-api-origin';
const AUTH_TOKEN_STORAGE_KEY = 'linux-monitor-auth-token';

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Normalement la session tient dans un cookie HttpOnly, illisible depuis JavaScript.
 * Le jeton n'est gardé que pour une API sur une autre adresse, qui ne reçoit pas ce cookie.
 */
export function setStoredToken(token: string | null): void {
  try {
    if (token && getConfiguredOrigin()) sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    else sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getConfiguredOrigin(): string {
  try {
    const saved = localStorage.getItem(API_URL_STORAGE_KEY)?.trim();
    if (saved) return saved.replace(/\/+$/, '');
  } catch {
    // ignore
  }

  const envUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');

  return '';
}

// Les versions précédentes gardaient toujours le jeton : on efface celui qui ne sert plus.
if (!getConfiguredOrigin()) setStoredToken(null);

export function setConfiguredOrigin(origin: string): void {
  const cleaned = origin.trim().replace(/\/+$/, '');
  setStoredToken(null); // il appartient à l'ancien serveur : le nouveau ne doit pas le recevoir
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
    const token = getStoredToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const url = new URL(configured);
    const wsProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${url.host}/ws${normalizedPath}${qs}`;
  }

  // Same-origin WebSocket automatically sends the HttpOnly session cookie (no token in URL)
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProtocol}//${window.location.host}/ws${normalizedPath}`;
}

const ACTIVE_NODE_STORAGE_KEY = 'linux-monitor-active-node';

export function getActiveNodeId(): string | null {
  try {
    const val = sessionStorage.getItem(ACTIVE_NODE_STORAGE_KEY)?.trim();
    return val || null;
  } catch {
    return null;
  }
}

export function setActiveNodeId(nodeId: string | null): void {
  try {
    if (nodeId && nodeId !== 'local') sessionStorage.setItem(ACTIVE_NODE_STORAGE_KEY, nodeId);
    else sessionStorage.removeItem(ACTIVE_NODE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function authHeaders(extra?: Record<string, string>, skipNodeTarget = false): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!skipNodeTarget) {
    const targetNode = getActiveNodeId();
    if (targetNode) headers['X-Target-Node'] = targetNode;
  }
  return headers;
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    signal,
    credentials: 'include',
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export function getHealth(signal?: AbortSignal) {
  return fetchJson<{ status: string; version: string; dashboardVersion?: string; timestamp: string }>(
    '/health',
    signal
  );
}

export function getVersionInfo(force = false, signal?: AbortSignal) {
  return fetchJson<SystemVersionInfo>(`/version${force ? '?force=true' : ''}`, signal);
}

export function getAuthStatus(signal?: AbortSignal) {
  return fetchJson<AuthStatusResponse>('/auth/status', signal);
}

export async function login(
  username: string,
  password: string
): Promise<{ ok: boolean; message: string; username?: string; token?: string }> {
  const response = await fetch(`${getApiBaseUrl()}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    username?: string;
    token?: string;
  };
  if (response.ok && data.ok && data.token) {
    setStoredToken(data.token);
  }
  return {
    ok: response.ok && Boolean(data.ok),
    message: apiText(data, 'message') ?? (response.ok ? t('requests.loggedIn') : t('requests.invalidCredentials')),
    username: data.username,
    token: data.token,
  };
}

export async function logout(): Promise<void> {
  const headers = authHeaders(); // avant d'effacer le jeton, sinon le serveur ne sait pas quelle session fermer
  setStoredToken(null);
  try {
    await fetch(`${getApiBaseUrl()}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers,
    });
  } catch {
    // ignore
  }
}

export async function updateAuthConfig(payload: {
  enabled: true;
  username: string;
  password?: string;
}): Promise<{ ok: boolean; message: string; enabled?: boolean; hasPassword?: boolean; username?: string }> {
  const response = await fetch(`${getApiBaseUrl()}/auth/config`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    enabled?: boolean;
    hasPassword?: boolean;
    username?: string;
    token?: string;
  };
  if (response.ok && data.ok) {
    setStoredToken(data.token ?? null);
  }
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.savedDot') : t('requests.httpError', { status: response.status })),
    enabled: data.enabled,
    hasPassword: data.hasPassword,
    username: data.username,
  };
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

export function getGpuSnapshot(signal?: AbortSignal) {
  return fetchJson<GpuSnapshot>('/gpu', signal);
}

export function getDiskFolders(path = '/', limit = 15, signal?: AbortSignal) {
  return fetchJson<DiskFoldersSnapshot>(
    `/disk/folders?path=${encodeURIComponent(path)}&limit=${limit}`,
    signal
  );
}

export function getWebUpdateStatus(signal?: AbortSignal) {
  return fetchJson<UpdateStatusSnapshot>('/version/update-status', signal);
}

export async function triggerWebUpdate(): Promise<{
  ok: boolean;
  message: string;
  status?: UpdateStatusSnapshot;
}> {
  const response = await fetch(`${getApiBaseUrl()}/version/update`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    status?: UpdateStatusSnapshot;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.updateStarted') : t('requests.httpError', { status: response.status })),
    status: data.status,
  };
}

export function getNetworkSnapshot(signal?: AbortSignal) {
  return fetchJson<NetworkInterface[]>('/network', signal);
}

export function getDdosStatus(signal?: AbortSignal) {
  return fetchJson<DdosStatus>('/network/ddos', signal);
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
    { method: 'POST', credentials: 'include', headers: authHeaders() }
  );
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: apiText(data, 'message') ?? (response.ok ? 'OK' : t('requests.httpError', { status: response.status })),
  };
}

export function getProcessesSnapshot(limit = 60, signal?: AbortSignal) {
  return fetchJson<ProcessesSnapshot>(`/processes?limit=${limit}`, signal);
}

export function getLogsSnapshot(count = 120, signal?: AbortSignal) {
  return fetchJson<LogsSnapshot>(`/logs?count=${count}`, signal);
}

export type AccountItem = {
  username: string;
  uid: number;
  home?: string;
  shell?: string;
  isSystem?: boolean;
  lastLogin?: string | null;
};

export type AccountsSnapshot = {
  accounts: AccountItem[];
};

export type AccountLogsSnapshot = {
  username: string;
  count?: number;
  source?: string;
  logs: ApiLogEntry[];
};

export function getAccounts(signal?: AbortSignal) {
  return fetchJson<AccountsSnapshot>('/accounts', signal);
}

export function getAccountLogs(username: string, count = 200, signal?: AbortSignal) {
  return fetchJson<AccountLogsSnapshot>(
    `/accounts/${encodeURIComponent(username)}/logs?count=${count}`,
    signal,
  );
}

export function getAlertConfig(signal?: AbortSignal) {
  return fetchJson<AlertConfig>('/alerts/config', signal);
}

export async function saveAlertConfig(
  config: AlertConfig
): Promise<{ ok: boolean; message: string; config?: AlertConfig }> {
  const response = await fetch(`${getApiBaseUrl()}/alerts/config`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(config),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string; config?: AlertConfig };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.savedDot') : t('requests.httpError', { status: response.status })),
    config: data.config,
  };
}

export async function testDiscordWebhook(
  discordWebhookUrl?: string,
  language?: string
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/alerts/test`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ discordWebhookUrl, language }),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.testSent') : t('requests.httpError', { status: response.status })),
  };
}

export async function testAlertChannel(
  channel: 'telegram' | 'ntfy' | 'gotify' | 'webhook',
  channels?: NotificationChannelsConfig
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/alerts/test-channel`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ channel, channels }),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Test envoyé !' : `Erreur HTTP ${response.status}`),
  };
}

export function getModules(force = false, signal?: AbortSignal) {
  return fetchJson<{ modules: ModuleSummary[] }>(`/modules${force ? '?force=true' : ''}`, signal);
}

export function getSshMonitorDetails(force = false, signal?: AbortSignal) {
  return fetchJson<SshMonitorDetails>(`/modules/ssh-monitor${force ? '?force=true' : ''}`, signal);
}

export function getBackupRestoreDetails(force = false, signal?: AbortSignal) {
  return fetchJson<BackupRestoreDetails>(`/modules/backup-restore${force ? '?force=true' : ''}`, signal);
}

export function getUpdateSchedulerDetails(force = false, signal?: AbortSignal) {
  return fetchJson<UpdateSchedulerDetails>(`/modules/system-updates${force ? '?force=true' : ''}`, signal);
}

async function postModuleAction(path: string, body?: unknown): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(body !== undefined ? { 'Content-Type': 'application/json' } : undefined),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: apiText(data, 'message') ?? (response.ok ? 'OK' : t('requests.httpError', { status: response.status })),
  };
}

export function installSshMonitor() {
  return postModuleAction('/modules/ssh-monitor/install');
}

export function updateSshMonitor() {
  return postModuleAction('/modules/ssh-monitor/update');
}

export function uninstallSshMonitor() {
  return postModuleAction('/modules/ssh-monitor/uninstall');
}

export function installBackupRestore() {
  return postModuleAction('/modules/backup-restore/install');
}

export function updateBackupRestore() {
  return postModuleAction('/modules/backup-restore/update');
}

export function uninstallBackupRestore() {
  return postModuleAction('/modules/backup-restore/uninstall');
}

export function installUpdateScheduler() {
  return postModuleAction('/modules/system-updates/install');
}

export function updateUpdateScheduler() {
  return postModuleAction('/modules/system-updates/update');
}

export function uninstallUpdateScheduler() {
  return postModuleAction('/modules/system-updates/uninstall');
}

export function runSystemUpdateScheduler() {
  return postModuleAction('/modules/system-updates/run');
}

export async function saveUpdateSchedulerConfig(
  config: UpdateSchedulerConfig
): Promise<{ ok: boolean; message: string; config?: UpdateSchedulerConfig }> {
  const response = await fetch(`${getApiBaseUrl()}/modules/system-updates/config`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(config),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    config?: UpdateSchedulerConfig;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.savedDot') : t('requests.httpError', { status: response.status })),
    config: data.config,
  };
}

export function createBackup() {
  return postModuleAction('/modules/backup-restore/backup');
}

export function restoreBackup(backupId: string) {
  return postModuleAction('/modules/backup-restore/restore', { backupId });
}

export async function exportBackup(backupId: string): Promise<void> {
  const response = await fetch(
    `${getApiBaseUrl()}/modules/backup-restore/export/${encodeURIComponent(backupId)}`,
    {
      credentials: 'include',
      headers: authHeaders(),
    }
  );
  if (!response.ok) {
    throw new Error(t('requests.failedToExportTheArchive', { status: response.status }));
  }

  const objectUrl = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = backupId;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export async function saveBackupRestoreConfig(
  config: BackupRestoreConfig
): Promise<{ ok: boolean; message: string; config?: BackupRestoreConfig }> {
  const response = await fetch(`${getApiBaseUrl()}/modules/backup-restore/config`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(config),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    config?: BackupRestoreConfig;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.savedDot') : t('requests.httpError', { status: response.status })),
    config: data.config,
  };
}

export function controlSshMonitorService(action: 'start' | 'stop' | 'restart') {
  return postModuleAction(`/modules/ssh-monitor/service/${encodeURIComponent(action)}`);
}

export async function updateSshMonitorConfig(payload: {
  webhookUrl?: string;
  whitelist?: string[];
}): Promise<{ ok: boolean; message: string; config?: SshMonitorConfig }> {
  const response = await fetch(`${getApiBaseUrl()}/modules/ssh-monitor/config`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string; config?: SshMonitorConfig };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.savedDot') : t('requests.httpError', { status: response.status })),
    config: data.config,
  };
}

export async function addSshWhitelistIp(
  ip: string
): Promise<{ ok: boolean; message: string; config?: SshMonitorConfig }> {
  const response = await fetch(`${getApiBaseUrl()}/modules/ssh-monitor/whitelist`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ip }),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string; config?: SshMonitorConfig };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.ipAdded') : t('requests.httpError', { status: response.status })),
    config: data.config,
  };
}

export async function removeSshWhitelistIp(
  ip: string
): Promise<{ ok: boolean; message: string; config?: SshMonitorConfig }> {
  const response = await fetch(
    `${getApiBaseUrl()}/modules/ssh-monitor/whitelist/${encodeURIComponent(ip)}`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(),
    }
  );
  const data = (await response.json()) as { ok?: boolean; message?: string; config?: SshMonitorConfig };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.ipRemoved') : t('requests.httpError', { status: response.status })),
    config: data.config,
  };
}

export function getMetricsHistory(range: '1h' | '24h' | '7d' | '30d' = '24h', signal?: AbortSignal) {
  return fetchJson<MetricHistoryResponse>(`/history?range=${encodeURIComponent(range)}`, signal);
}

export function getAuditLogs(
  params?: { category?: string; severity?: string; search?: string; limit?: number },
  signal?: AbortSignal
) {
  const qs = new URLSearchParams();
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  if (params?.severity && params.severity !== 'all') qs.set('severity', params.severity);
  if (params?.search?.trim()) qs.set('search', params.search.trim());
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return fetchJson<AuditResponse>(`/audit${query ? `?${query}` : ''}`, signal);
}

export function getSystemUpdates(refresh = false, signal?: AbortSignal) {
  return fetchJson<SystemUpdatesSnapshot>(`/system/updates${refresh ? '?refresh=true' : ''}`, signal);
}

export function getSystemUpdatesStatus(signal?: AbortSignal) {
  return fetchJson<SystemUpdatesSnapshot>('/system/updates/status', signal);
}

export async function triggerSystemUpgrade(): Promise<{
  ok: boolean;
  message: string;
  status?: SystemUpdatesSnapshot;
}> {
  const response = await fetch(`${getApiBaseUrl()}/system/updates/upgrade`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    status?: SystemUpdatesSnapshot;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.updateStarted') : t('requests.httpError', { status: response.status })),
    status: data.status,
  };
}

export function getListeningPorts(signal?: AbortSignal) {
  return fetchJson<ListeningPortsResponse>('/network/ports', signal);
}

export function getDefaultGateway(signal?: AbortSignal) {
  return fetchJson<GatewayInfo>('/network/gateway', signal);
}

export async function runPing(target: string, signal?: AbortSignal): Promise<PingResult> {
  const response = await fetch(
    `${getApiBaseUrl()}/network/ping?target=${encodeURIComponent(target)}`,
    {
      signal,
      credentials: 'include',
      headers: authHeaders(),
    }
  );
  const data = (await response.json()) as PingResult;
  return data;
}

export async function sendDailyDigestNow(
  discordWebhookUrl?: string
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/alerts/digest/send`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ discordWebhookUrl }),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.dailyReportSent') : t('requests.httpError', { status: response.status })),
  };
}

export async function testSensitiveCommand(payload: {
  command: string;
  username?: string;
  sendDiscord?: boolean;
}): Promise<{
  ok: boolean;
  matched?: boolean;
  rule?: SensitiveCommandRule;
  redactedCommand?: string;
  discordStatus?: string | null;
  message: string;
}> {
  const response = await fetch(`${getApiBaseUrl()}/alerts/sensitive-test`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    matched?: boolean;
    rule?: SensitiveCommandRule;
    redactedCommand?: string;
    discordStatus?: string | null;
    message?: string;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    matched: data.matched,
    rule: data.rule,
    redactedCommand: data.redactedCommand,
    discordStatus: apiText(data, 'discordStatus'),
    message: apiText(data, 'message') ?? (response.ok ? 'OK' : t('requests.httpError', { status: response.status })),
  };
}

export function getSetupStatus(signal?: AbortSignal) {
  return fetchJson<SetupStatusResponse>('/setup/status', signal);
}

export async function completeSetup(
  payload: SetupCompletePayload
): Promise<{
  ok: boolean;
  message: string;
  token?: string;
  authEnabled?: boolean;
  username?: string;
  moduleMessage?: string;
}> {
  const response = await fetch(`${getApiBaseUrl()}/setup/complete`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (response.status === 404) {
    return { ok: false, message: t('requests.thisPanelIsAlreadySet') };
  }
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    token?: string;
    authEnabled?: boolean;
    username?: string;
    moduleMessage?: string;
  };
  if (response.ok && data.ok && data.token) {
    setStoredToken(data.token);
  }
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.setupComplete') : t('requests.httpError', { status: response.status })),
    token: data.token,
    authEnabled: data.authEnabled,
    username: data.username,
    moduleMessage: data.moduleMessage,
  };
}

export async function testSetupDiscordWebhook(
  discordWebhookUrl: string,
  language: string
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/setup/test-webhook`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ discordWebhookUrl, language }),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.embedSent') : t('requests.httpError', { status: response.status })),
  };
}

export function getActiveSessions(signal?: AbortSignal) {
  return fetchJson<PanelSessionsResponse>('/auth/sessions', signal);
}

export async function revokeSession(sid: string): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/auth/sessions/${encodeURIComponent(sid)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.sessionRevoked') : t('requests.httpError', { status: response.status })),
  };
}

export async function revokeAllSessions(keepCurrent = false): Promise<{
  ok: boolean;
  revokedCount?: number;
  keepCurrent?: boolean;
  token?: string | null;
  message: string;
}> {
  const response = await fetch(`${getApiBaseUrl()}/auth/sessions/revoke-all`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ keepCurrent }),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    revokedCount?: number;
    keepCurrent?: boolean;
    token?: string | null;
    message?: string;
  };
  if (response.ok && data.ok) {
    setStoredToken(keepCurrent ? (data.token ?? null) : null);
  }
  return {
    ok: response.ok && Boolean(data.ok),
    revokedCount: data.revokedCount,
    keepCurrent: data.keepCurrent,
    token: data.token,
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.sessionsRevoked') : t('requests.httpError', { status: response.status })),
  };
}

export function getDiskPrediction(signal?: AbortSignal) {
  return fetchJson<DiskPrediction>('/disk/prediction', signal);
}

export function getPowerStatus(signal?: AbortSignal) {
  return fetchJson<PowerStatusSnapshot>('/system/power/status', signal);
}

export async function triggerPowerAction(
  action: 'reboot' | 'shutdown',
  password: string,
  confirmation: string
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/system/power/${action}`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ password, confirmation }),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.actionTriggered') : t('requests.httpError', { status: response.status })),
  };
}


export type NodeSummary = {
  id: string;
  name: string;
  group: string;
  url: string;
  allowInsecureTls: boolean;
  hasApiKey: boolean;
  apiKeyPreview: string;
  createdAt: string;
  status: 'online' | 'offline' | 'unauthorized' | 'forbidden' | 'unknown' | string;
  error?: string | null;
  latencyMs?: number | null;
  hostname?: string | null;
  os?: string | null;
  apiVersion?: string | null;
  apiLatestVersion?: string | null;
  apiUpdateAvailable?: boolean;
  dashboardVersion?: string | null;
  dashboardUpdateAvailable?: boolean;
  aptPendingCount?: number | null;
  aptSecurityCount?: number | null;
  cpuUsage?: number | null;
  memoryUsage?: number | null;
  diskUsage?: number | null;
  coreCount?: number | null;
  checkedAt?: string;
};

export type AgentActiveConnection = {
  masterIp: string;
  masterHost: string;
  permission: 'readonly' | 'full' | string;
  firstSeenAt: string;
  lastSeenAt: string;
  secondsAgo: number;
  requestCount: number;
  lastEndpoint: string;
};

export type NodeAgentConfig = {
  enabled: boolean;
  permission: 'readonly' | 'full' | string;
  allowedMasterIps?: string[];
  hasKey: boolean;
  apiKeyPreview: string;
  updatedAt?: string;
  activeConnections?: AgentActiveConnection[];
};

export function getAccountCommandsSnapshot(username: string, count = 200, signal?: AbortSignal) {
  return fetchJson<{ source?: string; logs?: ApiLogEntry[] }>(
    `/accounts/${encodeURIComponent(username)}/commands?count=${count}`,
    signal
  );
}

export async function getNodes(probe = true): Promise<NodeSummary[]> {
  const response = await fetch(`${getApiBaseUrl()}/nodes?probe=${probe ? 'true' : 'false'}`, {
    credentials: 'include',
    headers: authHeaders(undefined, true),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as { nodes?: NodeSummary[] };
  return data.nodes ?? [];
}

export async function createNode(payload: {
  name: string;
  group: string;
  url: string;
  apiKey: string;
  allowInsecureTls: boolean;
}): Promise<{ ok: boolean; message: string; node?: NodeSummary }> {
  const response = await fetch(`${getApiBaseUrl()}/nodes`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }, true),
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string; node?: NodeSummary };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.nodeAdded') : t('requests.httpError', { status: response.status })),
    node: data.node,
  };
}

export async function updateNode(
  id: string,
  payload: {
    name: string;
    group: string;
    url: string;
    apiKey?: string;
    allowInsecureTls: boolean;
  }
): Promise<{ ok: boolean; message: string; node?: NodeSummary }> {
  const response = await fetch(`${getApiBaseUrl()}/nodes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }, true),
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string; node?: NodeSummary };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.nodeUpdated') : t('requests.httpError', { status: response.status })),
    node: data.node,
  };
}

export async function deleteNode(id: string): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/nodes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(undefined, true),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.nodeDeleted') : t('requests.httpError', { status: response.status })),
  };
}

export async function testNode(id: string): Promise<{ ok: boolean; message: string; node?: NodeSummary }> {
  const response = await fetch(`${getApiBaseUrl()}/nodes/${encodeURIComponent(id)}/test`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(undefined, true),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string; node?: NodeSummary };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.testComplete') : t('requests.httpError', { status: response.status })),
    node: data.node,
  };
}

export async function getNodeAgentConfig(): Promise<NodeAgentConfig> {
  const response = await fetch(`${getApiBaseUrl()}/nodes/agent`, {
    credentials: 'include',
    headers: authHeaders(undefined, true),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as NodeAgentConfig;
}

export async function updateNodeAgentConfig(payload: {
  enabled: boolean;
  permission: 'readonly' | 'full';
  allowedMasterIps?: string[];
}): Promise<{ ok: boolean; message: string; generatedKey?: string | null; agent?: NodeAgentConfig }> {
  const response = await fetch(`${getApiBaseUrl()}/nodes/agent`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }, true),
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    generatedKey?: string | null;
    agent?: NodeAgentConfig;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.configurationSaved') : t('requests.httpError', { status: response.status })),
    generatedKey: data.generatedKey,
    agent: data.agent,
  };
}

export async function rotateNodeAgentKey(): Promise<{
  ok: boolean;
  message: string;
  apiKey?: string;
  agent?: NodeAgentConfig;
}> {
  const response = await fetch(`${getApiBaseUrl()}/nodes/agent/rotate-key`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(undefined, true),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    message?: string;
    apiKey?: string;
    agent?: NodeAgentConfig;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.keyRegenerated') : t('requests.httpError', { status: response.status })),
    apiKey: data.apiKey,
    agent: data.agent,
  };
}


export type ServerNoteSnapshot = {
  content: string;
  updatedAt: string;
  entriesCount?: number;
  latestEntry?: OpsLogEntry | null;
};

export function getServerNote(signal?: AbortSignal) {
  return fetchJson<ServerNoteSnapshot>('/system/note', signal);
}

export function getOpsLogEntries(limit = 60, signal?: AbortSignal) {
  return fetchJson<{ entries: OpsLogEntry[]; pinned: ServerNoteSnapshot }>(
    `/system/note/entries?limit=${limit}`,
    signal
  );
}

export async function addOpsLogEntry(payload: {
  message: string;
  category: OpsLogCategory;
  notifyDiscord: boolean;
}): Promise<{ ok: boolean; message: string; entry?: OpsLogEntry }> {
  const response = await fetch(`${getApiBaseUrl()}/system/note/entries`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    message?: string;
    entry?: OpsLogEntry;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Note publiée.' : `Erreur HTTP ${response.status}`),
    entry: data.entry,
  };
}

export async function deleteOpsLogEntry(id: number): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/system/note/entries/${id}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
  const data = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Entrée supprimée.' : `Erreur HTTP ${response.status}`),
  };
}

export function getAdminUsers(signal?: AbortSignal) {
  return fetchJson<AdminUsersResponse>('/admin/users', signal);
}

export async function createAdminUser(payload: {
  username: string;
  displayName?: string;
  role: PanelRole;
  password: string;
}): Promise<{ ok: boolean; message: string; user?: PanelUserInfo }> {
  const response = await fetch(`${getApiBaseUrl()}/admin/users`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    message?: string;
    user?: PanelUserInfo;
  };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Compte créé.' : `Erreur HTTP ${response.status}`),
    user: data.user,
  };
}

export async function updateAdminUser(
  id: number,
  payload: { displayName?: string; role?: PanelRole; enabled?: boolean; password?: string }
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/admin/users/${id}`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Compte mis à jour.' : `Erreur HTTP ${response.status}`),
  };
}

export async function deleteAdminUser(id: number): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/admin/users/${id}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
  const data = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Compte supprimé.' : `Erreur HTTP ${response.status}`),
  };
}

export async function revokeAdminUserSessions(id: number): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(`${getApiBaseUrl()}/admin/users/${id}/revoke-sessions`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
  const data = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  return {
    ok: response.ok && Boolean(data.ok),
    message: data.message ?? (response.ok ? 'Sessions révoquées.' : `Erreur HTTP ${response.status}`),
  };
}

export async function saveServerNote(
  content: string
): Promise<{ ok: boolean; message: string; note?: ServerNoteSnapshot }> {
  const response = await fetch(`${getApiBaseUrl()}/system/note`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ content }),
  });

  const raw = await response.text();
  let data: { ok?: boolean; message?: string; note?: ServerNoteSnapshot } = {};
  if (raw.trim()) {
    try {
      data = JSON.parse(raw) as { ok?: boolean; message?: string; note?: ServerNoteSnapshot };
    } catch {
      // non-JSON response body
    }
  }

  if (response.status === 404) {
    return {
      ok: false,
      message: t('requests.routeApiSystemNoteIs'),
    };
  }

  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.noteSaved') : t('requests.httpError', { status: response.status })),
    note: data.note,
  };
}


export type DockerContainerInfo = {
  id: string;
  name: string;
  image: string;
  state: string;
  status: string;
  ports: string;
  createdAt: string;
  cpuPerc: string;
  memUsage: string;
  memPerc: string;
};

export type DockerMonitorDetails = {
  summary: ModuleSummary;
  dockerAvailable: boolean;
  dockerVersion?: string | null;
  dockerError?: string | null;
  total: number;
  running: number;
  stopped: number;
  containers: DockerContainerInfo[];
};

export function getDockerMonitorDetails(force = false, signal?: AbortSignal) {
  return fetchJson<DockerMonitorDetails>(
    `/modules/docker-monitor${force ? '?force=true' : ''}`,
    signal
  );
}

export async function controlDockerContainer(
  id: string,
  action: 'start' | 'stop' | 'restart'
): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(
    `${getApiBaseUrl()}/modules/docker-monitor/containers/${encodeURIComponent(id)}/${action}`,
    {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
    }
  );
  const raw = await response.text();
  let data: { ok?: boolean; message?: string } = {};
  if (raw.trim()) {
    try {
      data = JSON.parse(raw) as { ok?: boolean; message?: string };
    } catch {
      // ignore
    }
  }
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.actionExecuted') : t('requests.httpError', { status: response.status })),
  };
}

export async function getDockerContainerLogs(
  id: string,
  tail = 150
): Promise<{ ok: boolean; logs: string; message?: string }> {
  const response = await fetch(
    `${getApiBaseUrl()}/modules/docker-monitor/containers/${encodeURIComponent(id)}/logs?tail=${tail}`,
    {
      credentials: 'include',
      headers: authHeaders(),
    }
  );
  const raw = await response.text();
  let data: { ok?: boolean; logs?: string; message?: string } = {};
  if (raw.trim()) {
    try {
      data = JSON.parse(raw) as { ok?: boolean; logs?: string; message?: string };
    } catch {
      // ignore
    }
  }
  return {
    ok: response.ok && Boolean(data.ok),
    logs: data.logs ?? '',
    message: apiText(data, 'message'),
  };
}

async function postDockerModuleAction(action: 'install' | 'update' | 'uninstall') {
  const response = await fetch(`${getApiBaseUrl()}/modules/docker-monitor/${action}`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
  const raw = await response.text();
  let data: { ok?: boolean; message?: string } = {};
  if (raw.trim()) {
    try {
      data = JSON.parse(raw) as { ok?: boolean; message?: string };
    } catch {
      // ignore
    }
  }
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.operationStarted') : t('requests.httpError', { status: response.status })),
  };
}

export function installDockerMonitor() {
  return postDockerModuleAction('install');
}
export function updateDockerMonitor() {
  return postDockerModuleAction('update');
}
export function uninstallDockerMonitor() {
  return postDockerModuleAction('uninstall');
}


export type SpeedtestSample = {
  timestamp: string;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  server: string;
  trigger: 'manual' | 'scheduled' | string;
};

export type SpeedtestConfig = {
  scheduleEnabled: boolean;
  intervalHours: number;
  notifyDiscord: boolean;
  notifyOnlyIfSlow: boolean;
  minDownloadMbps: number;
  discordWebhookUrl: string;
  lastRunAt?: string | null;
};

export type SpeedtestDetails = {
  summary: ModuleSummary;
  config: SpeedtestConfig;
  testRunning: boolean;
  lastError?: string | null;
  latest?: SpeedtestSample | null;
  avgDownloadMbps: number;
  avgUploadMbps: number;
  avgPingMs: number;
  history: SpeedtestSample[];
};

export function getSpeedtestDetails(force = false, signal?: AbortSignal) {
  return fetchJson<SpeedtestDetails>(`/modules/speedtest${force ? '?force=true' : ''}`, signal);
}

async function postSpeedtestAction(action: 'install' | 'update' | 'uninstall' | 'run') {
  const response = await fetch(`${getApiBaseUrl()}/modules/speedtest/${action}`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
  const raw = await response.text();
  let data: { ok?: boolean; message?: string } = {};
  if (raw.trim()) {
    try { data = JSON.parse(raw) as { ok?: boolean; message?: string }; } catch {}
  }
  return {
    ok: response.ok && Boolean(data.ok),
    message: apiText(data, 'message') ?? (response.ok ? 'OK' : t('requests.httpError', { status: response.status })),
  };
}

export function installSpeedtest() { return postSpeedtestAction('install'); }
export function updateSpeedtest() { return postSpeedtestAction('update'); }
export function uninstallSpeedtest() { return postSpeedtestAction('uninstall'); }
export function runSpeedtestNow() { return postSpeedtestAction('run'); }

export async function updateSpeedtestConfig(payload: {
  scheduleEnabled: boolean;
  intervalHours: number;
  notifyDiscord: boolean;
  notifyOnlyIfSlow: boolean;
  minDownloadMbps: number;
  discordWebhookUrl: string;
}): Promise<{ ok: boolean; message: string; config?: SpeedtestConfig }> {
  const response = await fetch(`${getApiBaseUrl()}/modules/speedtest/config`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const raw = await response.text();
  let data: { ok?: boolean; message?: string; config?: SpeedtestConfig } = {};
  if (raw.trim()) {
    try { data = JSON.parse(raw) as { ok?: boolean; message?: string; config?: SpeedtestConfig }; } catch {}
  }
  return {
    ok: response.ok && Boolean(data.ok),
    message:
      apiText(data, 'message') ??
      (response.ok ? t('requests.savedDot') : t('requests.httpError', { status: response.status })),
    config: data.config,
  };
}


export type FirewallAction = 'allow' | 'deny' | 'reject' | 'limit';
export type FirewallFamily = 'v4' | 'v6';

export type FirewallRule = {
  /** Calculé à partir du contenu de la règle : les numéros de « ufw status numbered » changent à chaque suppression. */
  id: string;
  action: FirewallAction;
  direction: 'in' | 'out' | 'forward';
  /** « 80 », « 6000:6007 », « 80,443 » ; null pour tous les ports. */
  port: string | null;
  protocol: 'any' | 'tcp' | 'udp' | string;
  /** null pour toutes les adresses. */
  source: string | null;
  /** UFW crée une ligne IPv4 et une ligne IPv6 : l'API les réunit quand elles sont jumelles. */
  family: FirewallFamily | 'both';
  comment: string | null;
  /** Profil d'application, comme « OpenSSH ». Ses ports sont alors dans port et protocol. */
  app: string | null;
  /** Ce que le formulaire ne sait pas représenter : interface, destination, port source… */
  condition: string | null;
};

export type FirewallSnapshot = {
  installed: boolean;
  active: boolean;
  otherFirewall: string | null;
  version: string | null;
  ipv6: boolean;
  defaultIncoming: FirewallAction;
  defaultOutgoing: FirewallAction;
  sshPorts: number[];
  panelPort: number | null;
  clientIp: string | null;
  /** Dans l'ordre où UFW les applique. */
  rules: FirewallRule[];
};

export type FirewallRulePayload = {
  action: FirewallAction;
  port: string | null;
  protocol: 'any' | 'tcp' | 'udp';
  source: string | null;
  comment: string | null;
  /** Avant toutes les autres règles. Ignoré pour une modification, qui garde sa place. */
  first: boolean;
};

export type FirewallResult = {
  ok: boolean;
  message: string;
  /** L'API refuse tant que acceptLockout n'est pas envoyé : le changement couperait SSH ou le panel. */
  lockout: boolean;
};

async function readFirewallResponse(response: Response) {
  const data = (await response.json().catch(() => null)) as (Partial<FirewallResult> & Partial<FirewallSnapshot>) | null;
  const message =
    apiText(data, 'message') ??
    (response.status === 404
      ? t('requests.thisServersApiCannotManage')
      : t('requests.httpError', { status: response.status }));
  return { data, message };
}

export async function getFirewall(): Promise<FirewallSnapshot> {
  const response = await fetch(`${getApiBaseUrl()}/firewall`, { credentials: 'include', headers: authHeaders() });
  const { data, message } = await readFirewallResponse(response);
  if (!response.ok || !data) throw new Error(message);
  return data as FirewallSnapshot;
}

async function sendFirewall(method: 'POST' | 'PUT' | 'DELETE', path: string, body: object): Promise<FirewallResult> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/firewall${path}`, {
      method,
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    });
    const { data, message } = await readFirewallResponse(response);
    const ok = response.ok && Boolean(data?.ok);
    return {
      ok,
      message: ok ? (apiText(data, 'message') ?? t('requests.firewallUpdated')) : message,
      lockout: Boolean(data?.lockout),
    };
  } catch {
    return { ok: false, message: t('requests.theServerDidNotRespond'), lockout: false };
  }
}

export function addFirewallRule(rule: FirewallRulePayload, acceptLockout: boolean) {
  return sendFirewall('POST', '/rules', { ...rule, acceptLockout });
}

export function updateFirewallRule(id: string, rule: FirewallRulePayload, acceptLockout: boolean) {
  return sendFirewall('PUT', `/rules/${encodeURIComponent(id)}`, { ...rule, acceptLockout });
}

export function deleteFirewallRule(id: string, acceptLockout: boolean) {
  return sendFirewall('DELETE', `/rules/${encodeURIComponent(id)}`, { acceptLockout });
}

export function setFirewallActive(active: boolean, acceptLockout: boolean) {
  return sendFirewall('POST', active ? '/enable' : '/disable', { acceptLockout });
}


export type CleanerItem = {
  id: string;
  name: string;
  path: string;
  riskLevel: 'safe' | 'caution' | 'keep';
  canClean: boolean;
  available: boolean;
  sizeBytes: number;
  whatIsIt: string;
  whySafeOrNot: string;
  commandPreview: string;
};

export type CleanerRunResult = {
  timestamp: string;
  freedBytes: number;
  cleanedIds: string[];
  logs: string[];
};

export type DiskCleanerDetails = {
  summary: ModuleSummary;
  totalReclaimableSafeBytes: number;
  totalReclaimableCautionBytes: number;
  rootFreeBytes: number;
  rootTotalBytes: number;
  cleaning: boolean;
  items: CleanerItem[];
  lastRun?: CleanerRunResult | null;
};

export function getDiskCleanerDetails(force = false) {
  return fetchJson<DiskCleanerDetails>(`/modules/disk-cleaner${force ? '?force=true' : ''}`);
}

export async function installDiskCleaner(): Promise<{ ok: boolean; message: string }> {
  const r = await fetch(`${getApiBaseUrl()}/modules/disk-cleaner/install`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
  const d = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  return { ok: r.ok && Boolean(d.ok), message: d.message ?? `Erreur HTTP ${r.status}` };
}

export async function updateDiskCleaner(): Promise<{ ok: boolean; message: string }> {
  const r = await fetch(`${getApiBaseUrl()}/modules/disk-cleaner/update`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
  const d = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  return { ok: r.ok && Boolean(d.ok), message: d.message ?? `Erreur HTTP ${r.status}` };
}

export async function uninstallDiskCleaner(): Promise<{ ok: boolean; message: string }> {
  const r = await fetch(`${getApiBaseUrl()}/modules/disk-cleaner/uninstall`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
  const d = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  return { ok: r.ok && Boolean(d.ok), message: d.message ?? `Erreur HTTP ${r.status}` };
}

export async function runDiskCleaner(
  targetIds: string[],
  notifyDiscord = false
): Promise<{ ok: boolean; message: string; result?: CleanerRunResult }> {
  const r = await fetch(`${getApiBaseUrl()}/modules/disk-cleaner/clean`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ targetIds, notifyDiscord }),
  });
  const d = (await r.json().catch(() => ({}))) as {
    ok?: boolean;
    message?: string;
    result?: CleanerRunResult;
  };
  return {
    ok: r.ok && Boolean(d.ok),
    message: d.message ?? (r.ok ? 'Nettoyage terminé.' : `Erreur HTTP ${r.status}`),
    result: d.result,
  };
}

export type Fail2banJailInfo = {
  name: string;
  currentlyFailed: number;
  totalFailed: number;
  currentlyBanned: number;
  totalBanned: number;
  bannedIps: string[];
};

export type Fail2banConfig = {
  notifyOnBan: boolean;
  discordWebhookUrl: string;
};

export type Fail2banDetails = {
  summary: ModuleSummary;
  config: Fail2banConfig;
  fail2banInstalled: boolean;
  fail2banActive: boolean;
  totalBanned: number;
  jails: Fail2banJailInfo[];
  lastError?: string | null;
};

export function getFail2banDetails(force = false) {
  return fetchJson<Fail2banDetails>(`/modules/fail2ban${force ? '?force=true' : ''}`);
}

export function installFail2ban() {
  return postModuleAction('/modules/fail2ban/install');
}

export function updateFail2ban() {
  return postModuleAction('/modules/fail2ban/update');
}

export function uninstallFail2ban() {
  return postModuleAction('/modules/fail2ban/uninstall');
}

export function saveFail2banConfig(config: Fail2banConfig) {
  return postModuleAction('/modules/fail2ban/config', config);
}

export function fail2banBanIp(jail: string, ip: string) {
  return postModuleAction('/modules/fail2ban/ban', { jail, ip });
}

export function fail2banUnbanIp(jail: string, ip: string) {
  return postModuleAction('/modules/fail2ban/unban', { jail, ip });
}
