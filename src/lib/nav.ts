import {
  Activity,
  Archive,
  Blocks,
  BrickWall,
  CalendarClock,
  CircuitBoard,
  Container,
  Cpu,
  FileClock,
  Gauge,
  HardDrive,
  KeyRound,
  Layers,
  ListTree,
  MemoryStick,
  Network,
  ScrollText,
  Server,
  Settings,
  ShieldBan,
  Sparkles,
  UserSearch,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { t } from './i18n';
import type { Route } from './router';

const ICONS: Record<Route, LucideIcon> = {
  dashboard: Activity,
  nodes: Server,
  cpu: Cpu,
  memory: MemoryStick,
  gpu: CircuitBoard,
  disks: HardDrive,
  network: Network,
  firewall: BrickWall,
  services: Layers,
  processes: ListTree,
  logs: ScrollText,
  accountLogs: UserSearch,
  audit: FileClock,
  modules: Blocks,
  admin: Users,
  settings: Settings,
  'ssh-monitor': KeyRound,
  'backup-restore': Archive,
  'system-updates': CalendarClock,
  'docker-monitor': Container,
  speedtest: Gauge,
  'disk-cleaner': Sparkles,
  fail2ban: ShieldBan,
};

export const navIcon = (id: Route) => ICONS[id];
export const navLabel = (id: Route) => t(`navLabel.${id}`);
export const navTitle = (id: Route) => t(`navTitle.${id}`);
export const navSubtitle = (id: Route) => t(`navSubtitle.${id}`);

export const NAV_GROUPS: Array<{ id: 'resources' | 'system' | 'management' | null; items: Route[] }> = [
  { id: null, items: ['dashboard', 'nodes'] },
  { id: 'resources', items: ['cpu', 'memory', 'gpu', 'disks', 'network'] },
  { id: 'system', items: ['services', 'processes', 'firewall', 'logs', 'accountLogs', 'audit'] },
  { id: 'management', items: ['modules', 'admin', 'settings'] },
];

export const MODULE_ROUTES: Route[] = [
  'ssh-monitor',
  'backup-restore',
  'system-updates',
  'docker-monitor',
  'speedtest',
  'disk-cleaner',
  'fail2ban',
];

export const MOBILE_SHORTCUTS: Route[] = ['dashboard', 'services', 'logs', 'nodes'];
