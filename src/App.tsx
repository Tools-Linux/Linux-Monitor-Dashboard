import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpCircle,
  Blocks,
  Box,
  Cpu,
  CircuitBoard,
  Clock3,
  FileClock,
  Gauge,
  HardDrive,
  ListTree,
  Loader2,
  MemoryStick,
  Network,
  ScrollText,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  UserSearch,
  X,
} from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { MonitorProvider, useMonitor } from './lib/MonitorContext';
import { useRouter, type Route } from './lib/router';
import { DashboardPage } from './pages/DashboardPage';
import { NocScreenPage } from './pages/NocScreenPage';
import { NodesPage } from './pages/NodesPage';
import { CpuPage } from './pages/CpuPage';
import { MemoryPage } from './pages/MemoryPage';
import { ServicesPage } from './pages/ServicesPage';
import { DisksPage } from './pages/DisksPage';
import { GpuPage } from './pages/GpuPage';
import { ProcessesPage } from './pages/ProcessesPage';
import { NetworkPage } from './pages/NetworkPage';
import { LogsPage } from './pages/LogsPage';
import { ModulesPage } from './pages/ModulesPage';
import { SshMonitorPage } from './pages/SshMonitorPage';
import { BackupRestorePage } from './pages/BackupRestorePage';
import { SystemUpdatesPage } from './pages/SystemUpdatesPage';
import { DockerMonitorPage } from './pages/DockerMonitorPage';
import { SpeedtestPage } from './pages/SpeedtestPage';
import { AccountLogsPage } from './pages/AccountLogsPage';
import { AuditPage } from './pages/AuditPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import { ServerUnreachablePage } from './pages/ServerUnreachablePage';
import { SetupCodePage } from './pages/SetupCodePage';
import { SetupWizardPage } from './pages/SetupWizardPage';

const META: Record<Route, { title: string; subtitle: string }> = {
  dashboard: { title: "Vue d'ensemble", subtitle: 'Supervision temps réel du serveur Linux' },
  nodes: { title: 'Serveurs & Nodes', subtitle: 'Supervision multi-serveurs (Master → Nodes Pull Proxy) et Mode Agent' },
  cpu: { title: 'Processeur (CPU)', subtitle: 'Charge par cœur, fréquences, répartition temps CPU, capteurs et top processus' },
  memory: { title: 'Mémoire RAM & Swap', subtitle: 'Répartition détaillée /proc/meminfo, historique SQLite et top consommateurs' },
  services: { title: 'Services', subtitle: 'Unités systemd et statut des démons' },
  disks: { title: 'Disques & stockage', subtitle: 'Volumes montés, occupation et I/O' },
  gpu: { title: 'Carte graphique', subtitle: 'Détection matérielle, charge, mémoire vidéo et température' },
  processes: { title: 'Processus', subtitle: 'Top des processus actifs par ressource' },
  network: { title: 'Réseau', subtitle: 'Interfaces, trafic et connexions' },
  logs: { title: 'Journaux système', subtitle: 'Flux en direct des journaux unifiés' },
  accountLogs: { title: 'Logs des comptes', subtitle: 'Journaux filtrés par compte utilisateur de la machine' },
  audit: { title: "Journal d'audit", subtitle: 'Connexions au panel, tentatives échouées, actions services, modules et sécurité' },
  modules: { title: 'Modules', subtitle: 'Catalogue, installation et mise à jour des outils Tools-Linux' },
  'ssh-monitor': { title: 'SSH Monitor', subtitle: 'Surveillance temps réel des connexions SSH, whitelist et alertes Discord' },
  'backup-restore': { title: 'Linux-Monitor Backup', subtitle: 'Sauvegardes planifiées et restauration des archives' },
  'system-updates': { title: 'System Updates', subtitle: 'Planification APT et redémarrages système' },
  'docker-monitor': { title: 'Linux-Monitor Docker', subtitle: 'Supervision des conteneurs Docker, CPU/RAM, contrôle et logs' },
  speedtest: { title: 'Linux-Monitor Speedtest', subtitle: 'Mesure de débit Internet (Download, Upload, Ping, Jitter), planification et historique' },
  settings: { title: 'Paramètres', subtitle: 'Préférences, sécurité, alertes et versions' },
};

const BASE_MOBILE_NAV: Array<{ id: Route; icon: React.ReactNode; label: string }> = [
  { id: 'dashboard', icon: <Activity size={18} />, label: 'Accueil' },
  { id: 'nodes', icon: <Server size={18} />, label: 'Nodes' },
  { id: 'cpu', icon: <Cpu size={18} />, label: 'CPU' },
  { id: 'memory', icon: <MemoryStick size={18} />, label: 'RAM' },
  { id: 'gpu', icon: <CircuitBoard size={18} />, label: 'GPU' },
  { id: 'disks', icon: <HardDrive size={18} />, label: 'Disques' },
  { id: 'network', icon: <Network size={18} />, label: 'Réseau' },
  { id: 'services', icon: <ShieldCheck size={18} />, label: 'Services' },
  { id: 'processes', icon: <ListTree size={18} />, label: 'Proc.' },
  { id: 'logs', icon: <ScrollText size={18} />, label: 'Logs' },
  { id: 'accountLogs', icon: <UserSearch size={18} />, label: 'Comptes' },
  { id: 'audit', icon: <FileClock size={18} />, label: 'Audit' },
  { id: 'modules', icon: <Blocks size={18} />, label: 'Modules' },
  { id: 'settings', icon: <Settings size={18} />, label: 'Réglages' },
];

function Shell() {
  const { route, navigate } = useRouter();
  const { auth, setup, versionInfo, modules, gpu, activeNode, activeNodeId, selectNode } = useMonitor();
  const [dismissedBanner, setDismissedBanner] = useState(false);
  const [nocMode, setNocMode] = useState(false);

  const toggleNocMode = () => {
    setNocMode((prev) => {
      const next = !prev;
      if (next && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && nocMode) {
        setNocMode(false);
      }
    };
    const onFsChange = () => {
      if (!document.fullscreenElement) setNocMode(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [nocMode]);

  useEffect(() => {
    if (gpu && !gpu.available && route === 'gpu') navigate('dashboard');
  }, [gpu, navigate, route]);

  if (auth.unreachable) {
    return <ServerUnreachablePage />;
  }

  if (auth.loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-ink-300">
          <Loader2 size={18} className="animate-spin text-brand-400" />
          Chargement de Linux-Monitor…
        </div>
      </div>
    );
  }

  // Première installation -> Setup Wizard plein écran ! L'API ne donne le nom du serveur qu'après la saisie
  // du code d'installation ; une ancienne API, qui n'a pas ce code, répond « authenticated ».
  const setupUnlocked = auth.authenticated || Boolean(setup.info?.hostname);
  if (!setup.completed && !auth.enabled && setupUnlocked) {
    return (
      <SetupWizardPage
        setupInfo={setup.info}
        onFinished={() => navigate('dashboard')}
      />
    );
  }

  if (!auth.authenticated) {
    return auth.enabled ? <LoginPage /> : <SetupCodePage createAccount={setup.completed} />;
  }

  if (nocMode) {
    return <NocScreenPage onExit={toggleNocMode} />;
  }

  const meta = META[route];
  const panelOutdated = Boolean(versionInfo?.dashboard.updateAvailable);
  const apiOutdated = Boolean(versionInfo?.api.updateAvailable);
  const showUpdateBanner = !dismissedBanner && (panelOutdated || apiOutdated);

  const sshInstalled = modules.some((m) => m.id === 'ssh-monitor' && m.installed);
  const backupInstalled = modules.some((m) => m.id === 'backup-restore' && m.installed);
  const systemUpdatesInstalled = modules.some((m) => m.id === 'system-updates' && m.installed);
  const dockerInstalled = modules.some((m) => m.id === 'docker-monitor' && m.installed);
  const speedtestInstalled = modules.some((m) => m.id === 'speedtest' && m.installed);
  const gpuMobileNav = gpu?.available
    ? BASE_MOBILE_NAV
    : BASE_MOBILE_NAV.filter((item) => item.id !== 'gpu');
  const installedModuleNav = [
    ...(sshInstalled ? [{ id: 'ssh-monitor' as Route, icon: <Shield size={18} />, label: 'SSH Mon.' }] : []),
    ...(backupInstalled ? [{ id: 'backup-restore' as Route, icon: <HardDrive size={18} />, label: 'Backup' }] : []),
    ...(systemUpdatesInstalled ? [{ id: 'system-updates' as Route, icon: <Clock3 size={18} />, label: 'Updates' }] : []),
    ...(dockerInstalled ? [{ id: 'docker-monitor' as Route, icon: <Box size={18} />, label: 'Docker' }] : []),
    ...(speedtestInstalled ? [{ id: 'speedtest' as Route, icon: <Gauge size={18} />, label: 'Speed' }] : []),
  ];
  const mobileNav = installedModuleNav.length > 0
    ? [
        ...gpuMobileNav.slice(0, -1),
        ...installedModuleNav,
        gpuMobileNav[gpuMobileNav.length - 1],
      ]
    : gpuMobileNav;

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar route={route} navigate={navigate} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          title={meta.title}
          subtitle={meta.subtitle}
          navigate={navigate}
          onOpenNocMode={toggleNocMode}
        />
        <main className="flex-1 overflow-y-auto p-4 pb-24 md:p-6 md:pb-6">
          <div className="mx-auto max-w-7xl animate-slideIn space-y-5">
            {activeNodeId && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-500/40 bg-accent-500/10 px-4 py-2.5 text-xs text-accent-200">
                <div className="flex items-center gap-2">
                  <Server size={15} className="shrink-0 text-accent-300" />
                  <span>
                    Pilotage du node distant :{' '}
                    <strong className="text-white">{activeNode?.name ?? activeNodeId}</strong>
                    {activeNode?.url ? (
                      <span className="ml-2 font-mono text-[11px] text-ink-300">({activeNode.url})</span>
                    ) : null}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => selectNode(null)}
                  className="rounded-lg bg-accent-500/20 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-accent-500/30"
                >
                  Revenir au serveur local (Master)
                </button>
              </div>
            )}

            {showUpdateBanner && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn-500/35 bg-warn-500/10 px-4 py-3 text-xs text-warn-200">
                <div className="flex items-center gap-2.5">
                  <ArrowUpCircle size={16} className="shrink-0 text-warn-400" />
                  <div>
                    <span className="font-semibold text-white">Mise à jour disponible : </span>
                    {panelOutdated && (
                      <span>
                        Panel{' '}
                        <span className="font-mono text-ink-300">{versionInfo?.dashboard.current}</span> →{' '}
                        <span className="font-mono font-semibold text-warn-300">
                          {versionInfo?.dashboard.latest}
                        </span>
                      </span>
                    )}
                    {panelOutdated && apiOutdated && <span className="mx-1.5">·</span>}
                    {apiOutdated && (
                      <span>
                        API <span className="font-mono text-ink-300">{versionInfo?.api.current}</span> →{' '}
                        <span className="font-mono font-semibold text-warn-300">
                          {versionInfo?.api.latest}
                        </span>
                      </span>
                    )}
                    <span className="ml-2 hidden text-ink-300 sm:inline">
                      (SSH : <code className="rounded bg-ink-900/70 px-1.5 py-0.5 font-mono">sudo linux-monitor update</code>)
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => navigate('settings')}
                    className="rounded-lg bg-warn-500/20 px-2.5 py-1 font-medium text-warn-200 hover:bg-warn-500/30"
                  >
                    {versionInfo?.canWebUpdate ? 'Mettre à jour' : 'Détails'}
                  </button>
                  <button
                    onClick={() => setDismissedBanner(true)}
                    className="rounded-lg p-1 text-ink-400 hover:text-white"
                    title="Masquer"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            )}

            {route === 'dashboard' && <DashboardPage navigate={navigate} />}
            {route === 'nodes' && <NodesPage navigate={navigate} />}
            {route === 'cpu' && <CpuPage navigate={navigate} />}
            {route === 'memory' && <MemoryPage navigate={navigate} />}
            {route === 'services' && <ServicesPage />}
            {route === 'disks' && <DisksPage />}
            {route === 'gpu' && gpu?.available && <GpuPage />}
            {route === 'processes' && <ProcessesPage />}
            {route === 'network' && <NetworkPage />}
            {route === 'logs' && <LogsPage />}
            {route === 'accountLogs' && <AccountLogsPage />}
            {route === 'audit' && <AuditPage />}
            {route === 'modules' && <ModulesPage navigate={navigate} />}
            {route === 'ssh-monitor' && <SshMonitorPage navigate={navigate} />}
            {route === 'backup-restore' && <BackupRestorePage />}
            {route === 'system-updates' && <SystemUpdatesPage navigate={navigate} />}
            {route === 'docker-monitor' && <DockerMonitorPage navigate={navigate} />}
            {route === 'speedtest' && <SpeedtestPage navigate={navigate} />}
            {route === 'settings' && <SettingsPage />}
          </div>
        </main>
      </div>

      {/* Mobile bottom nav */}
      {!nocMode && (
        <nav className="fixed bottom-0 left-0 right-0 z-20 border-t border-ink-700/60 bg-ink-950/90 backdrop-blur-md md:hidden">
          <div className="flex items-center justify-around overflow-x-auto px-2 py-2">
            {mobileNav.map((n) => {
              const active = route === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => navigate(n.id)}
                  className={`flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-[10px] transition ${
                    active ? 'text-brand-300' : 'text-ink-400 hover:text-white'
                  }`}
                >
                  {n.icon}
                  {n.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

function App() {
  return (
    <MonitorProvider>
      <Shell />
    </MonitorProvider>
  );
}

export default App;
