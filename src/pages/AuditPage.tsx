import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { getAuditLogs, type AuditLogEntry, type AuditStats24h } from '../lib/apiService';
import { locale, t } from '../lib/i18n';
import { Trans } from '../components/Trans';
import { Band, Button, Figure, Notice, SearchInput, Segmented, Select, Tag } from '../components/ui';

const getCategories = () => [
  { value: 'all', label: t('common.all') },
  { value: 'auth', label: t('audit.logins') },
  { value: 'security', label: t('common.sensitiveCommands') },
  { value: 'services', label: t('common.services') },
  { value: 'firewall', label: t('audit.firewall') },
  { value: 'modules', label: t('common.modules') },
  { value: 'system', label: t('common.system') },
  { value: 'alerts', label: t('common.alerts') },
];

const getCategoryLabel = (): Record<string, string> => ({
  auth: t('audit.login'),
  security: t('common.security'),
  services: t('common.services'),
  firewall: t('audit.firewall'),
  modules: t('common.modules'),
  system: t('common.system'),
  alerts: t('common.alerts'),
});

function Severity({ value }: { value: string }) {
  if (value === 'critical') {
    return (
      <Tag tone="crit">
        <ShieldAlert size={12} /> {t('common.critical')}
      </Tag>
    );
  }
  if (value === 'warn') {
    return (
      <Tag tone="warn">
        <AlertTriangle size={12} /> {t('common.warning')}
      </Tag>
    );
  }
  return <span className="text-sm text-fg-2">{t('audit.info')}</span>;
}

export function AuditPage() {
  const [category, setCategory] = useState('all');
  const [severity, setSeverity] = useState('all');
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [stats, setStats] = useState<AuditStats24h>({
    total: 0,
    failedLogins: 0,
    sensitiveCommands: 0,
    serviceActions: 0,
    moduleActions: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAuditLogs({
        category,
        severity,
        search,
        limit: 250,
      });
      setLogs(res.logs);
      setStats(res.stats24h);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('audit.errorWhileLoadingTheAudit'));
    } finally {
      setLoading(false);
    }
  }, [category, severity, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const ready = !loading || logs.length > 0;

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure ready={ready} label={t('audit.events')} value={String(stats.total)} sub={t('audit.last24Hours')} />
        <Figure
          ready={ready}
          label={t('audit.failedLogins')}
          value={String(stats.failedLogins)}
          tone={stats.failedLogins > 0 ? 'crit' : 'ok'}
          sub={t('audit.ipAddressAndTimeRecorded')}
        />
        <Figure
          ready={ready}
          label={t('common.sensitiveCommands')}
          value={String(stats.sensitiveCommands)}
          tone={stats.sensitiveCommands > 0 ? 'warn' : 'ok'}
          sub={t('audit.detectedOnLinuxAccounts')}
        />
        <Figure
          ready={ready}
          label={t('audit.actionsOnServicesAndModules')}
          value={String(stats.serviceActions + stats.moduleActions)}
          sub={`${t('common.service2', { count: stats.serviceActions })} · ${t('audit.module', { count: stats.moduleActions })}`}
        />
      </div>

      <Notice
        band
        icon={Lock}
        actions={
          <Button small icon={RefreshCw} loading={loading} onClick={() => void load()}>
            {t('common.refresh')}
          </Button>
        }
      >
        <span className="text-sm text-fg-2">
          <Trans
            id="audit.thisLogIsReadOnly"
            tags={{
              b: (text) => <strong className="font-semibold text-fg">{text}</strong>,
              code: (text) => <code className="code">{text}</code>,
            }}
          />
        </span>
      </Notice>

      <Band
        title={t('common.history')}
        hint={ready && t('common.entry', { count: logs.length })}
        flush
        className="pb-0"
        actions={
          <>
            <SearchInput
              className="w-screen max-w-full sm:w-80"
              label={t('audit.searchTheLog')}
              value={search}
              onChange={setSearch}
              placeholder={t('audit.ipActorActionDetail')}
            />
            <Select
              className="w-52"
              aria-label={t('common.severity')}
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="all">{t('audit.allSeverities')}</option>
              <option value="critical">{t('audit.criticalOnly')}</option>
              <option value="warn">{t('audit.warnings')}</option>
              <option value="info">{t('audit.information')}</option>
            </Select>
          </>
        }
      >
        <div className="gutter pb-4">
          <Segmented label={t('common.category')} value={category} onChange={setCategory} options={getCategories()} />
        </div>

        {error && (
          <div className="gutter pb-5">
            <Notice tone="crit">{error}</Notice>
          </div>
        )}

        <div className="tbl-fit">
          <table className="tbl tbl-stack">
            <thead>
              <tr>
                <th>{t('common.date')}</th>
                <th>{t('audit.event')}</th>
                <th>{t('audit.actor')}</th>
                <th>{t('common.category')}</th>
                <th>{t('common.severity')}</th>
                <th className="text-right">{t('audit.result')}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap text-sm text-fg-2">
                    {new Date(entry.timestamp).toLocaleString(locale(), {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="cell-main w-1/2 wide:min-w-48">
                    <p className="font-mono text-sm font-medium">{entry.action}</p>
                    <p className="break-words text-sm text-fg-2">{entry.details}</p>
                  </td>
                  <td className="narrow:text-sm">
                    <p className="font-medium narrow:inline">{entry.actor}</p>
                    <p className="font-mono text-xs text-fg-2 narrow:ml-2 narrow:inline">{entry.ip}</p>
                  </td>
                  <td className="text-fg-2 narrow:text-sm">{getCategoryLabel()[entry.category] ?? entry.category}</td>
                  <td className="narrow:text-sm">
                    <Severity value={entry.severity} />
                  </td>
                  <td className="cell-end whitespace-nowrap text-right text-sm">
                    {entry.success ? (
                      <span className="inline-flex items-center gap-1.5 text-fg-2">
                        <CheckCircle2 size={15} className="text-ok" /> {t('audit.success')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-crit-ink">
                        <XCircle size={15} /> {t('audit.resultFailed')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-fg-2">
                    {t('audit.noEventsForTheseFilters')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>
    </>
  );
}
