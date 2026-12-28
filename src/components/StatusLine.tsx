import { fmtMbps, fmtUptime } from '../lib/format';
import { locale, t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { useServerStatus } from '../lib/useServerStatus';
import { VersionLink } from './Navigation';
import { Rate, Status } from './ui';

export function StatusLine() {
  const { cpu, info, lastUpdated, totalRxMbps, totalTxMbps } = useMonitor();
  const { tone, label, load } = useServerStatus();

  return (
    <footer className="hidden h-9 shrink-0 items-center gap-6 whitespace-nowrap px-2 text-xs text-fg-2 md:flex">
      <Status tone={tone} pulse={tone !== 'crit'} className="shrink-0 font-medium text-fg">
        {label}
      </Status>
      {cpu && (
        <>
          <span title={t('common.loadAverageOver15')} className="hidden min-w-[8.25rem] shrink-0 lg:inline">
            {t('common.load')} <span className="font-semibold text-fg">{load[0].toFixed(2)}</span> {load[1].toFixed(2)}{' '}
            {load[2].toFixed(2)}
          </span>
          <span
            title={t('shell.networkTrafficReceivedAndSent')}
            className="flex shrink-0 gap-3 font-semibold text-fg *:min-w-[5.5rem]"
          >
            <Rate dir="in">{fmtMbps(totalRxMbps)}</Rate>
            <Rate dir="out">{fmtMbps(totalTxMbps)}</Rate>
          </span>
        </>
      )}
      {info?.uptimeSeconds !== undefined && (
        <span className="hidden min-w-0 truncate xl:inline">
          {t('common.upFor', { uptimeSeconds: fmtUptime(info.uptimeSeconds) })}
        </span>
      )}
      <span className="ml-auto hidden shrink-0 xl:inline">
        {lastUpdated && t('shell.lastReadingAt', { lastUpdated: lastUpdated.toLocaleTimeString(locale()) })}
      </span>
      <span className="ml-auto shrink-0 xl:ml-0">
        <VersionLink />
      </span>
      <a
        href="https://github.com/Tools-Linux"
        target="_blank"
        rel="noreferrer"
        className="hidden shrink-0 text-fg-3 transition-colors hover:text-fg-2 sm:inline"
      >
        © 2026 Tools-Linux
      </a>
    </footer>
  );
}
