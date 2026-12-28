import { hasMessage, locale, t, type MessageParams } from './i18n';

type ApiMessage = { code?: string | null; text?: string | null; params?: Record<string, unknown> | null };

function paramText(value: unknown, separator: string): string | number | null {
  if (Array.isArray(value)) return value.map((item) => paramText(item, separator)).join(separator);
  if (value && typeof value === 'object') return translate(value as ApiMessage) ?? null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00`).toLocaleDateString(locale());
  }
  return typeof value === 'number' ? value : value == null ? null : String(value);
}

function translate({ code, text, params }: ApiMessage): string | undefined {
  const key = `api.${code}`;
  if (!code || !hasMessage(key)) return text ?? undefined;
  const separator = code === 'sentences' ? ' ' : ', ';
  const values: MessageParams = {};
  for (const [name, value] of Object.entries(params ?? {})) values[name] = paramText(value, separator);
  return t(key, values);
}

/**
 * Traduit un texte de l'API : le code de `message` est dans `code` et `params`, celui de `summary` dans
 * `summaryCode` et `summaryParams`. Sans code connu (API plus ancienne ou plus récente), le texte reçu s'affiche.
 */
export function apiText<T extends object>(source: T | null | undefined, field: keyof T & string): string | undefined {
  if (!source) return undefined;
  const raw = source as Record<string, unknown>;
  const [code, params] = field === 'message' ? ['code', 'params'] : [`${field}Code`, `${field}Params`];
  return translate({
    code: raw[code] as string | null,
    text: raw[field] as string | null,
    params: raw[params] as Record<string, unknown> | null,
  });
}
