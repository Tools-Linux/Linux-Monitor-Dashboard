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
import type { Route } from './router';

export interface NavEntry {
  id: Route;
  label: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}

export const NAV: Record<Route, NavEntry> = {
  dashboard: {
    id: 'dashboard',
    label: "Vue d'ensemble",
    title: "Vue d'ensemble",
    subtitle: 'Supervision en temps réel du serveur',
    icon: Activity,
  },
  nodes: {
    id: 'nodes',
    label: 'Serveurs',
    title: 'Serveurs & Nodes',
    subtitle: 'Supervision de plusieurs serveurs et mode Agent',
    icon: Server,
  },
  cpu: {
    id: 'cpu',
    label: 'Processeur',
    title: 'Processeur',
    subtitle: 'Charge par cœur, fréquences, capteurs et processus',
    icon: Cpu,
  },
  memory: {
    id: 'memory',
    label: 'Mémoire',
    title: 'Mémoire RAM & Swap',
    subtitle: 'Répartition, historique et principaux consommateurs',
    icon: MemoryStick,
  },
  gpu: {
    id: 'gpu',
    label: 'Carte graphique',
    title: 'Carte graphique',
    subtitle: 'Charge, mémoire vidéo et température',
    icon: CircuitBoard,
  },
  disks: {
    id: 'disks',
    label: 'Disques',
    title: 'Disques & stockage',
    subtitle: 'Volumes montés, occupation et débits',
    icon: HardDrive,
  },
  network: {
    id: 'network',
    label: 'Réseau',
    title: 'Réseau',
    subtitle: 'Interfaces, trafic, latence et ports ouverts',
    icon: Network,
  },
  firewall: {
    id: 'firewall',
    label: 'Pare-feu',
    title: 'Pare-feu',
    subtitle: 'Règles UFW : ports ouverts, bloqués et limités',
    icon: BrickWall,
  },
  services: {
    id: 'services',
    label: 'Services',
    title: 'Services',
    subtitle: 'Unités systemd et état des démons',
    icon: Layers,
  },
  processes: {
    id: 'processes',
    label: 'Processus',
    title: 'Processus',
    subtitle: 'Processus actifs, triés par ressource',
    icon: ListTree,
  },
  logs: {
    id: 'logs',
    label: 'Journaux',
    title: 'Journaux système',
    subtitle: 'Flux en direct des journaux du serveur',
    icon: ScrollText,
  },
  accountLogs: {
    id: 'accountLogs',
    label: 'Logs des comptes',
    title: 'Logs des comptes',
    subtitle: 'Commandes et journaux de chaque compte de la machine',
    icon: UserSearch,
  },
  audit: {
    id: 'audit',
    label: "Journal d'audit",
    title: "Journal d'audit",
    subtitle: 'Connexions au panel, échecs, actions et sécurité',
    icon: FileClock,
  },
  modules: {
    id: 'modules',
    label: 'Modules',
    title: 'Modules',
    subtitle: 'Installation et mise à jour des outils Tools-Linux',
    icon: Blocks,
  },
  admin: {
    id: 'admin',
    label: 'Administration',
    title: 'Administration & Comptes',
    subtitle: 'Comptes du panel, grades (Admin / Opérateur / Lecteur) et journal d’interventions',
    icon: Users,
  },
  settings: {
    id: 'settings',
    label: 'Paramètres',
    title: 'Paramètres',
    subtitle: 'Préférences, sécurité, alertes et versions',
    icon: Settings,
  },
  'ssh-monitor': {
    id: 'ssh-monitor',
    label: 'SSH Monitor',
    title: 'SSH Monitor',
    subtitle: 'Connexions SSH, liste blanche et alertes Discord',
    icon: KeyRound,
  },
  'backup-restore': {
    id: 'backup-restore',
    label: 'Backup',
    title: 'Linux-Monitor Backup',
    subtitle: 'Sauvegardes planifiées et restauration',
    icon: Archive,
  },
  'system-updates': {
    id: 'system-updates',
    label: 'System Updates',
    title: 'System Updates',
    subtitle: 'Mises à jour APT planifiées et redémarrages',
    icon: CalendarClock,
  },
  'docker-monitor': {
    id: 'docker-monitor',
    label: 'Docker',
    title: 'Linux-Monitor Docker',
    subtitle: 'Conteneurs, ressources, contrôle et journaux',
    icon: Container,
  },
  speedtest: {
    id: 'speedtest',
    label: 'Speedtest',
    title: 'Linux-Monitor Speedtest',
    subtitle: 'Débit, latence, planification et historique',
    icon: Gauge,
  },
  'disk-cleaner': {
    id: 'disk-cleaner',
    label: 'Nettoyage',
    title: 'Linux-Monitor Cleaner',
    subtitle: 'Libérer de l’espace disque sans risque et comprendre ce qui est utile',
    icon: Sparkles,
  },
  fail2ban: {
    id: 'fail2ban',
    label: 'Fail2ban',
    title: 'Fail2ban & UFW',
    subtitle: 'IP bannies en temps réel, débannissement en 1 clic et alertes',
    icon: ShieldBan,
  },
};

export const NAV_GROUPS: Array<{ label: string | null; items: Route[] }> = [
  { label: null, items: ['dashboard', 'nodes'] },
  { label: 'Ressources', items: ['cpu', 'memory', 'gpu', 'disks', 'network'] },
  { label: 'Système', items: ['services', 'processes', 'firewall', 'logs', 'accountLogs', 'audit'] },
  { label: 'Gestion', items: ['modules', 'admin', 'settings'] },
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

export const MOBILE_SHORTCUTS: Array<{ id: Route; label: string }> = [
  { id: 'dashboard', label: 'Accueil' },
  { id: 'services', label: 'Services' },
  { id: 'logs', label: 'Journaux' },
  { id: 'nodes', label: 'Serveurs' },
];
