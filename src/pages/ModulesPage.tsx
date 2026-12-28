import { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Plug,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiText } from '../lib/apiText';
import { t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import {
  installSshMonitor,
  installBackupRestore,
  installUpdateScheduler,
  installDockerMonitor,
  installSpeedtest,
  installDiskCleaner,
  installFail2ban,
  uninstallSshMonitor,
  uninstallBackupRestore,
  uninstallUpdateScheduler,
  uninstallDockerMonitor,
  uninstallSpeedtest,
  uninstallDiskCleaner,
  uninstallFail2ban,
  updateBackupRestore,
  updateSshMonitor,
  updateUpdateScheduler,
  updateDockerMonitor,
  updateSpeedtest,
  updateDiskCleaner,
  updateFail2ban,
  type ModuleSummary,
} from '../lib/apiService';
import { navIcon } from '../lib/nav';
import type { Route } from '../lib/router';
import { Band, Button, Confirm, IconButton, Notice, Status, Tag, type Tone } from '../components/ui';

type Action = 'install' | 'update' | 'uninstall';

interface ModuleEntry {
  id: Route;
  run: Record<Action, () => Promise<{ ok: boolean; message: string }>>;
  on: string;
  off: { label: string; tone: Tone };
  confirm: string;
  name: string;
  category: string;
  description: string;
  repo: string;
  origin: 'official' | 'external';
  upstream?: { label: string; url: string };
}

const getModules = (): ModuleEntry[] => [
  {
    id: 'ssh-monitor',
    run: { install: installSshMonitor, update: updateSshMonitor, uninstall: uninstallSshMonitor },
    on: t('common.active'),
    off: { label: t('common.stopped'), tone: 'off' },
    confirm: t('modules.deleteSshMonitor'),
    name: 'SSH Monitor',
    category: t('common.security'),
    description: t('modules.sshMonitorDescription'),
    repo: 'Tools-Linux/SSH-Monitor',
    origin: 'official',
  },
  {
    id: 'backup-restore',
    run: { install: installBackupRestore, update: updateBackupRestore, uninstall: uninstallBackupRestore },
    on: t('modules.scheduleActive'),
    off: { label: t('modules.timerInactive'), tone: 'off' },
    confirm: t('modules.deleteTheModuleYourArchives'),
    name: 'Linux-Monitor Backup',
    category: t('common.backup'),
    description: t('modules.backupDescription'),
    repo: 'Tools-Linux/Linux-Monitor-Backup',
    origin: 'official',
  },
  {
    id: 'system-updates',
    run: { install: installUpdateScheduler, update: updateUpdateScheduler, uninstall: uninstallUpdateScheduler },
    on: t('modules.scheduleActive'),
    off: { label: t('modules.timerInactive'), tone: 'off' },
    confirm: t('modules.deleteTheScheduler'),
    name: 'Linux-Monitor System Updates',
    category: t('common.maintenance'),
    description: t('modules.systemUpdatesDescription'),
    repo: 'Tools-Linux/Linux-Monitor-System-Updates',
    origin: 'official',
  },
  {
    id: 'docker-monitor',
    run: { install: installDockerMonitor, update: updateDockerMonitor, uninstall: uninstallDockerMonitor },
    on: t('modules.dockerActive'),
    off: { label: t('modules.dockerInactive'), tone: 'warn' },
    confirm: t('modules.deleteTheDockerModule'),
    name: 'Linux-Monitor Docker',
    category: t('modules.containers'),
    description: t('modules.dockerDescription'),
    repo: 'Tools-Linux/Linux-Monitor-Docker',
    origin: 'external',
    upstream: { label: 'moby/moby (Docker)', url: 'https://github.com/moby/moby' },
  },
  {
    id: 'speedtest',
    run: { install: installSpeedtest, update: updateSpeedtest, uninstall: uninstallSpeedtest },
    on: t('modules.scheduledTests'),
    off: { label: t('modules.noSchedule'), tone: 'off' },
    confirm: t('modules.deleteSpeedtest'),
    name: 'Linux-Monitor Speedtest',
    category: t('common.network'),
    description: t('modules.speedtestDescription'),
    repo: 'Tools-Linux/Linux-Monitor-Speedtest',
    origin: 'official',
  },
  {
    id: 'disk-cleaner',
    run: { install: installDiskCleaner, update: updateDiskCleaner, uninstall: uninstallDiskCleaner },
    on: t('modules.ready'),
    off: { label: t('modules.notInstalled'), tone: 'off' },
    confirm: t('modules.deleteCleaner'),
    name: 'Linux-Monitor Cleaner',
    category: t('modules.storage'),
    description:
      t('modules.cleanerDescription'),
    repo: 'Tools-Linux/Linux-Monitor-Cleaner',
    origin: 'official',
  },
  {
    id: 'fail2ban',
    run: { install: installFail2ban, update: updateFail2ban, uninstall: uninstallFail2ban },
    on: t('modules.fail2banActive'),
    off: { label: t('modules.fail2banInactive'), tone: 'warn' },
    confirm: t('modules.deleteFail2ban'),
    name: 'Linux-Monitor Fail2ban',
    category: t('common.security'),
    description:
      t('modules.fail2banDescription'),
    repo: 'Tools-Linux/Linux-Monitor-Fail2ban',
    origin: 'external',
    upstream: { label: 'fail2ban/fail2ban', url: 'https://github.com/fail2ban/fail2ban' },
  },
];

export function ModulesPage({ navigate }: { navigate: (r: Route) => void }) {
  const { sshMonitor, modules, refreshModules } = useMonitor();

  const [refreshing, setRefreshing] = useState(false);
  const [confirming, setConfirming] = useState<Route | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const rows = getModules().map((module) => ({
    module,
    summary:
      module.id === 'ssh-monitor'
        ? sshMonitor?.summary ?? null
        : modules.find((m) => m.id === module.id) ?? null,
  }));
  const isBusy = rows.some(({ summary }) => summary?.busy);
  const installedCount = rows.filter(({ summary }) => summary?.installed).length;

  useEffect(() => {
    void refreshModules(false);
  }, [refreshModules]);

  useEffect(() => {
    if (!isBusy) return;
    const timer = window.setInterval(() => {
      void refreshModules(false);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [isBusy, refreshModules]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshModules(true);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleAction(module: ModuleEntry, action: Action) {
    setFeedback(null);
    setConfirming(null);
    const res = await module.run[action]();
    setFeedback({ ok: res.ok, text: res.message });
    await refreshModules(false);
  }

  return (
    <>
      <Band
        title={
          modules.length > 0 || installedCount > 0
            ? t('modules.of', {
                installedCount: t('modules.moduleInstalled', { count: installedCount }),
                MODULES: getModules().length,
              })
            : t('common.toolsLinuxModules')
        }
        hint={t('modules.anInstalledModuleHasIts')}
        actions={
          <Button icon={RefreshCw} loading={refreshing} onClick={() => void handleRefresh()}>
            {t('modules.checkForUpdates')}
          </Button>
        }
      />

      {feedback && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      {rows.map(({ module, summary }) => (
        <ModuleRow
          key={module.id}
          module={module}
          summary={summary}
          locked={isBusy}
          confirming={confirming === module.id}
          onConfirming={(open) => setConfirming(open ? module.id : null)}
          onAction={(action) => void handleAction(module, action)}
          onOpen={() => navigate(module.id)}
        />
      ))}
    </>
  );
}

function ModuleRow({
  module,
  summary,
  locked,
  confirming,
  onConfirming,
  onAction,
  onOpen,
}: {
  module: ModuleEntry;
  summary: ModuleSummary | null;
  locked: boolean;
  confirming: boolean;
  onConfirming: (open: boolean) => void;
  onAction: (action: Action) => void;
  onOpen: () => void;
}) {
  const Icon = navIcon(module.id);
  const installed = Boolean(summary?.installed);
  const updateAvailable = installed && Boolean(summary?.updateAvailable);
  const working = (action: Action) => Boolean(summary?.busy && summary.busyAction === action);
  const latest = summary?.latestVersion;

  return (
    <article className="gutter py-6">
      <div className="grid gap-x-10 gap-y-4 xl:grid-cols-[minmax(0,1fr)_13rem_19rem]">
        <div className="flex min-w-0 gap-4">
          <Icon size={20} className={`mt-[3px] shrink-0 ${installed ? 'text-fg' : 'text-fg-3'}`} />
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-lg font-semibold">
              {summary?.name ?? module.name}
              <span className="text-sm font-normal tracking-normal text-fg-3">
                {apiText(summary, 'category') ?? module.category}
              </span>
              {module.origin === 'official' ? (
                <Tag tone="ok">
                  <BadgeCheck size={12} /> {t('modules.official')}
                </Tag>
              ) : (
                <Tag tone="warn">
                  <Plug size={12} /> {t('modules.external')}
                </Tag>
              )}
            </h2>
            <p className="mt-1 max-w-[62ch] text-fg-2">{apiText(summary, 'description') ?? module.description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href={summary?.repoUrl ?? `https://github.com/${module.repo}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 break-all text-sm text-fg-2 underline decoration-fg-3/50 underline-offset-[3px] hover:text-fg"
              >
                {summary?.repo ?? module.repo}
                <ExternalLink size={12} className="shrink-0" />
              </a>
              {module.upstream && (
                <a
                  href={module.upstream.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 break-all text-sm text-warn underline decoration-warn/40 underline-offset-[3px] hover:opacity-80"
                >
                  {t('modules.upstreamRepo', { name: module.upstream.label })}
                  <ExternalLink size={12} className="shrink-0" />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="pl-9 xl:pl-0">
          {installed ? (
            <Status tone={summary?.running ? 'ok' : module.off.tone} className="font-medium">
              {summary?.running ? module.on : module.off.label}
            </Status>
          ) : (
            <span className="text-fg-3">{t('modules.notInstalled')}</span>
          )}
          <dl className="mt-1.5 space-y-0.5 text-sm text-fg-2">
            {installed && (
              <div>
                <dt className="inline">{t('modules.installed')} </dt>
                <dd className="inline text-fg">{summary?.installedVersion ?? t('modules.unknown')}</dd>
              </div>
            )}
            {latest && (
              <div>
                <dt className="inline">{t('common.latestRelease')} </dt>
                <dd className="inline text-fg">
                  {summary.releaseUrl ? (
                    <a href={summary.releaseUrl} target="_blank" rel="noreferrer" className="link font-normal">
                      {latest}
                    </a>
                  ) : (
                    latest
                  )}
                </dd>
              </div>
            )}
          </dl>
          {installed && latest && (
            <div className="mt-2.5">
              {updateAvailable ? (
                <Tag tone="warn">
                  <ArrowUpCircle size={12} /> {t('common.updateAvailable')}
                </Tag>
              ) : (
                <Tag>
                  <CheckCircle2 size={12} className="text-ok" /> {t('common.upToDate')}
                </Tag>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-start gap-2 pl-9 xl:justify-end xl:pl-0">
          {confirming ? (
            <Confirm
              danger
              question={module.confirm}
              confirmLabel={t('common.delete')}
              onConfirm={() => onAction('uninstall')}
              onCancel={() => onConfirming(false)}
            />
          ) : installed ? (
            <>
              {(updateAvailable || working('update')) && (
                <Button
                  variant="primary"
                  icon={ArrowUpCircle}
                  loading={working('update')}
                  disabled={locked}
                  onClick={() => onAction('update')}
                >
                  {working('update') ? t('common.updating') : t('common.update')}
                </Button>
              )}
              <Button onClick={onOpen}>
                {t('modules.open')} <ChevronRight size={15} className="-mr-1" />
              </Button>
              <IconButton
                icon={Trash2}
                label={t('modules.delete', { name: summary?.name ?? module.name })}
                loading={working('uninstall')}
                disabled={locked}
                onClick={() => onConfirming(true)}
              />
            </>
          ) : (
            <Button
              variant="primary"
              icon={Download}
              loading={working('install')}
              disabled={locked}
              onClick={() => onAction('install')}
            >
              {working('install') ? t('modules.installing') : t('modules.install')}
            </Button>
          )}
        </div>
      </div>

      {summary && <TaskReport summary={summary} />}
    </article>
  );
}

function TaskReport({ summary }: { summary: ModuleSummary }) {
  if (summary.busy) {
    return (
      <div className="mt-5 xl:pl-9" role="status">
        <p className="flex items-center gap-2.5 font-medium">
          <Loader2 size={15} className="shrink-0 animate-spin" />
          {apiText(summary, 'lastTaskMessage')}
        </p>
        {summary.lastTaskLog && <pre className="log mt-3 max-h-44">{summary.lastTaskLog}</pre>}
      </div>
    );
  }
  if (!summary.lastTaskState || summary.lastTaskState === 'idle' || !summary.lastTaskLog) return null;
  const ok = summary.lastTaskState === 'succeeded';
  return (
    <details className="group mt-4 pl-9">
      <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-md text-sm text-fg-2 hover:text-fg [&::-webkit-details-marker]:hidden">
        {ok ? <CheckCircle2 size={14} className="text-ok" /> : <XCircle size={14} className="text-crit" />}
        {apiText(summary, 'lastTaskMessage') || t('modules.lastTask')}
        <span className="inline-flex items-center gap-0.5 text-fg-3">
          {t('modules.log')} <ChevronRight size={14} className="transition-transform group-open:rotate-90" />
        </span>
      </summary>
      <pre className="log mt-3 max-h-44">{summary.lastTaskLog}</pre>
    </details>
  );
}
