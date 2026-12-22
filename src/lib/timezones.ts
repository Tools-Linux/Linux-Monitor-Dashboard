export type TimeZoneOption = {
  id: string;
  label: string;
};

export const POPULAR_TIMEZONES: TimeZoneOption[] = [
  { id: 'Europe/Paris', label: 'Europe / Paris (France)' },
  { id: 'Europe/Brussels', label: 'Europe / Bruxelles (Belgique)' },
  { id: 'Europe/Zurich', label: 'Europe / Zurich (Suisse)' },
  { id: 'Europe/London', label: 'Europe / Londres (UK)' },
  { id: 'America/Toronto', label: 'Amérique / Montréal · Toronto (Canada)' },
  { id: 'America/New_York', label: 'Amérique / New York (EST/EDT)' },
  { id: 'America/Los_Angeles', label: 'Amérique / Los Angeles (PST/PDT)' },
  { id: 'Africa/Casablanca', label: 'Afrique / Casablanca (Maroc)' },
  { id: 'Africa/Algiers', label: 'Afrique / Alger (Algérie)' },
  { id: 'Africa/Tunis', label: 'Afrique / Tunis (Tunisie)' },
  { id: 'Indian/Reunion', label: 'Océan Indien / La Réunion' },
  { id: 'America/Martinique', label: 'Caraïbes / Martinique' },
  { id: 'America/Guadeloupe', label: 'Caraïbes / Guadeloupe' },
  { id: 'America/Cayenne', label: 'Amérique / Cayenne (Guyane)' },
  { id: 'Pacific/Noumea', label: 'Pacifique / Nouméa' },
  { id: 'Pacific/Tahiti', label: 'Pacifique / Tahiti' },
  { id: 'Asia/Tokyo', label: 'Asie / Tokyo' },
  { id: 'UTC', label: 'UTC (Temps universel)' },
];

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
  const list = [...POPULAR_TIMEZONES];
  const extras = [getBrowserTimeZone(), currentTz].filter((x): x is string => Boolean(x));
  for (const tz of extras) {
    if (!list.some((o) => o.id === tz)) {
      list.unshift({ id: tz, label: `${tz} (Détecté)` });
    }
  }
  return list;
}

export function formatCurrentTimeInTz(tz: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return '—';
  }
}
