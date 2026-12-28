import { useEffect, useState } from 'react';
import { getMetricsHistory, type MetricHistoryResponse } from './apiService';
import { locale, t, type Translate } from './i18n';
import { useMonitor } from './MonitorContext';

export type HistoryRange = 'live' | '1h' | '24h' | '7d' | '30d';

export const getRangeOptions = (): Array<{ value: HistoryRange; label: string }> => [
  { value: 'live', label: t('history.live') },
  { value: '1h', label: '1h' },
  { value: '24h', label: '24h' },
  { value: '7d', label: t('history.days', { count: 7 }) },
  { value: '30d', label: t('history.days', { count: 30 }) },
];

export const liveLabels = (t: Translate, length: number): string[] =>
  Array.from({ length }, (_, i) => {
    const secsAgo = (length - 1 - i) * 2;
    return secsAgo === 0 ? t('history.now') : `-${secsAgo}s`;
  });

export function historyLabel(iso: string, range: HistoryRange): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (range === '7d' || range === '30d') {
    return d.toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
}

export function useMetricsHistory(range: HistoryRange) {
  const { activeNodeId } = useMonitor();
  const [data, setData] = useState<MetricHistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setData(null);
    setLoading(range !== 'live');
    if (range === 'live') return;

    let cancelled = false;
    const load = async () => {
      try {
        const res = await getMetricsHistory(range);
        if (!cancelled) setData(res);
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    const id = window.setInterval(() => void load(), 30000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [range, activeNodeId]);

  return { data, loading };
}
