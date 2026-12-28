import type { NodeSummary } from './apiService';
import type { Level } from './format';
import { t } from './i18n';

export function nodeState(node: NodeSummary): { tone: Level; label: string } {
  if (node.status === 'online') return { tone: 'ok', label: t('nodes.onlineMs', { latencyMs: node.latencyMs ?? 0 }) };
  if (node.status === 'unauthorized') return { tone: 'warn', label: t('nodes.invalidKey') };
  if (node.status === 'forbidden') return { tone: 'warn', label: t('nodes.accessDenied') };
  return { tone: 'crit', label: t('common.offline') };
}
