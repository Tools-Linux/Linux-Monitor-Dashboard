import { useEffect, useRef, useState } from 'react';
import { ArrowUpCircle, Loader2, Server } from 'lucide-react';
import { MobileNav } from './components/MobileNav';
import { HttpExposureModal } from './components/HttpExposureModal';
import { Sidebar } from './components/Sidebar';
import { StatusLine } from './components/StatusLine';
import { TopBar } from './components/TopBar';
import { Button, Notice } from './components/ui';
import { t, useLanguage } from './lib/i18n';
import { MonitorProvider, useMonitor } from './lib/MonitorContext';
import { navSubtitle, navTitle } from './lib/nav';
import { useRouter } from './lib/router';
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
import { FirewallPage } from './pages/FirewallPage';
import { LogsPage } from './pages/LogsPage';
import { ModulesPage } from './pages/ModulesPage';
import { SshMonitorPage } from './pages/SshMonitorPage';
import { BackupRestorePage } from './pages/BackupRestorePage';
import { SystemUpdatesPage } from './pages/SystemUpdatesPage';
import { DockerMonitorPage } from './pages/DockerMonitorPage';
import { SpeedtestPage } from './pages/SpeedtestPage';
import { DiskCleanerPage } from './pages/DiskCleanerPage';
import { Fail2banPage } from './pages/Fail2banPage';
import { AccountLogsPage } from './pages/AccountLogsPage';
import { AdminPage } from './pages/AdminPage';
import { AuditPage } from './pages/AuditPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import { ServerUnreachablePage } from './pages/ServerUnreachablePage';
import { SetupCodePage } from './pages/SetupCodePage';
import { SetupWizardPage } from './pages/SetupWizardPage';

function RemoteNodeBanner() {
  const { activeNode, activeNodeId, selectNode } = useMonitor();
  if (!activeNodeId) return null;
  return (
    <Notice
      band
      icon={Server}
      actions={
        <Button small onClick={() => selectNode(null)}>
          {t('app.backToTheLocalServer')}
        </Button>
      }
    >
      {t('app.youAreManagingTheRemote')} <strong className="font-semibold">{activeNode?.name ?? activeNodeId}</strong>
      {activeNode?.url && <span className="ml-2 break-all font-mono text-sm text-fg-2">{activeNode.url}</span>}
    </Notice>
  );
}

function UpdateBanner() {
  const { versionInfo, modules } = useMonitor();
  const [dismissed, setDismissed] = useState(false);
  const outdatedCore = [
    { name: 'Panel', current: versionInfo?.dashboard?.current, latest: versionInfo?.dashboard?.latest, available: versionInfo?.dashboard?.updateAvailable },
    { name: 'API', current: versionInfo?.api?.current, latest: versionInfo?.api?.latest, available: versionInfo?.api?.updateAvailable },
  ].filter((c) => c.available);

  const outdatedModules = modules.filter((m) => m.installed && m.updateAvailable && m.latestVersion);

  if (dismissed || (outdatedCore.length === 0 && outdatedModules.length === 0)) return null;

  return (
    <Notice
      band
      tone="warn"
      icon={ArrowUpCircle}
      actions={
        <div className="flex flex-wrap gap-2">
          {outdatedModules.length > 0 && (
            <a href="#/modules" className="btn btn-secondary btn-sm">
              {t('app.updateModules')}
            </a>
          )}
          {outdatedCore.length > 0 && (
            <a href="#/settings/updates" className="btn btn-secondary btn-sm">
              {versionInfo?.canWebUpdate ? t('common.update') : t('app.details')}
            </a>
          )}
        </div>
      }
      onDismiss={() => setDismissed(true)}
      title={
        outdatedCore.length === 0
          ? t('app.moduleUpdateAvailable', { count: outdatedModules.length })
          : t('common.updateAvailable')
      }
    >
      {outdatedCore.map((c) => (
        <span key={c.name} className="mr-4 inline-block whitespace-nowrap">
          {c.name} {c.current} → <span className="font-medium text-fg">{c.latest}</span>
        </span>
      ))}
      {outdatedModules.map((m) => (
        <span key={m.id} className="mr-4 inline-block whitespace-nowrap">
          {m.name} {m.installedVersion ?? ''} → <span className="font-medium text-fg">{m.latestVersion}</span>
        </span>
      ))}
      {outdatedCore.length > 0 && (
        <span className="hidden whitespace-nowrap lg:inline">
          {t('app.overSsh')} <code className="code">sudo linux-monitor update</code>
        </span>
      )}
    </Notice>
  );
}

function Shell() {
  const { route, navigate } = useRouter();
  const { auth, setup, gpu, activeNodeId } = useMonitor();
  const [nocMode, setNocMode] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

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

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [route]);

  if (auth.unreachable) {
    return <ServerUnreachablePage />;
  }

  if (auth.loading) {
    return (
      <div className="flex h-dvh items-center justify-center gap-2.5 text-fg-2">
        <Loader2 size={18} className="animate-spin" />
        {t('app.loadingLinuxMonitor')}
      </div>
    );
  }

  // Première installation : assistant plein écran. L'API ne donne le nom du serveur qu'après la saisie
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

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar route={route} />

      <div className="flex min-w-0 flex-1 flex-col md:pr-2.5 md:pt-2.5">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-sheet md:rounded-2xl md:border md:border-line">
          <TopBar
            title={navTitle(route)}
            subtitle={navSubtitle(route)}
            navigate={navigate}
            onOpenNocMode={toggleNocMode}
          />
          <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto pb-16 md:pb-0">
            <div className="bands mx-auto max-w-[1800px]">
              <RemoteNodeBanner />
              <UpdateBanner />
              <div key={route} className="bands animate-enter">
                {route === 'dashboard' && <DashboardPage navigate={navigate} />}
                {route === 'nodes' && <NodesPage navigate={navigate} />}
                {route === 'cpu' && <CpuPage navigate={navigate} />}
                {route === 'memory' && <MemoryPage navigate={navigate} />}
                {route === 'services' && <ServicesPage />}
                {route === 'disks' && <DisksPage />}
                {route === 'gpu' && gpu?.available && <GpuPage />}
                {route === 'processes' && <ProcessesPage />}
                {route === 'network' && <NetworkPage />}
                {route === 'firewall' && <FirewallPage key={activeNodeId ?? 'local'} />}
                {route === 'logs' && <LogsPage />}
                {route === 'accountLogs' && <AccountLogsPage />}
                {route === 'audit' && <AuditPage />}
                {route === 'modules' && <ModulesPage navigate={navigate} />}
                {route === 'ssh-monitor' && <SshMonitorPage navigate={navigate} />}
                {route === 'backup-restore' && <BackupRestorePage />}
                {route === 'system-updates' && <SystemUpdatesPage navigate={navigate} />}
                {route === 'docker-monitor' && <DockerMonitorPage navigate={navigate} />}
                {route === 'speedtest' && <SpeedtestPage navigate={navigate} />}
                {route === 'disk-cleaner' && <DiskCleanerPage navigate={navigate} />}
                {route === 'fail2ban' && <Fail2banPage />}
                {route === 'admin' && <AdminPage />}
                {route === 'settings' && <SettingsPage />}
              </div>
            </div>
          </main>
        </div>
        <StatusLine />
      </div>

      <MobileNav route={route} onOpenNocMode={toggleNocMode} />
      <HttpExposureModal />
    </div>
  );
}

function App() {
  // Changer de langue redessine toute la page : `t` lit la langue courante à chaque rendu
  useLanguage();
  return (
    <MonitorProvider>
      <Shell />
    </MonitorProvider>
  );
}

export default App;
