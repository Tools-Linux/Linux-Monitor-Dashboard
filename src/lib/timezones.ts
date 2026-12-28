import { locale, t } from './i18n';

export type TimeZoneOption = {
  id: string;
  label: string;
};

const POPULAR_TIMEZONES = [
  'Europe/Paris',
  'Europe/Brussels',
  'Europe/Zurich',
  'Europe/London',
  'America/Toronto',
  'America/New_York',
  'America/Los_Angeles',
  'Africa/Casablanca',
  'Africa/Algiers',
  'Africa/Tunis',
  'Indian/Reunion',
  'America/Martinique',
  'America/Guadeloupe',
  'America/Cayenne',
  'Pacific/Noumea',
  'Pacific/Tahiti',
  'Asia/Tokyo',
  'UTC',
] as const;

export function getBrowserTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) return tz;
  } catch {
    // ignore
  }
  return 'Europe/Paris';
}

export function getTimeZoneOptions(currentTz?: string): TimeZoneOption[] {
  const list: TimeZoneOption[] = POPULAR_TIMEZONES.map((id) => ({ id, label: t(`timezones.${id}`) }));
  const extras = [getBrowserTimeZone(), currentTz].filter((x): x is string => Boolean(x));
  for (const tz of extras) {
    if (!list.some((o) => o.id === tz)) {
      list.unshift({ id: tz, label: t('timezones.detected', { tz }) });
    }
  }
  return list;
}

export function formatCurrentTimeInTz(tz: string): string {
  try {
    return new Intl.DateTimeFormat(locale(), {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return '—';
  }
}
