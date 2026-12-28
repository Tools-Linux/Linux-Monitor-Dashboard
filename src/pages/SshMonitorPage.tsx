import { useEffect, useState } from 'react';
import { ArrowUpCircle, Blocks, Play, Plus, RefreshCw, RotateCw, Save, Shield, Square, X } from 'lucide-react';
import { t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import {
  addSshWhitelistIp,
  controlSshMonitorService,
  removeSshWhitelistIp,
  updateSshMonitor,
  updateSshMonitorConfig,
} from '../lib/apiService';
import type { Route } from '../lib/router';
import { Band, Button, Empty, Figure, IconButton, Loading, Notice, Status, Tag } from '../components/ui';

function logInk(line: string) {
  if (line.includes('[ALERT]')) return 'text-warn-ink';
  if (line.includes('[ERROR]')) return 'text-crit-ink';
  return '';
}

export function SshMonitorPage({ navigate }: { navigate: (r: Route) => void }) {
  const { sshMonitor, refreshModules } = useMonitor();

  const [refreshing, setRefreshing] = useState(false);
  const [serviceBusy, setServiceBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [webhookInput, setWebhookInput] = useState('');
  const [webhookDirty, setWebhookDirty] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);

  const [newIp, setNewIp] = useState('');
  const [whitelistBusy, setWhitelistBusy] = useState(false);

  const summary = sshMonitor?.summary ?? null;
  const isBusy = Boolean(summary?.busy);
  const installed = Boolean(summary?.installed);
  const running = Boolean(summary?.running);
  const updateAvailable = Boolean(summary?.updateAvailable);
  const updating = isBusy && summary?.busyAction === 'update';
  const upToDate = installed && !updateAvailable && Boolean(summary?.latestVersion);

  useEffect(() => {
    void refreshModules(false);
  }, [refreshModules]);

  useEffect(() => {
    if (!webhookDirty && sshMonitor?.config) {
      setWebhookInput(sshMonitor.config.webhookUrl || '');
    }
  }, [sshMonitor?.config, webhookDirty]);

  useEffect(() => {
    if (!isBusy) return;
    const timer = window.setInterval(() => {
      void refreshModules(false);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [isBusy, refreshModules]);

  async function handleRefresh(force = true) {
    setRefreshing(true);
    try {
      await refreshModules(force);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleServiceAction(action: 'start' | 'stop' | 'restart') {
    setServiceBusy(true);
    setFeedback(null);
    try {
      const res = await controlSshMonitorService(action);
      setFeedback({ ok: res.ok, text: res.message });
      await refreshModules(false);
    } finally {
      setServiceBusy(false);
    }
  }

  async function handleUpdate() {
    setFeedback(null);
    const res = await updateSshMonitor();
    setFeedback({ ok: res.ok, text: res.message });
    await refreshModules(false);
  }

  async function handleSaveWebhook() {
    setSavingWebhook(true);
    setFeedback(null);
    try {
      const res = await updateSshMonitorConfig({ webhookUrl: webhookInput.trim() });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setWebhookDirty(false);
        await refreshModules(false);
      }
    } finally {
      setSavingWebhook(false);
    }
  }

  async function handleAddIp(e: React.FormEvent) {
    e.preventDefault();
    if (!newIp.trim()) return;
    setWhitelistBusy(true);
    setFeedback(null);
    try {
      const res = await addSshWhitelistIp(newIp.trim());
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setNewIp('');
        await refreshModules(false);
      }
    } finally {
      setWhitelistBusy(false);
    }
  }

  async function handleRemoveIp(ip: string) {
    setWhitelistBusy(true);
    setFeedback(null);
    try {
      const res = await removeSshWhitelistIp(ip);
      setFeedback({ ok: res.ok, text: res.message });
      await refreshModules(false);
    } finally {
      setWhitelistBusy(false);
    }
  }

  if (!installed) {
    return (
      <Empty icon={Shield} title={t('ssh.sshMonitorIsNotInstalled')}>
        <p>{t('ssh.installItInOneClick')}</p>
        <Button variant="primary" icon={Blocks} className="mt-5" onClick={() => navigate('modules')}>
          {t('common.openModules')}
        </Button>
      </Empty>
    );
  }

  return (
    <>
      <Band
        title={
          <>
            {t('ssh.sshMonitorService')}
            <Status tone={running ? 'ok' : 'off'} className="text-base font-medium tracking-normal">
              {running ? t('common.active') : t('common.stopped')}
            </Status>
            {updateAvailable && (
              <Tag tone="warn">
                <ArrowUpCircle size={12} /> {t('ssh.update', { latestVersion: summary?.latestVersion })}
              </Tag>
            )}
          </>
        }
        hint={
          <>
            {summary?.installedVersion && (
              <>
                {t('ssh.version', {
                  installedVersion: summary.installedVersion,
                  upToDate: upToDate ? ` ${t('ssh.upToDate')}` : '',
                })}{' '}
              </>
            )}
            {t('ssh.configurationIn')} <code className="code">/opt/ssh-monitor/config.json</code>
          </>
        }
        actions={
          <>
            {!running ? (
              <Button
                variant="primary"
                icon={Play}
                disabled={isBusy || serviceBusy}
                onClick={() => void handleServiceAction('start')}
              >
                {t('common.start')}
              </Button>
            ) : (
              <>
                <Button
                  icon={RotateCw}
                  disabled={isBusy || serviceBusy}
                  onClick={() => void handleServiceAction('restart')}
                >
                  {t('ssh.restart')}
                </Button>
                <Button
                  icon={Square}
                  disabled={isBusy || serviceBusy}
                  onClick={() => void handleServiceAction('stop')}
                >
                  {t('common.stop')}
                </Button>
              </>
            )}
            {(updateAvailable || updating) && (
              <Button
                variant="primary"
                icon={ArrowUpCircle}
                loading={updating}
                disabled={isBusy}
                onClick={() => void handleUpdate()}
              >
                {updating ? t('common.updating') : t('common.update')}
              </Button>
            )}
            <IconButton
              icon={RefreshCw}
              label={t('common.refresh')}
              loading={refreshing}
              onClick={() => void handleRefresh(true)}
            />
          </>
        }
      />

      {feedback && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      {sshMonitor ? (
        <>
          <div className="cells grid-cols-2 xl:grid-cols-4">
            <Figure label={t('ssh.activeSshSessions')} value={String(sshMonitor.stats.activeSessionsCount)} />
            <Figure
              label={t('common.recentAlerts')}
              value={String(sshMonitor.stats.recentAlertsCount ?? 0)}
              tone={(sshMonitor.stats.recentAlertsCount ?? 0) > 0 ? 'warn' : 'ok'}
            />
            <Figure label={t('ssh.allowedIps')} value={String(sshMonitor.stats.whitelistCount)} />
            <Figure
              label={t('common.discordWebhook')}
              value={sshMonitor.stats.webhookConfigured ? t('common.configured') : t('ssh.toConfigure')}
              tone={sshMonitor.stats.webhookConfigured ? 'ok' : 'warn'}
            />
          </div>

          <div className="cells lg:grid-cols-2">
            <Band title={t('ssh.allowedIpAddresses')} hint={t('ssh.aConnectionFromAnotherAddress')}>
              <form onSubmit={(e) => void handleAddIp(e)} className="flex gap-2">
                <input
                  value={newIp}
                  onChange={(e) => setNewIp(e.target.value)}
                  placeholder="192.168.1.50"
                  aria-label={t('ssh.ipAddressToAllow')}
                  className="input min-w-0 font-mono"
                />
                <Button type="submit" icon={Plus} disabled={whitelistBusy || !newIp.trim()}>
                  {t('ssh.add')}
                </Button>
              </form>

              {sshMonitor.config.whitelist.length > 0 ? (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {sshMonitor.config.whitelist.map((ip) => (
                    <li
                      key={ip}
                      className="flex h-8 items-center gap-1 rounded-lg border border-line-strong pl-3 pr-1 font-mono text-sm"
                    >
                      {ip}
                      <button
                        type="button"
                        onClick={() => void handleRemoveIp(ip)}
                        disabled={whitelistBusy}
                        aria-label={t('ssh.remove', { ip })}
                        title={t('ssh.remove', { ip })}
                        className="grid h-6 w-6 place-items-center rounded-md text-fg-3 transition-colors hover:bg-crit/15 hover:text-crit-ink disabled:opacity-45"
                      >
                        <X size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-fg-2">{t('ssh.noAllowedAddressAnySsh')}</p>
              )}
            </Band>

            <Band title={t('common.discordWebhook')} hint={t('ssh.receivesAnAlertAsSoon')}>
              <input
                type="url"
                value={webhookInput}
                onChange={(e) => {
                  setWebhookInput(e.target.value);
                  setWebhookDirty(true);
                }}
                placeholder="https://discord.com/api/webhooks/…"
                aria-label={t('ssh.discordWebhookAddress')}
                className="input font-mono"
              />
              <Button
                className="mt-3"
                variant={webhookDirty ? 'primary' : 'secondary'}
                icon={Save}
                loading={savingWebhook}
                onClick={() => void handleSaveWebhook()}
              >
                {t('ssh.saveTheWebhook')}
              </Button>
            </Band>
          </div>

          <div className="cells lg:grid-cols-2">
            <Band
              title={t('ssh.currentSessions')}
              hint={t('ssh.session', { count: sshMonitor.connectedUsers.length })}
              flush
            >
              <div className="tbl-fit">
                <table className="tbl tbl-stack">
                  <thead>
                    <tr>
                      <th>{t('common.user')}</th>
                      <th>{t('ssh.address')}</th>
                      <th>{t('ssh.since')}</th>
                      <th className="num">{t('ssh.duration')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sshMonitor.connectedUsers.map((u, idx) => (
                      <tr key={`${u.user}-${u.tty}-${idx}`}>
                        <td className="cell-main font-medium">{u.user}</td>
                        <td className="font-mono text-sm">{u.ip}</td>
                        <td className="whitespace-nowrap text-fg-2 narrow:text-sm">
                          <span className="hidden narrow:inline">{t('ssh.since')} </span>
                          {u.since}
                        </td>
                        <td className="cell-end num text-fg-2">{u.duration}</td>
                      </tr>
                    ))}
                    {sshMonitor.connectedUsers.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-fg-2">
                          {t('ssh.noSshSessionsRightNow')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Band>

            <Band title={t('ssh.recentLog')} hint={t('ssh.line', { count: sshMonitor.recentLogs.length })}>
              {sshMonitor.recentLogs.length > 0 ? (
                <div className="log max-h-72" tabIndex={0} aria-label={t('ssh.sshMonitorLog')}>
                  {sshMonitor.recentLogs.map((line, i) => (
                    <p key={i} className={`[overflow-wrap:anywhere] ${logInk(line)}`}>
                      {line}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-fg-2">{t('ssh.nothingInTheLogYet')}</p>
              )}
            </Band>
          </div>
        </>
      ) : (
        <Loading />
      )}
    </>
  );
}
