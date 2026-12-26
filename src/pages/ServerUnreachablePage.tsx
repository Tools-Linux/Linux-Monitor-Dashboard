import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { AccessCard } from '../components/AccessCard';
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
    <AccessCard
      title="Serveur injoignable"
      subtitle="L'API de Linux-Monitor ne répond pas. Elle redémarre peut-être, ou est en maintenance."
    >
      <p className="mt-6 flex items-center justify-center gap-2.5 text-sm text-ink-200">
        <Loader2 size={16} className="animate-spin text-brand-400" />
        Nouvelle tentative automatique…
      </p>
    </AccessCard>
  );
}
