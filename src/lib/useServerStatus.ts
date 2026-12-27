import type { Level } from './format';
import { useMonitor } from './MonitorContext';

export function useServerStatus(): {
  tone: Level | 'off';
  label: string;
  load: [number, number, number];
} {
  const { status, cpu } = useMonitor();
  const load = cpu?.load ?? [0, 0, 0];
  const cores = cpu?.core || 4;

  if (status === 'connecting') return { tone: 'off', label: 'Connexion…', load };
  if (status !== 'connected') return { tone: 'crit', label: 'Hors ligne', load };
  if (load[0] > cores * 1.2) return { tone: 'crit', label: 'Critique', load };
  if (load[0] > cores * 0.75) return { tone: 'warn', label: 'Charge élevée', load };
  return { tone: 'ok', label: 'Opérationnel', load };
}
