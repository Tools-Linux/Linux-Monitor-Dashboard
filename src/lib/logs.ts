import type { ApiLogEntry } from './apiService';

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';
export type LogFilter = 'all' | LogLevel;

export interface LogLine {
  id: string;
  date: string;
  time: string;
  level: LogLevel;
  unit: string;
  message: string;
}

function normalizeLevel(value: string): LogLevel {
  const level = (value ?? '').toLowerCase();
  if (level === 'info' || level === 'warn' || level === 'error' || level === 'debug') return level;
  if (level === 'warning') return 'warn';
  if (level === 'err' || level === 'fatal' || level === 'crit') return 'error';
  return 'info';
}

function splitTimestamp(timestamp: string) {
  const date = new Date(timestamp);
  if (!Number.isNaN(date.getTime())) {
    const iso = date.toISOString();
    return { date: iso.substring(0, 10), time: iso.substring(11, 19) };
  }
  const match = /\d{2}:\d{2}:\d{2}/.exec(timestamp);
  return { date: '', time: match ? match[0] : timestamp };
}

export function toLogLines(rawLogs: ApiLogEntry[]): LogLine[] {
  return rawLogs.map((log, idx) => ({
    id: `${idx}-${log.timestamp ?? ''}-${(log.message ?? '').slice(0, 24)}`,
    ...splitTimestamp(String(log.timestamp ?? '')),
    level: normalizeLevel(String(log.level ?? 'info')),
    unit:
      log.pid && log.pid !== '-' ? `${log.service ?? 'system'} (pid:${log.pid})` : String(log.service ?? 'system'),
    message: String(log.message ?? ''),
  }));
}

export function filterLogs(lines: LogLine[], filter: LogFilter, query: string): LogLine[] {
  const q = query.toLowerCase();
  return lines.filter(
    (l) => (filter === 'all' || l.level === filter) && (!q || `${l.unit} ${l.message}`.toLowerCase().includes(q))
  );
}
