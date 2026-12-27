import type { NodeSummary } from './apiService';
import type { Level } from './format';

export function nodeState(node: NodeSummary): { tone: Level; label: string } {
  if (node.status === 'online') return { tone: 'ok', label: `En ligne, ${node.latencyMs ?? 0} ms` };
  if (node.status === 'unauthorized') return { tone: 'warn', label: 'Clé invalide' };
  if (node.status === 'forbidden') return { tone: 'warn', label: 'Accès refusé' };
  return { tone: 'crit', label: 'Hors ligne' };
}
