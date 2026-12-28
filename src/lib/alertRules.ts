import type { SensitiveCommandRule } from './apiService';
import { frenchText, hasMessage, t, type MessageKey } from './i18n';

/** Les catégories sont enregistrées en français par l'API : les traduire à l'affichage, sans changer la valeur. */
const CATEGORY_KEYS: Record<string, MessageKey> = {
  Destruction: 'ruleCategory.destruction',
  'Comptes & Droits': 'ruleCategory.accounts',
  Élévation: 'ruleCategory.escalation',
  'Réseau & Pare-feu': 'ruleCategory.network',
  Système: 'ruleCategory.system',
  Personnalisé: 'ruleCategory.custom',
};

export const RULE_CATEGORIES = Object.keys(CATEGORY_KEYS);
export const CUSTOM_CATEGORY = 'Personnalisé';

export function ruleCategory(category: string): string {
  const key = CATEGORY_KEYS[category];
  return key ? t(key) : category;
}

/** Une règle par défaut est traduite tant qu'elle garde le nom français donné par l'API. */
export function ruleName(rule: SensitiveCommandRule): string {
  const key = `ruleName.${rule.id}`;
  return hasMessage(key) && frenchText(key) === rule.name ? t(key) : rule.name;
}
