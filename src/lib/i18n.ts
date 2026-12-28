import { useSyncExternalStore } from 'react';
import type fr from '../locales/fr.json';

type Source = typeof fr;
type WithoutPlural<K> = K extends `${infer Base}_one` | `${infer Base}_other` ? Base : K;
export type MessageKey = {
  [S in keyof Source]: `${S & string}.${WithoutPlural<keyof Source[S]> & string}`;
}[keyof Source];
export type MessageParams = Record<string, string | number | null | undefined>;
export type Translate = (key: MessageKey, params?: MessageParams) => string;

type Catalog = Record<string, Record<string, string>>;

const STORAGE_KEY = 'linux-monitor-language';
const FALLBACKS = ['en', 'fr'];

const files = import.meta.glob<Catalog>('../locales/*.json', { eager: true, import: 'default' });
const catalogs = new Map(
  Object.entries(files).map(([path, catalog]) => [path.replace(/^.*\/|\.json$/g, ''), catalog] as const)
);

function capitalize(text: string, lang: string) {
  return text.charAt(0).toLocaleUpperCase(lang) + text.slice(1);
}

export const LANGUAGES = [...catalogs.keys()].map((id) => ({
  id,
  name: capitalize(new Intl.DisplayNames([id], { type: 'language' }).of(id) ?? id, id),
}));

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function initialLanguage(): string {
  const wanted = [readStored() ?? '', ...navigator.languages];
  // « pt-BR » vise d'abord pt-BR.json, puis pt.json
  const candidates = wanted.flatMap((tag) => [tag, tag.split('-')[0]]);
  return candidates.find((id) => catalogs.has(id)) ?? 'en';
}

let current = initialLanguage();
document.documentElement.lang = current;
const listeners = new Set<() => void>();

export function getLanguage(): string {
  return current;
}

export function setLanguage(id: string): void {
  if (!catalogs.has(id)) return;
  current = id;
  document.documentElement.lang = id;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // ignore
  }
  listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLanguage(): string {
  return useSyncExternalStore(subscribe, getLanguage);
}

function find(lang: string, key: string, count: unknown): string | undefined {
  const dot = key.indexOf('.');
  const section = catalogs.get(lang)?.[key.slice(0, dot)];
  const name = key.slice(dot + 1);
  if (typeof count !== 'number') return section?.[name];
  return (
    section?.[`${name}_${new Intl.PluralRules(lang).select(count)}`] ?? section?.[`${name}_other`] ?? section?.[name]
  );
}

function translate(lang: string, key: string, params?: MessageParams): string {
  const text = [lang, ...FALLBACKS].map((id) => find(id, key, params?.count)).find(Boolean) ?? key;
  return params
    ? text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name] ?? '') : match))
    : text;
}

export function hasMessage(key: string): key is MessageKey {
  return find('fr', key, undefined) !== undefined;
}

export function frenchText(key: MessageKey): string {
  return translate('fr', key);
}

export const t: Translate = (key, params) => translate(current, key, params);

const translators = new Map<string, Translate>();

/** Comme `t`, mais change d'identité avec la langue : à utiliser dans les useMemo et les useCallback. */
export function useT(): Translate {
  const lang = useLanguage();
  if (!translators.has(lang)) translators.set(lang, (key, params) => translate(lang, key, params));
  return translators.get(lang)!;
}

/** La variante régionale du navigateur (en-GB, fr-CA…) si elle correspond à la langue du panel. */
export function locale(): string {
  return navigator.languages.find((tag) => tag.startsWith(`${current}-`)) ?? current;
}
