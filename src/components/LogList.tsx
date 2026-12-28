import type { ReactNode } from 'react';
import { t } from '../lib/i18n';
import type { LogFilter, LogLevel, LogLine } from '../lib/logs';
import { SearchInput, Segmented, type Tone } from './ui';

const LEVEL: Record<LogLevel, { label: string; tone: Tone; ink: string; row: string }> = {
  info: { label: 'INFO', tone: 'ok', ink: 'text-fg-2', row: '' },
  warn: { label: 'WARN', tone: 'warn', ink: 'text-warn-ink', row: '' },
  error: { label: 'ERR', tone: 'crit', ink: 'text-crit-ink', row: 'bg-crit/[0.07]' },
  debug: { label: 'DBG', tone: 'off', ink: 'text-fg-3', row: '' },
};

interface LogToolbarProps {
  filter: LogFilter;
  onFilter: (filter: LogFilter) => void;
  query: string;
  onQuery: (query: string) => void;
  summary: ReactNode;
  actions: ReactNode;
  stacked?: boolean;
}

export function LogToolbar({ filter, onFilter, query, onQuery, summary, actions, stacked }: LogToolbarProps) {
  return (
    <div className="gutter sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line bg-sheet/95 py-3.5 backdrop-blur">
      <Segmented
        label={t('logs.level')}
        value={filter}
        onChange={onFilter}
        options={[
          { value: 'all', label: t('common.all') },
          ...(Object.keys(LEVEL) as LogLevel[]).map((l) => ({ value: l, label: LEVEL[l].label, tone: LEVEL[l].tone })),
        ]}
      />
      <p
        className={`order-last basis-full text-sm text-fg-2 ${
          stacked ? '' : 'min-[1400px]:order-none min-[1400px]:basis-auto'
        }`}
      >
        {summary}
      </p>
      <div className="ml-auto flex max-w-full flex-1 items-center justify-end gap-2 sm:flex-none">
        <SearchInput
          className="min-w-0 flex-1 sm:w-64 sm:flex-none"
          label={t('logs.filterLogs')}
          value={query}
          onChange={onQuery}
          placeholder={t('logs.filterLogs2')}
        />
        {actions}
      </div>
    </div>
  );
}

export function LogRows({ lines, empty }: { lines: LogLine[]; empty: ReactNode }) {
  if (lines.length === 0) return <p className="px-6 py-16 text-center text-fg-2">{empty}</p>;
  return (
    <ol className="py-1.5 font-mono text-xs leading-5">
      {lines.map((l) => {
        const level = LEVEL[l.level];
        return (
          <li
            key={l.id}
            className={`gutter grid gap-x-4 py-1 transition-colors hover:bg-fg/[0.04] sm:grid-cols-[auto_2.5rem_11rem_minmax(0,1fr)] ${level.row}`}
          >
            <span className="contents max-sm:flex max-sm:gap-3">
              <span className="shrink-0 text-fg-3" title={l.date || undefined}>
                {l.time}
              </span>
              <span className={`shrink-0 font-semibold ${level.ink}`}>{level.label}</span>
              <span className="truncate text-fg-2" title={l.unit}>
                {l.unit}
              </span>
            </span>
            <span className="break-words [overflow-wrap:anywhere]">{l.message}</span>
          </li>
        );
      })}
    </ol>
  );
}
