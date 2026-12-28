import type { Level } from './format';
import { t } from './i18n';
import { useMonitor } from './MonitorContext';

export function useServerStatus(): {
  tone: Level | 'off';
  label: string;
  load: [number, number, number];
} {
  const { status, cpu } = useMonitor();
  const load = cpu?.load ?? [0, 0, 0];
  const cores = cpu?.core || 4;

  if (status === 'connecting') return { tone: 'off', label: t('common.connecting'), load };
  if (status !== 'connected') return { tone: 'crit', label: t('common.offline'), load };
  if (load[0] > cores * 1.2) return { tone: 'crit', label: t('common.critical'), load };
  if (load[0] > cores * 0.75) return { tone: 'warn', label: t('shell.highLoad'), load };
  return { tone: 'ok', label: t('shell.operational'), load };
}
