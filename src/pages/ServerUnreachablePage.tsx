import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { AccessCard } from '../components/AccessCard';
import { t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';

const RETRY_MS = 3000;

export function ServerUnreachablePage() {
  const { refreshAuth } = useMonitor();

  useEffect(() => {
    let stopped = false;
    let timer = 0;
    const scheduleRetry = () => {
      timer = window.setTimeout(async () => {
        await refreshAuth();
        if (!stopped) scheduleRetry();
      }, RETRY_MS);
    };
    scheduleRetry();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [refreshAuth]);

  return (
    <AccessCard down title={t('login.serverUnreachable')} subtitle={t('login.theLinuxMonitorApiIs')}>
      <p className="flex items-center gap-2.5" role="status">
        <Loader2 size={16} className="animate-spin text-fg-2" />
        {t('login.retryingAutomatically')}
      </p>
    </AccessCard>
  );
}
